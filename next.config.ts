import type { NextConfig } from "next";

// cacheComponents is left off on purpose: the exam asks for ISR through a `revalidate`
// value, and route segment options such as `revalidate` are not allowed together with it.
const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
