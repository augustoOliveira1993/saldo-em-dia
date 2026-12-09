import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { RequestMethod, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { FastifyReply, FastifyRequest } from "fastify";
import { collectDefaultMetrics, Counter, Histogram, Registry } from "prom-client";
import type { AppEnvironment } from "./platform/config/config.module.js";
import { AppModule } from "./app.module.js";
import { ProblemDetailsFilter } from "./platform/errors/problem-details.filter.js";
import { startTelemetry } from "./platform/telemetry/telemetry.js";

async function bootstrap(): Promise<void> {
  const adapter = new FastifyAdapter({
    bodyLimit: 1_048_576,
    logger: {
      level: process.env.NODE_ENV === "production" ? "info" : "debug",
      redact: ["req.headers.authorization", "req.headers.cookie"],
      genReqId: (request: FastifyRequest) => {
        const candidate = request.headers["x-request-id"];
        return typeof candidate === "string" && /^[a-zA-Z0-9._-]{1,80}$/.test(candidate)
          ? candidate
          : randomUUID();
      },
    },
  });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
  });
  const config = app.get(ConfigService<AppEnvironment, true>);
  await startTelemetry(
    config.get("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", { infer: true }),
    config.get("OTEL_SERVICE_NAME", { infer: true }),
  );

  const fastify = adapter.getInstance();
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  const requestCount = new Counter({
    name: "http_server_requests_total",
    help: "Total de requisições HTTP recebidas pela API.",
    labelNames: ["method", "route", "status_code"],
    registers: [registry],
  });
  const requestDuration = new Histogram({
    name: "http_server_request_duration_seconds",
    help: "Duração das requisições HTTP em segundos.",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });
  const requestStarts = new Map<string, number>();
  fastify.addHook("onRequest", async (request: FastifyRequest) => {
    requestStarts.set(request.id, performance.now());
  });
  fastify.addHook("onResponse", async (request: FastifyRequest, reply: FastifyReply) => {
    const startedAt = requestStarts.get(request.id);
    requestStarts.delete(request.id);
    if (startedAt === undefined) return;
    const labels = {
      method: request.method,
      route: request.routeOptions.url ?? "unmatched",
      status_code: String(reply.statusCode),
    };
    requestCount.inc(labels);
    requestDuration.observe(labels, (performance.now() - startedAt) / 1000);
  });
  if (config.get("METRICS_ENABLED", { infer: true })) {
    const metricsToken = config.get("METRICS_BEARER_TOKEN", { infer: true });
    fastify.get("/metrics", async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.headers.authorization !== `Bearer ${metricsToken}`) {
        return reply.code(401).send({ detail: "Autenticação necessária." });
      }
      return reply.type(registry.contentType).send(await registry.metrics());
    });
  }

  app.setGlobalPrefix("api/v1", {
    exclude: [
      { path: "health/live", method: RequestMethod.GET },
      { path: "health/ready", method: RequestMethod.GET },
    ],
  });
  app.enableCors({
    origin: config.get("WEB_ORIGIN", { infer: true }),
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Idempotency-Key",
      "X-Request-Id",
      "X-Demo-Actor",
    ],
    exposedHeaders: ["X-Request-Id"],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalFilters(new ProblemDetailsFilter());

  if (config.get("NODE_ENV", { infer: true }) !== "production") {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle("Saldo em Dia")
        .setDescription("API REST para planejamento financeiro mensal e liquidações manuais.")
        .setVersion("1.0.0")
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup("docs", app, document, { useGlobalPrefix: false });
  }

  app.enableShutdownHooks();
  await app.listen(config.get("API_PORT", { infer: true }), "0.0.0.0");
}

void bootstrap();
