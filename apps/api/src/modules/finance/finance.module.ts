import { Module } from "@nestjs/common";
import { AuthGuard } from "../../platform/auth/auth.guard.js";
import { WorkspaceAccessGuard } from "../../platform/auth/workspace-access.guard.js";
import { FinanceService } from "./application/finance.service.js";
import { FINANCE_REPOSITORY } from "./application/finance-repository.port.js";
import { FinanceController, SessionController } from "./infra/http/finance.controller.js";
import { PrismaFinanceRepository } from "./infra/persistence/prisma-finance.repository.js";

@Module({
  controllers: [SessionController, FinanceController],
  providers: [
    FinanceService,
    PrismaFinanceRepository,
    { provide: FINANCE_REPOSITORY, useExisting: PrismaFinanceRepository },
    AuthGuard,
    WorkspaceAccessGuard,
  ],
})
export class FinanceModule {}
