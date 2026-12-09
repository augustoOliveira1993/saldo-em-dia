import type { CanActivate, ExecutionContext } from "@nestjs/common";
import {
  Injectable,
  Inject,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { AppEnvironment } from "../config/config.module.js";
import { PrismaService } from "../database/prisma.service.js";
import type { ActorIdentity, RequestWithActor } from "./actor.js";

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);
  private jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService<AppEnvironment, true>,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithActor>();
    const mode = this.config.get("AUTH_MODE", { infer: true });

    if (mode === "demo") {
      const environment = this.config.get("NODE_ENV", { infer: true });
      const configuredActor = this.config.get("DEMO_USER_ID", { infer: true });
      if (environment === "production" || request.headers["x-demo-actor"] !== configuredActor) {
        throw new UnauthorizedException("A sessão demonstrativa não está disponível.");
      }
      request.user = {
        id: configuredActor,
        issuer: "local-demo",
        subject: configuredActor,
        email: "demo@saldo.local",
        name: "Demonstração",
      };
      return true;
    }

    const authorization = request.headers.authorization;
    if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) {
      throw new UnauthorizedException("Autenticação necessária.");
    }

    const issuer = this.config.get("OIDC_ISSUER", { infer: true });
    const jwksUri = this.config.get("OIDC_JWKS_URI", { infer: true });
    const audience = this.config.get("OIDC_AUDIENCE", { infer: true });
    if (!issuer || !jwksUri || !audience) throw new UnauthorizedException();

    let payload: Awaited<ReturnType<typeof jwtVerify>>["payload"];
    try {
      this.jwks ??= createRemoteJWKSet(new URL(jwksUri));
      ({ payload } = await jwtVerify(authorization.slice("Bearer ".length), this.jwks, {
        issuer,
        audience,
        algorithms: ["RS256", "ES256"],
      }));
    } catch (error) {
      const errorCode = safeErrorCode(error);
      this.logger.warn(
        `OIDC token verification failed ${JSON.stringify({
          errorName: safeErrorName(error),
          ...(errorCode ? { errorCode } : {}),
        })}`,
      );
      throw new UnauthorizedException("Token inválido ou expirado.");
    }

    if (typeof payload.sub !== "string" || typeof payload.iss !== "string") {
      throw new UnauthorizedException("O token não contém uma identidade válida.");
    }

    const account = await this.prisma.account
      .upsert({
        where: { issuer_subject: { issuer: payload.iss, subject: payload.sub } },
        create: {
          issuer: payload.iss,
          subject: payload.sub,
          email: typeof payload.email === "string" ? payload.email : null,
          displayName:
            typeof payload.name === "string"
              ? payload.name
              : typeof payload.preferred_username === "string"
                ? payload.preferred_username
                : null,
        },
        update: {
          ...(typeof payload.email === "string" ? { email: payload.email } : {}),
          ...(typeof payload.name === "string"
            ? { displayName: payload.name }
            : typeof payload.preferred_username === "string"
              ? { displayName: payload.preferred_username }
              : {}),
        },
        select: { id: true, issuer: true, subject: true, email: true, displayName: true },
      })
      .catch((error: unknown) => {
        const errorCode = safeErrorCode(error);
        this.logger.error(
          `OIDC account upsert failed ${JSON.stringify({
            errorName: safeErrorName(error),
            ...(errorCode ? { errorCode } : {}),
          })}`,
        );
        throw new InternalServerErrorException("Não foi possível preparar a identidade da conta.");
      });

    const actor: ActorIdentity = {
      id: account.id,
      issuer: account.issuer,
      subject: account.subject,
      email: account.email,
      name: account.displayName,
    };
    request.user = actor;
    return true;
  }
}

function safeErrorName(error: unknown): string {
  return error instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name)
    ? error.name
    : "UnknownError";
}

function safeErrorCode(error: unknown): string | undefined {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Za-z0-9._-]{1,64}$/.test(error.code)
    ? error.code
    : undefined;
}
