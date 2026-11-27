import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: nginx serves the files in out/, there is no Next.js server
  output: "export",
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
