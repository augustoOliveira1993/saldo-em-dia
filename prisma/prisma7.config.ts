import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { defineConfig, env } from "prisma/config";

const prismaDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(prismaDirectory, "../.env") });

export default defineConfig({
  schema: path.resolve(prismaDirectory, "schema.prisma"),
  migrations: {
    path: path.resolve(prismaDirectory, "migrations"),
  },
  datasource: {
    url: env("DIRECT_URL"),
  },
});
