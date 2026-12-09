import { Module } from "@nestjs/common";
import { AppConfigModule } from "./platform/config/config.module.js";
import { DatabaseModule } from "./platform/database/database.module.js";
import { HealthController } from "./platform/health/health.controller.js";
import { FinanceModule } from "./modules/finance/finance.module.js";

@Module({
  imports: [AppConfigModule, DatabaseModule, FinanceModule],
  controllers: [HealthController],
})
export class AppModule {}
