"use client";

import { useState } from "react";
import { ProveedorCarrito, usarCarrito } from "./carrito-contexto";

type Producto = {
  _id: string;
  nombre: string;
  precio: number;
};

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

export default function Carrito({ productos }: { productos: Producto[] }) {
  return (
    <ProveedorCarrito>
      <ContenidoTienda productos={productos} />
    </ProveedorCarrito>
  );
}

function ContenidoTienda({ productos }: { productos: Producto[] }) {
  const { cantidades, setCantidades } = usarCarrito();
  const [sesion, setSesion] = useState<{ nombre: string; token: string } | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [ingresando, setIngresando] = useState(false);

  const [modoRegistro, setModoRegistro] = useState(false);

  async function registrar(evento: import("react").FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ingresando) return;

    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    setIngresando(true);
    setMensaje("");

    try {
      const respuesta = await fetch("/api/usuarios/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: datos.get("nombre"),
          correo: datos.get("correo"),
          password: datos.get("password"),
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        setMensaje(resultado.mensaje || "No se pudo crear la cuenta.");
        return;
      }

      formulario.reset();
      setModoRegistro(false);
      setMensaje("Cuenta creada. Ya puedes iniciar sesión.");
    } catch {
      setMensaje("No se pudo completar el registro. Comprueba que el backend esté encendido.");
    } finally {
      setIngresando(false);
    }
  }

  async function ingresar(evento: import("react").FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ingresando) return;

    const datos = new FormData(evento.currentTarget);
    setIngresando(true);
    setMensaje("");

    try {
      const respuesta = await fetch("/api/usuarios/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          correo: datos.get("correo"),
          password: datos.get("password"),
        }),
      });

      if (respuesta.status === 401) {
        setMensaje("Correo o contraseña incorrectos.");
        return;
      }

      if (!respuesta.ok) {
        throw new Error("No se pudo iniciar sesión");
      }

      const usuario = await respuesta.json();

      if (usuario.rol !== "cliente") {
        setMensaje("Ingresa con una cuenta de cliente.");
        return;
      }

      setSesion({ nombre: usuario.nombre, token: usuario.token });
    } catch {
      setMensaje("No se pudo iniciar sesión. Comprueba que el backend esté encendido.");
    } finally {
      setIngresando(false);
    }
  }

  function cambiarCantidad(id: string, cambio: number) {
    if (enviandoPedido) return;
    setCantidades((actuales) => ({
      ...actuales,
      [id]: Math.max(0, (actuales[id] ?? 0) + cambio),
    }));
  }

  const seleccionados = productos.filter(
    (producto) => (cantidades[producto._id] ?? 0) > 0,
  );

  const totalCentimos = seleccionados.reduce(
    (suma, producto) =>
      suma + Math.round(producto.precio * 100) * cantidades[producto._id],
    0,
  );

  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [mensajePedido, setMensajePedido] = useState("");

  const [historial, setHistorial] = useState<{
    _id: string;
    estado: string;
    total: number;
    items: { nombre: string; cantidad: number; precioUnitario: number }[];
  }[] | null>(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState("");

  async function cargarHistorial() {
    if (!sesion || cargandoHistorial) return;

    setCargandoHistorial(true);
    setErrorHistorial("");

    try {
      const respuesta = await fetch("/api/pedidos", {
        headers: { Authorization: `Bearer ${sesion.token}` },
        cache: "no-store",
      });

      if (respuesta.status === 401) {
        setSesion(null);
        setHistorial(null);
        setErrorHistorial("Tu sesión venció. Vuelve a iniciar sesión.");
        return;
      }

      if (!respuesta.ok) throw new Error("No se pudo consultar el historial");

      setHistorial(await respuesta.json());
    } catch {
      setErrorHistorial("No se pudieron cargar tus pedidos.");
    } finally {
      setCargandoHistorial(false);
    }
  }

  function cerrarSesion() {
    setSesion(null);
    setCantidades({});
    setHistorial(null);
    setMensaje("");
    setMensajePedido("");
    setErrorHistorial("");
    setModoRegistro(false);
  }

  async function confirmarPedido() {
    if (!sesion || !seleccionados.length || enviandoPedido) return;

    setEnviandoPedido(true);
    setMensajePedido("");

    try {
      const respuesta = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sesion.token}`,
        },
        body: JSON.stringify({
          items: seleccionados.map((producto) => ({
            productoId: producto._id,
            cantidad: cantidades[producto._id],
          })),
        }),
      });

      if (respuesta.status === 401) {
        setSesion(null);
        setMensajePedido("Tu sesión venció. Vuelve a iniciar sesión para confirmar.");
        return;
      }

      const pedido = await respuesta.json();

      if (!respuesta.ok) {
        setMensajePedido(pedido.mensaje || "No se pudo guardar el pedido.");
        return;
      }

      setCantidades({});
      setHistorial(null);
      setMensajePedido(`Pedido registrado. Total: ${soles.format(pedido.total)}.`);
    } catch {
      setMensajePedido("No se pudo confirmar la respuesta. Revisa tus pedidos antes de volver a enviar.");
    } finally {
      setEnviandoPedido(false);
    }
  }

  return (
    <>
      {sesion ? (
        <div className="mb-4 flex items-center gap-3">
          <p>Bienvenido, {sesion.nombre}</p>
          <button type="button" className="rounded border px-2"
                  disabled={enviandoPedido || cargandoHistorial}
                  onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      ) : (
        <form key={modoRegistro ? "registro" : "login"} onSubmit={modoRegistro ? registrar : ingresar} className="mb-6 space-y-2">
          <h2 className="font-semibold">{modoRegistro ? "Crear cuenta" : "Iniciar sesión"}</h2>

          {modoRegistro && (
            <label className="block">
              Nombre
              <input name="nombre" type="text" autoComplete="name"
                     required className="block rounded border px-2" />
            </label>
          )}

          <label className="block">
            Correo
            <input name="correo" type="email" autoComplete="username"
                   required className="block rounded border px-2" />
          </label>

          <label className="block">
            Contraseña
            <input name="password" type="password" autoComplete={modoRegistro ? "new-password" : "current-password"} minLength={modoRegistro ? 8 : undefined}
                   required className="block rounded border px-2" />
          </label>

          <button type="submit" disabled={ingresando} className="rounded border px-2">
            {ingresando ? "Espera..." : modoRegistro ? "Registrarme" : "Ingresar"}
          </button>

          <button type="button" className="ml-2 rounded border px-2" disabled={ingresando}
                  onClick={() => {
                    setModoRegistro(!modoRegistro);
                    setMensaje("");
                  }}>
            {modoRegistro ? "Volver al inicio de sesión" : "Crear cuenta nueva"}
          </button>

          {mensaje && <p role="status">{mensaje}</p>}
        </form>
      )}
      <ul className="space-y-3">
        {productos.map((producto) => (
          <li key={producto._id}>
            {producto.nombre} — {soles.format(producto.precio)}{" "}
            <button type="button" className="rounded border px-2"
                    onClick={() => cambiarCantidad(producto._id, 1)}>
              Agregar
            </button>
          </li>
        ))}
      </ul>

      <section className="mt-6">
        <h2 className="text-xl font-semibold">Carrito</h2>
        {seleccionados.length === 0 && <p>Tu carrito está vacío.</p>}

        <ul className="space-y-2">
          {seleccionados.map((producto) => (
            <li key={producto._id}>
              {producto.nombre} × {cantidades[producto._id]}{" "}
              <button type="button" className="rounded border px-2"
                      onClick={() => cambiarCantidad(producto._id, -1)}>
                Quitar una unidad
              </button>
            </li>
          ))}
        </ul>

        <p className="mt-2 font-semibold">
          Total: {soles.format(totalCentimos / 100)}
        </p>
        {!sesion && seleccionados.length > 0 && <p>Inicia sesión para confirmar el pedido.</p>}
        <button type="button" className="mt-2 rounded border px-3 py-1"
                disabled={!sesion || !seleccionados.length || enviandoPedido}
                onClick={confirmarPedido}>
          {enviandoPedido ? "Guardando..." : "Confirmar pedido"}
        </button>
        {mensajePedido && <p role="status">{mensajePedido}</p>}
      </section>
      {errorHistorial && <p role="alert">{errorHistorial}</p>}

      {sesion && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">Mis pedidos</h2>
          <button type="button" className="rounded border px-3 py-1"
                  disabled={cargandoHistorial || enviandoPedido}
                  onClick={cargarHistorial}>
            {cargandoHistorial ? "Cargando..." : "Consultar mis pedidos"}
          </button>

          {historial?.length === 0 && <p>Aún no tienes pedidos.</p>}

          <ul className="mt-2 space-y-2">
            {historial?.map((pedido) => (
              <li key={pedido._id}>
                <details>
                  <summary>
                    Pedido {pedido._id.slice(-6)} · {pedido.estado.replace("_", " ")} · {soles.format(pedido.total)}
                  </summary>
                  <ul className="ml-5 list-disc">
                    {pedido.items.map((item, indice) => (
                      <li key={indice}>
                        {item.nombre} × {item.cantidad} · {soles.format(item.precioUnitario)} por unidad
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
