import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/pedidos",
        destination: "http://127.0.0.1:3002/api/pedidos",
      },
      {
        source: "/api/usuarios/registro",
        destination: "http://127.0.0.1:3002/api/usuarios/registro",
      },
      {
        source: "/api/usuarios/login",
        destination: "http://127.0.0.1:3002/api/usuarios/login",
      },
    ];
  },

  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
