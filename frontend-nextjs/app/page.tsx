import { Suspense } from "react";
import Carrito from "./carrito";

type Producto = {
  _id: string;
  nombre: string;
  precio: number;
};

async function Catalogo() {
  let productos: Producto[];

  try {
    const respuesta = await fetch("http://127.0.0.1:3002/api/productos", {
      cache: "no-store",
    });

    if (!respuesta.ok) {
      throw new Error("No se pudo cargar el catálogo");
    }

    productos = await respuesta.json();
  } catch {
    return <p>No se pudo cargar el catálogo. Revisa que el backend esté encendido.</p>;
  }

  if (productos.length === 0) {
    return <p>Aún no hay productos en el catálogo.</p>;
  }

  return <Carrito productos={productos} />;
}

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-4 text-3xl font-bold">Tienda tecnológica</h1>
      <h2 className="mb-2 text-xl font-semibold">Catálogo</h2>
      <Suspense fallback={<p>Cargando productos...</p>}>
        <Catalogo />
      </Suspense>
    </main>
  );
}
