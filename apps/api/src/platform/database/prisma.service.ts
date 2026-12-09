import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import type { AppEnvironment } from "../config/config.module.js";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  readonly databaseProvider: AppEnvironment["DATABASE_PROVIDER"];

  constructor(@Inject(ConfigService) config: ConfigService<AppEnvironment, true>) {
    const provider = config.get("DATABASE_PROVIDER", { infer: true });
    const adapter =
      provider === "sqlite"
        ? new PrismaBetterSqlite3({
            url: resolveSqliteUrl(
              requiredDatabaseUrl(
                config.get("SQLITE_DATABASE_URL", { infer: true }),
                "SQLITE_DATABASE_URL",
              ),
            ),
          })
        : new PrismaPg({
            connectionString: requiredDatabaseUrl(
              config.get("DATABASE_URL", { infer: true }),
              "DATABASE_URL",
            ),
            max: 8,
            connectionTimeoutMillis: 5_000,
            idleTimeoutMillis: 30_000,
          });
    super({ adapter });
    this.databaseProvider = provider;
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

function requiredDatabaseUrl(value: string | undefined, key: string): string {
  if (!value) throw new Error(`${key} é obrigatória para o provedor configurado.`);
  return value;
}

function resolveSqliteUrl(value: string): string {
  if (!value.startsWith("file:")) throw new Error("SQLITE_DATABASE_URL deve começar com file:.");
  const repositoryRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../../../../",
  );
  const databasePath = path.resolve(
    repositoryRoot,
    "prisma",
    value.slice("file:".length),
  );
  // The better-sqlite3 adapter strips `file:` and passes the remainder to the native driver.
  return `file:${databasePath}`;
}
