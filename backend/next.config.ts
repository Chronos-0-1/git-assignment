import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const backendRoot = fileURLToPath(new URL("./", import.meta.url));

const nextConfig: NextConfig = {
  turbopack: {
    root: backendRoot,
  },
};

export default nextConfig;
