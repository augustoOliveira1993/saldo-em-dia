import type { NextConfig } from "next";
import { resolve } from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1"],
  logging: {
    incomingRequests: {
      ignore: [/\/api\/auth\/callback/],
    },
  },
  transpilePackages: ["@saldo/contracts"],
  serverExternalPackages: ["openid-client"],
};

export default nextConfig;
