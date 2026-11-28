import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const app = express();
const puerto = Number(process.env.PORT ?? 3002);

app.get("/api/salud", (_req, res) => {
  res.json({ mensaje: "La API de la tienda funciona" });
});
app.use(express.json());

  const productoSchema = new mongoose.Schema({
    nombre: { type: String, required: true, trim: true },
    precio: { type: Number, required: true, min: 0 }
  });

  const Producto = mongoose.model("Producto", productoSchema);

  app.get("/api/productos", async (_req, res) => {
    const productos = await Producto.find();
    res.json(productos);
  });

  app.post("/api/productos", soloAdministrador, async (req, res) => {
    const { nombre, precio } = req.body ?? {};

    if (
      typeof nombre !== "string" ||
      !nombre.trim() ||
      typeof precio !== "number" ||
      !Number.isFinite(precio) ||
      precio < 0
    ) {
      res.status(400).json({ mensaje: "Ingresa un nombre y un precio válido" });
      return;
    }

    const producto = await Producto.create({ nombre, precio });
    res.status(201).json(producto);
  });

  app.patch("/api/productos/:id", soloAdministrador, async (req, res) => {
    const { id } = req.params;
    const { precio } = req.body ?? {};

    if (!mongoose.isObjectIdOrHexString(id)) {
      res.status(400).json({ mensaje: "El ID del producto no es válido" });
      return;
    }

    if (typeof precio !== "number" || !Number.isFinite(precio) || precio < 0) {
      res.status(400).json({ mensaje: "Ingresa un precio válido" });
      return;
    }

    const producto = await Producto.findByIdAndUpdate(
      id,
      { precio },
      { new: true, runValidators: true }
    );

    if (!producto) {
      res.status(404).json({ mensaje: "Producto no encontrado" });
      return;
    }

    res.json(producto);
  });
 app.delete("/api/productos/:id", soloAdministrador, async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      res.status(400).json({ mensaje: "El ID del producto no es válido" });
      return;
    }

    const producto = await Producto.findByIdAndDelete(id);

  if (!producto) {
    res.status(404).json({ mensaje: "Producto no encontrado" });
    return;
  }

  res.json({ mensaje: "Producto eliminado correctamente" });
});
const usuarioSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  correo: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  rol: { type: String, enum: ["cliente", "administrador"], required: true }
});

const Usuario = mongoose.model("Usuario", usuarioSchema);

app.post("/api/usuarios/registro", async (req, res) => {
  const { nombre, correo, password } = req.body ?? {};

  if (
    typeof nombre !== "string" || !nombre.trim() ||
    typeof correo !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim()) ||
    typeof password !== "string" || password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    res.status(400).json({
      mensaje: "Revisa el nombre, el correo y la contraseña (mínimo 8 caracteres, máximo 72 bytes)"
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const usuario = await Usuario.create({
      nombre: nombre.trim(),
      correo: correo.trim().toLowerCase(),
      passwordHash,
      rol: "cliente"
    });

    res.status(201).json({
      mensaje: "Usuario registrado correctamente",
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol
    });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      res.status(409).json({ mensaje: "Ese correo ya está registrado" });
      return;
    }

    throw error;
  }
});

app.post("/api/usuarios/login", async (req, res) => {
  const { correo, password } = req.body ?? {};

  if (
    typeof correo !== "string" || !correo.trim() ||
    typeof password !== "string" || !password ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    res.status(400).json({ mensaje: "Ingresa un correo y una contraseña válidos" });
    return;
  }

  const usuario = await Usuario.findOne({
    correo: correo.trim().toLowerCase()
  }).select("+passwordHash");

  if (!usuario || !(await bcrypt.compare(password, usuario.passwordHash))) {
    res.status(401).json({ mensaje: "Correo o contraseña incorrectos" });
    return;
  }

  const secreto = process.env.JWT_SECRET;

if (!secreto) {
  res.status(500).json({ mensaje: "El inicio de sesión no está configurado" });
  return;
}

const token = jwt.sign({ rol: usuario.rol }, secreto, {
  algorithm: "HS256",
  subject: usuario._id.toString(),
  expiresIn: "1h"
});

res.json({
  mensaje: "Inicio de sesión correcto",
  nombre: usuario.nombre,
  rol: usuario.rol,
  token
});
});

const verificarSesion: express.RequestHandler = async (req, res, next) => {
  const autorizacion = req.get("Authorization");
  const coincidencia = autorizacion?.match(/^Bearer\s+(\S+)$/i);

  if (!coincidencia) {
    res.status(401).json({ mensaje: "Debes iniciar sesión" });
    return;
  }

  const secreto = process.env.JWT_SECRET;

  if (!secreto) {
    res.status(500).json({ mensaje: "El servidor no tiene configurada la clave JWT" });
    return;
  }

  let datos;

  try {
    datos = jwt.verify(coincidencia[1], secreto, { algorithms: ["HS256"] });
  } catch {
    res.status(401).json({ mensaje: "Token inválido o vencido" });
    return;
  }

  if (typeof datos === "string" || !mongoose.isObjectIdOrHexString(datos.sub)) {
    res.status(401).json({ mensaje: "Token inválido" });
    return;
  }

  const usuario = await Usuario.findById(datos.sub).select("nombre correo rol");

  if (!usuario) {
    res.status(401).json({ mensaje: "La cuenta ya no está disponible" });
    return;
  }

    res.locals.usuario = {
      id: usuario._id.toString(),
    nombre: usuario.nombre,
    correo: usuario.correo,
    rol: usuario.rol
  };

  next();
};

app.get("/api/usuarios/perfil", verificarSesion, (_req, res) => {
  res.json(res.locals.usuario);
});
function soloAdministrador(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  return verificarSesion(req, res, () => {
    if (res.locals.usuario.rol !== "administrador") {
      res.status(403).json({ mensaje: "Solo el administrador puede gestionar productos" });
      return;
    }

    next();
  });
}
const detallePedidoSchema = new mongoose.Schema(
  {
    producto: { type: mongoose.Schema.Types.ObjectId, ref: "Producto", required: true },
    nombre: { type: String, required: true },
    precioUnitario: { type: Number, required: true, min: 0 },
    cantidad: { type: Number, required: true, min: 1, validate: Number.isInteger }
  },
  { _id: false }
);

const pedidoSchema = new mongoose.Schema(
  {
    cliente: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true },
    items: { type: [detallePedidoSchema], required: true },
    total: { type: Number, required: true, min: 0 },
    estado: {
      type: String,
      enum: ["pendiente", "en_preparacion", "entregado", "cancelado"],
      default: "pendiente"
    }
  },
  { timestamps: true }
);

const Pedido = mongoose.model("Pedido", pedidoSchema);  
app.post("/api/pedidos", verificarSesion, async (req, res) => {
  const cliente = res.locals.usuario;

  if (cliente.rol !== "cliente") {
    res.status(403).json({ mensaje: "Solo los clientes pueden hacer pedidos" });
    return;
  }

  const { items } = req.body ?? {};

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ mensaje: "Agrega al menos un producto al pedido" });
    return;
  }

  const cantidades = new Map<string, number>();

  for (const item of items) {
    const { productoId, cantidad } = item ?? {};

    if (
      typeof productoId !== "string" ||
      !mongoose.isObjectIdOrHexString(productoId) ||
      !Number.isSafeInteger(cantidad) ||
      cantidad < 1
    ) {
      res.status(400).json({ mensaje: "Revisa el producto y la cantidad" });
      return;
    }

    const id = productoId.toLowerCase();
    const cantidadAcumulada = (cantidades.get(id) ?? 0) + cantidad;

    if (!Number.isSafeInteger(cantidadAcumulada)) {
      res.status(400).json({ mensaje: "La cantidad del pedido es demasiado alta" });
      return;
    }

    cantidades.set(id, cantidadAcumulada);
  }

  const ids = [...cantidades.keys()];
  const productos = await Producto.find({ _id: { $in: ids } });

  if (productos.length !== ids.length) {
    res.status(400).json({ mensaje: "Uno o más productos ya no están disponibles" });
    return;
  }

  const detalle = productos.map((producto) => ({
    producto: producto._id,
    nombre: producto.nombre,
    precioUnitario: producto.precio,
    cantidad: cantidades.get(producto._id.toString()) ?? 0
  }));

  const totalCentimos = detalle.reduce(
    (suma, item) => suma + Math.round(item.precioUnitario * 100) * item.cantidad,
    0
  );

  if (!Number.isSafeInteger(totalCentimos)) {
    res.status(400).json({ mensaje: "El total del pedido es demasiado alto" });
    return;
  }

  const pedido = await Pedido.create({
    cliente: cliente.id,
    items: detalle,
    total: totalCentimos / 100
  });

  res.status(201).json(pedido);
});
app.get("/api/pedidos", verificarSesion, async (_req, res) => {
  const usuario = res.locals.usuario;

  if (usuario.rol !== "cliente") {
    res.status(403).json({ mensaje: "El historial es para clientes" });
    return;
  }

  const pedidos = await Pedido.find({ cliente: usuario.id })
    .sort({ createdAt: -1 });

  res.json(pedidos);
});

app.get("/api/pedidos/:id", verificarSesion, async (req, res) => {
  const usuario = res.locals.usuario;
  const { id } = req.params;

  if (usuario.rol !== "cliente") {
    res.status(403).json({ mensaje: "Esta consulta es para clientes" });
    return;
  }

  if (!mongoose.isObjectIdOrHexString(id)) {
    res.status(400).json({ mensaje: "El ID del pedido no es válido" });
    return;
  }

  const pedido = await Pedido.findOne({ _id: id, cliente: usuario.id });

  if (!pedido) {
    res.status(404).json({ mensaje: "Pedido no encontrado" });
    return;
  }

  res.json(pedido);
});


app.patch("/api/pedidos/:id/estado", soloAdministrador, async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body ?? {};
  const estadosPermitidos = ["pendiente", "en_preparacion", "entregado", "cancelado"];

  if (!mongoose.isObjectIdOrHexString(id)) {
    res.status(400).json({ mensaje: "El ID del pedido no es válido" });
    return;
  }

  if (typeof estado !== "string" || !estadosPermitidos.includes(estado)) {
    res.status(400).json({ mensaje: "El estado del pedido no es válido" });
    return;
  }

  const pedido = await Pedido.findByIdAndUpdate(
    id,
    { estado },
    { new: true, runValidators: true }
  );

  if (!pedido) {
    res.status(404).json({ mensaje: "Pedido no encontrado" });
    return;
  }

  res.json(pedido);
});
app.get("/api/admin/pedidos", soloAdministrador, async (_req, res) => {
  const pedidos = await Pedido.find()
    .populate("cliente", "nombre correo")
    .sort({ createdAt: -1 });

  res.json(pedidos);
});

app.get("/api/admin/resumen", soloAdministrador, async (_req, res) => {
  const [usuarios, productos, pedidos] = await Promise.all([
    Usuario.countDocuments(),
    Producto.countDocuments(),
    Pedido.countDocuments()
  ]);

  res.json({ usuarios, productos, pedidos });
});
async function iniciarServidor() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("Falta MONGODB_URI en el archivo .env");
  }

  await mongoose.connect(uri);
  console.log("MongoDB conectado");

  app.listen(puerto, (error) => {
  if (error) {
    console.error("No se pudo abrir el puerto:", error.message);
    process.exit(1);
  }

  console.log(`Servidor iniciado en http://localhost:${puerto}`);
});

}

iniciarServidor().catch((error) => {
  console.error("No se pudo iniciar el servidor:", error);
  process.exitCode = 1;
});