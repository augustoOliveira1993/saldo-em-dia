import { apiProblemSchema, type ApiProblem } from "@saldo/contracts";

export class ApiClientError extends Error {
  readonly status: number;
  readonly problem: ApiProblem | null;

  constructor(status: number, problem: ApiProblem | null, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.problem = problem;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: BodyInit | object;
  idempotencyKey?: string;
  baseUrl?: string;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, idempotencyKey, baseUrl = "/api/bff", headers: inputHeaders, ...init } = options;
  const headers = new Headers(inputHeaders);
  headers.set("accept", "application/json, application/problem+json");
  if (idempotencyKey) headers.set("idempotency-key", idempotencyKey);
  if (body !== undefined && !(body instanceof FormData) && typeof body !== "string") {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(baseUrl + path, {
    ...init,
    headers,
    ...(body === undefined
      ? {}
      : {
          body:
            body instanceof FormData || typeof body === "string"
              ? body
              : JSON.stringify(body),
        }),
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    const parsed = apiProblemSchema.safeParse(payload);
    const problem = parsed.success ? parsed.data : null;
    throw new ApiClientError(
      response.status,
      problem,
      problem?.detail ?? "Não foi possível concluir a solicitação.",
    );
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
