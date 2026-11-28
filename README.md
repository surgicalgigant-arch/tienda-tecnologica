# Tienda tecnológica

Aplicación de comercio electrónico con una tienda para clientes en Next.js, un panel administrativo en Angular 16 y una API en Express y TypeScript. Los usuarios, productos y pedidos se guardan en MongoDB.

## Requisitos

- Node.js 18 para Angular 16 y Node.js 22 para Next.js.
- npm y MongoDB local en ejecución.

## Ejecución local

Usa tres terminales, una por cada servicio.

### API — carpeta `backend`

Crea `backend/.env` con estas variables. Reemplaza el valor de `JWT_SECRET` por una clave aleatoria propia.

```env
MONGODB_URI=mongodb://127.0.0.1:27017/tienda_tecnologica
JWT_SECRET=REEMPLAZAR_CON_UNA_CLAVE_PROPIA
```

```sh
npm ci
npm run build
npm start
```

API: http://localhost:3002/api/salud

### Panel administrativo — carpeta `frontend-angular`

```sh
npm ci
npm start -- --proxy-config proxy.conf.json
```

Panel: http://localhost:4200/login

El administrador puede gestionar productos y actualizar el estado de los pedidos. El registro público crea cuentas de cliente.

### Tienda — carpeta `frontend-nextjs`

Activa Node.js 22 en esta terminal.

```sh
npm ci
npm run dev
```

Tienda: http://localhost:3000

El cliente puede registrarse, iniciar sesión, agregar productos al carrito, confirmar un pedido y consultar su historial.


<img width="366" height="402" alt="image" src="https://github.com/user-attachments/assets/bc766497-5326-4e2e-9ba9-f6bccdc72c1b" />
video de demostracion:
https://youtu.be/kpqWgAJNSh4


## Prueba de integración

1. Desde la tienda, registra un pedido con una cuenta de cliente.
2. Desde el panel, abre el pedido con una cuenta de administrador y cambia su estado.
3. Vuelve a la tienda y consulta el historial para comprobar el cambio.
