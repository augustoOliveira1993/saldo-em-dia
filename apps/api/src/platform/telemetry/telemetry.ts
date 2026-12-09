import { NodeSDK } from "@opentelemetry/sdk-node";
import { FastifyInstrumentation } from "@opentelemetry/instrumentation-fastify";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

let sdk: NodeSDK | undefined;

export async function startTelemetry(
  endpoint: string | undefined,
  serviceName: string,
): Promise<void> {
  if (!endpoint || sdk) return;
  sdk = new NodeSDK({
    serviceName,
    traceExporter: new OTLPTraceExporter({ url: endpoint }),
    instrumentations: [new HttpInstrumentation(), new FastifyInstrumentation()],
  });
  sdk.start();
}
