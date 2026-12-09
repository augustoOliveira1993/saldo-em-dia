import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { INestApplication } from "@nestjs/common";
import type { Type } from "@nestjs/common";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

process.env.DATABASE_URL ??= "postgresql://saldo:saldo_dev@localhost:5432/saldo?schema=public";
process.env.NODE_ENV ??= "development";

const outputPath = resolve(process.cwd(), "openapi.json");
let app: INestApplication | undefined;
try {
  const [{ AppModule }, { PrismaService }] = await Promise.all([
    import(pathToFileURL(resolve(process.cwd(), "dist/app.module.js")).href) as Promise<{
      AppModule: Type<object>;
    }>,
    import(
      pathToFileURL(resolve(process.cwd(), "dist/platform/database/prisma.service.js")).href
    ) as Promise<{ PrismaService: Type<object> }>,
  ]);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();
  app = moduleRef.createNestApplication(new FastifyAdapter({ logger: false }), { logger: false });
  await app.init();
  app.setGlobalPrefix("api/v1");
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("Saldo em Dia API")
      .setDescription(
        "Contratos REST para workspaces, competências, recorrências e movimentações financeiras.",
      )
      .setVersion("1.0.0")
      .addBearerAuth()
      .build(),
  );
  const serialized = `${JSON.stringify(document, null, 2)}\n`;

  if (process.argv.includes("--check")) {
    const existing = await readFile(outputPath, "utf8").catch(() => null);
    if (existing !== serialized) {
      process.stderr.write(
        "openapi.json está desatualizado. Execute pnpm contract:generate e revise o diff.\n",
      );
      process.exitCode = 1;
    } else {
      process.stdout.write("Contrato OpenAPI atualizado.\n");
    }
  } else {
    await writeFile(outputPath, serialized, "utf8");
    process.stdout.write(`Contrato OpenAPI gravado em ${outputPath}.\n`);
  }
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exitCode = 1;
} finally {
  await app?.close();
}
