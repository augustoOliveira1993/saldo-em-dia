import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { defineConfig, env } from "prisma/config";

const prismaDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(prismaDirectory, "../.env") });
const provider = process.env.DATABASE_PROVIDER ?? "postgresql";

if (provider !== "postgresql" && provider !== "sqlite") {
  throw new Error("DATABASE_PROVIDER deve ser postgresql ou sqlite.");
}

const isSqlite = provider === "sqlite";

export default defineConfig({
  schema: path.resolve(prismaDirectory, isSqlite ? "sqlite/schema.prisma" : "schema.prisma"),
  migrations: {
    path: path.resolve(prismaDirectory, isSqlite ? "sqlite/migrations" : "migrations"),
  },
  datasource: {
    url: env(isSqlite ? "SQLITE_DATABASE_URL" : "DIRECT_URL"),
  },
});
