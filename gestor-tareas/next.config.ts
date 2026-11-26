import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Todas las páginas dependen de la sesión del usuario y se renderizan por petición.
  cacheComponents: false,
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
