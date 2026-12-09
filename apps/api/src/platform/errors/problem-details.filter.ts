import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { Catch, HttpException, Logger, HttpStatus } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import type { RequestWithActor } from "../auth/actor.js";

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithActor>();
    const reply = http.getResponse<FastifyReply>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    if (!(exception instanceof HttpException)) {
      this.logger.error(
        `Unhandled exception for ${request.method} ${request.url} [requestId=${request.id}]`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }
    const raw = exception instanceof HttpException ? exception.getResponse() : undefined;
    const response = typeof raw === "object" && raw !== null ? raw : undefined;
    const message = response && "message" in response ? response.message : undefined;
    const validationMessages = Array.isArray(message)
      ? message.filter((entry): entry is string => typeof entry === "string")
      : [];
    const detail =
      typeof message === "string"
        ? message
        : validationMessages.length > 0
          ? "Revise os campos informados."
          : status >= 500
            ? "Ocorreu um erro interno. Tente novamente."
            : "Não foi possível concluir a solicitação.";
    const errors = validationMessages.length > 0 ? { body: validationMessages } : undefined;

    reply
      .status(status)
      .header("content-type", "application/problem+json")
      .send({
        type: "about:blank",
        title: status >= 500 ? "Erro interno" : this.title(status),
        status,
        detail,
        instance: request.url,
        code:
          response && "code" in response && typeof response.code === "string"
            ? response.code
            : "HTTP_" + String(status),
        requestId: request.id,
        ...(errors ? { errors } : {}),
      });
  }

  private title(status: number): string {
    if (status === 400) return "Requisição inválida";
    if (status === 401) return "Autenticação necessária";
    if (status === 403) return "Acesso negado";
    if (status === 404) return "Recurso não encontrado";
    if (status === 409) return "Conflito";
    if (status === 413) return "Conteúdo muito grande";
    if (status === 429) return "Muitas solicitações";
    if (status === 503) return "Serviço indisponível";
    return "Não foi possível concluir";
  }
}
