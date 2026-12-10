import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // No dev badge: Silence Mode should show nothing but your text.
  devIndicators: false,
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
