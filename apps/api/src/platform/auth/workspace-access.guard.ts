import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../database/prisma.service.js";
import type { RequestWithActor } from "./actor.js";
import { WORKSPACE_ROLES, type WorkspaceRole } from "./workspace-roles.decorator.js";

@Injectable()
export class WorkspaceAccessGuard implements CanActivate {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithActor>();
    const workspaceId = request.params.workspaceId;
    const actorId = request.user?.id;
    if (!workspaceId || !actorId) throw new NotFoundException();

    const membership = await this.prisma.membership.findFirst({
      where: { workspaceId, accountId: actorId },
      select: { role: true },
    });
    if (!membership) throw new NotFoundException("Espaço financeiro não encontrado.");

    const required = this.reflector.getAllAndOverride<WorkspaceRole[]>(WORKSPACE_ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (required && !required.includes(membership.role)) {
      throw new ForbiddenException("Você não tem permissão para esta ação.");
    }
    request.workspaceRole = membership.role;
    return true;
  }
}
