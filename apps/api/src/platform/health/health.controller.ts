import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { PrismaService } from "../database/prisma.service.js";

@ApiExcludeController()
@Controller("health")
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get("live")
  live() {
    return { status: "ok" };
  }

  @Get("ready")
  async ready() {
    try {
      await this.prisma.$queryRawUnsafe("SELECT 1");
      return { status: "ready" };
    } catch {
      throw new ServiceUnavailableException("A persistência obrigatória está indisponível.");
    }
  }
}
