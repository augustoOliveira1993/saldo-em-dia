import { resolve } from "node:path";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { z } from "zod";

const optionalUrl = z.preprocess(
  (value: unknown) => (value === "" ? undefined : value),
  z.string().url().optional(),
);

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    AUTH_MODE: z.enum(["demo", "oidc"]).default("demo"),
    DATABASE_PROVIDER: z.enum(["postgresql", "sqlite"]).default("postgresql"),
    DATABASE_URL: z.string().min(1).optional(),
    SQLITE_DATABASE_URL: z.string().min(1).optional(),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
    DEMO_USER_ID: z.string().min(1).default("demo-user"),
    DEMO_WORKSPACE_ID: z.string().min(1).default("demo"),
    OIDC_ISSUER: optionalUrl,
    OIDC_JWKS_URI: optionalUrl,
    OIDC_AUDIENCE: z.preprocess(
      (value: unknown) => (value === "" ? undefined : value),
      z.string().min(1).optional(),
    ),
    METRICS_ENABLED: z.preprocess(
      (value: unknown) => (value === undefined || value === "" ? "false" : value),
      z.enum(["true", "false"]).transform((value) => value === "true"),
    ),
    METRICS_BEARER_TOKEN: z.preprocess(
      (value: unknown) => (value === "" ? undefined : value),
      z.string().min(32).optional(),
    ),
    OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: optionalUrl,
    OTEL_SERVICE_NAME: z.string().min(1).default("saldo-em-dia-api"),
  })
  .superRefine((environment, context) => {
    if (environment.DATABASE_PROVIDER === "postgresql" && !environment.DATABASE_URL) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "DATABASE_URL é obrigatória quando DATABASE_PROVIDER=postgresql.",
      });
    }
    if (
      environment.DATABASE_PROVIDER === "sqlite" &&
      !environment.SQLITE_DATABASE_URL?.startsWith("file:")
    ) {
      context.addIssue({
        code: "custom",
        path: ["SQLITE_DATABASE_URL"],
        message: "Defina SQLITE_DATABASE_URL com o caminho file: do banco SQLite.",
      });
    }
    if (environment.NODE_ENV === "production" && environment.AUTH_MODE !== "oidc") {
      context.addIssue({
        code: "custom",
        path: ["AUTH_MODE"],
        message: "O modo demo não pode ser usado em produção.",
      });
    }
    if (
      environment.AUTH_MODE === "oidc" &&
      (!environment.OIDC_ISSUER || !environment.OIDC_JWKS_URI || !environment.OIDC_AUDIENCE)
    ) {
      context.addIssue({
        code: "custom",
        path: ["OIDC_ISSUER"],
        message: "OIDC_ISSUER, OIDC_JWKS_URI e OIDC_AUDIENCE são obrigatórios no modo OIDC.",
      });
    }
    if (environment.METRICS_ENABLED && !environment.METRICS_BEARER_TOKEN) {
      context.addIssue({
        code: "custom",
        path: ["METRICS_BEARER_TOKEN"],
        message: "Defina um token de ao menos 32 caracteres para habilitar /metrics.",
      });
    }
  });

export type AppEnvironment = z.infer<typeof environmentSchema>;

function validateEnvironment(input: Record<string, unknown>): AppEnvironment {
  const parsed = environmentSchema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => issue.path.join(".") + ": " + issue.message)
      .join("; ");
    throw new Error("Configuração inválida: " + details);
  }
  return parsed.data;
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(process.cwd(), "../../.env"), ".env"],
      validate: validateEnvironment,
    }),
  ],
})
export class AppConfigModule {}
