"use client";

import { createContext, useContext, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";

type Cantidades = Record<string, number>;

const ContextoCarrito = createContext<{
  cantidades: Cantidades;
  setCantidades: Dispatch<SetStateAction<Cantidades>>;
} | null>(null);

export function ProveedorCarrito({ children }: { children: ReactNode }) {
  const [cantidades, setCantidades] = useState<Cantidades>({});

  return (
    <ContextoCarrito.Provider value={{ cantidades, setCantidades }}>
      {children}
    </ContextoCarrito.Provider>
  );
}

export function usarCarrito() {
  const carrito = useContext(ContextoCarrito);

  if (!carrito) {
    throw new Error("usarCarrito necesita un ProveedorCarrito");
  }

  return carrito;
}