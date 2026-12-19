import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import type { ActorIdentity, RequestWithActor } from "../../../../platform/auth/actor.js";
import { Actor } from "../../../../platform/auth/actor.decorator.js";
import { AuthGuard } from "../../../../platform/auth/auth.guard.js";
import { WorkspaceAccessGuard } from "../../../../platform/auth/workspace-access.guard.js";
import { WorkspaceRoles } from "../../../../platform/auth/workspace-roles.decorator.js";
import { FinanceService } from "../../application/finance.service.js";
// Runtime DTO constructors are required by Nest ValidationPipe and Swagger metadata.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import {
  CloseMonthDto,
  CancelOccurrenceDto,
  CreateExpenseRuleDto,
  HistoricalImportDto,
  CreateOccurrenceDto,
  CreateSourceDto,
  CreateWorkspaceDto,
  MovementQueryDto,
  MonthLedgerQueryDto,
  OccurrenceQueryDto,
  ReopenMonthDto,
  ReverseMovementDto,
  SettleOccurrenceDto,
  UpdateOccurrenceDto,
  UpdateExpenseRuleDto,
  UpdateIncomeSourceDto,
  AnnualOverviewQueryDto,
  AnnualExpenseComparisonQueryDto,
} from "./finance.dto.js";

@ApiTags("session and workspaces")
@Controller()
@UseGuards(AuthGuard)
export class SessionController {
  constructor(@Inject(FinanceService) private readonly finance: FinanceService) {}

  @Get("session")
  @ApiBearerAuth()
  @ApiOkResponse({ description: "Ator autenticado e espaços financeiros acessíveis." })
  getSession(@Actor() actor: ActorIdentity) {
    return this.finance.getSession(actor);
  }

  @Get("consolidated/months/:month/summary")
  @ApiBearerAuth()
  @ApiOkResponse({
    description: "Resumo somente leitura dos espaços aos quais o ator tem vínculo.",
  })
  consolidatedSummary(@Actor() actor: ActorIdentity, @Param("month") month: string) {
    return this.finance.consolidatedSummary(actor, month);
  }

  @Post("workspaces")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Cria um espaço financeiro com saldo de abertura." })
  @ApiCreatedResponse()
  createWorkspace(
    @Actor() actor: ActorIdentity,
    @Body() body: CreateWorkspaceDto,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.createWorkspace(actor, body, request.id);
  }
}

@ApiTags("financial workspace")
@ApiBearerAuth()
@Controller("workspaces/:workspaceId")
@UseGuards(AuthGuard, WorkspaceAccessGuard)
@WorkspaceRoles("OWNER", "EDITOR", "VIEWER")
export class FinanceController {
  constructor(@Inject(FinanceService) private readonly finance: FinanceService) {}

  @Get("months/:month/summary")
  @ApiOkResponse({ description: "Resumo mensal calculado a partir das movimentações válidas." })
  summary(@Param("workspaceId") workspaceId: string, @Param("month") month: string) {
    return this.finance.summary(workspaceId, month);
  }

  @Get("months/:month/ledger")
  @ApiOkResponse({
    description:
      "Contas ou receitas do mês, agrupadas por urgência e com os totais da competência.",
  })
  ledger(
    @Param("workspaceId") workspaceId: string,
    @Param("month") month: string,
    @Query() query: MonthLedgerQueryDto,
  ) {
    return this.finance.monthLedger(workspaceId, month, query.kind);
  }

  @Get("months/:month/funding")
  @ApiOkResponse({
    description: "Contas previstas do mês somadas por origem do dinheiro e a sobra de cada fonte.",
  })
  funding(@Param("workspaceId") workspaceId: string, @Param("month") month: string) {
    return this.finance.monthFunding(workspaceId, month);
  }

  @Get("months/:month/cash-flow")
  @ApiOkResponse({
    description: "Movimentações do mês por dia, com o saldo ao fim de cada dia.",
  })
  cashFlow(@Param("workspaceId") workspaceId: string, @Param("month") month: string) {
    return this.finance.monthCashFlow(workspaceId, month);
  }

  @Get("recurrence-totals")
  @ApiOkResponse({ description: "Soma mensal das receitas e contas recorrentes ativas." })
  recurrenceTotals(@Param("workspaceId") workspaceId: string) {
    return this.finance.recurrenceTotals(workspaceId);
  }

  @Get("months/:month/forecast")
  @ApiOkResponse({
    description: "Lançamentos em aberto, atrasos e saldo previsto por data até o fim do mês.",
  })
  forecast(@Param("workspaceId") workspaceId: string, @Param("month") month: string) {
    return this.finance.monthForecast(workspaceId, month);
  }

  @Get("annual-overview")
  @ApiOkResponse({ description: "Visão anual com saldos, movimentos e aumentos de recorrências." })
  annualOverview(
    @Param("workspaceId") workspaceId: string,
    @Query() query: AnnualOverviewQueryDto,
  ) {
    return this.finance.getAnnualOverview(workspaceId, query.year);
  }

  @Get("annual-overview/expense-increases")
  @ApiOkResponse({ description: "Aumentos de contas recorrentes entre duas competências." })
  annualExpenseIncreases(
    @Param("workspaceId") workspaceId: string,
    @Query() query: AnnualExpenseComparisonQueryDto,
  ) {
    return this.finance.getAnnualExpenseIncreases(
      workspaceId,
      query.fromCompetence,
      query.toCompetence,
    );
  }

  @Post("months/:month/generate")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOperation({ summary: "Gera ocorrências recorrentes sem duplicar a regra na competência." })
  @ApiOkResponse()
  generateMonth(
    @Param("workspaceId") workspaceId: string,
    @Param("month") month: string,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.generateMonth(workspaceId, month, actor, request.id);
  }

  @Get("occurrences")
  @ApiOkResponse()
  listOccurrences(@Param("workspaceId") workspaceId: string, @Query() query: OccurrenceQueryDto) {
    return this.finance.listOccurrences(workspaceId, query);
  }

  @Post("occurrences")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiCreatedResponse()
  createOccurrence(
    @Param("workspaceId") workspaceId: string,
    @Body() body: CreateOccurrenceDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.createOccurrence(workspaceId, body, actor, request.id);
  }

  @Post("historical-imports")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOperation({ summary: "Importa um lote revisado de lançamentos históricos." })
  @ApiCreatedResponse()
  importHistorical(
    @Param("workspaceId") workspaceId: string,
    @Body() body: HistoricalImportDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.importHistorical(workspaceId, body, actor, request.id);
  }

  @Patch("occurrences/:occurrenceId")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOkResponse()
  updateOccurrence(
    @Param("workspaceId") workspaceId: string,
    @Param("occurrenceId") occurrenceId: string,
    @Body() body: UpdateOccurrenceDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.updateOccurrence(workspaceId, occurrenceId, body, actor, request.id);
  }

  @Post("occurrences/:occurrenceId/cancellation")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOkResponse({ description: "Cancela um planejamento sem apagar o histórico." })
  cancelOccurrence(
    @Param("workspaceId") workspaceId: string,
    @Param("occurrenceId") occurrenceId: string,
    @Body() body: CancelOccurrenceDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.cancelOccurrence(workspaceId, occurrenceId, body, actor, request.id);
  }

  @Get("income-sources")
  @ApiOkResponse()
  async listIncomeSources(@Param("workspaceId") workspaceId: string) {
    return { items: (await this.finance.listRules(workspaceId)).incomes };
  }

  @Post("income-sources")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiCreatedResponse()
  createIncomeSource(
    @Param("workspaceId") workspaceId: string,
    @Body() body: CreateSourceDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.createSource(workspaceId, body, actor, request.id);
  }

  @Patch("income-sources/:sourceId")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOkResponse({ description: "Cria uma revisão efetiva para a fonte de renda." })
  updateIncomeSource(
    @Param("workspaceId") workspaceId: string,
    @Param("sourceId") sourceId: string,
    @Body() body: UpdateIncomeSourceDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.updateIncomeSource(workspaceId, sourceId, body, actor, request.id);
  }

  @Get("expense-rules")
  @ApiOkResponse()
  async listExpenseRules(@Param("workspaceId") workspaceId: string) {
    return { items: (await this.finance.listRules(workspaceId)).expenses };
  }

  @Post("expense-rules")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiCreatedResponse()
  createExpenseRule(
    @Param("workspaceId") workspaceId: string,
    @Body() body: CreateExpenseRuleDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.createExpenseRule(workspaceId, body, actor, request.id);
  }

  @Patch("expense-rules/:ruleId")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOkResponse({ description: "Cria uma revisão efetiva para a regra de despesa." })
  updateExpenseRule(
    @Param("workspaceId") workspaceId: string,
    @Param("ruleId") ruleId: string,
    @Body() body: UpdateExpenseRuleDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.updateExpenseRule(workspaceId, ruleId, body, actor, request.id);
  }

  @Post("occurrences/:occurrenceId/settlements")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOperation({ summary: "Registra recebimento ou pagamento manual, parcial ou total." })
  @ApiCreatedResponse()
  settle(
    @Param("workspaceId") workspaceId: string,
    @Param("occurrenceId") occurrenceId: string,
    @Body() body: SettleOccurrenceDto,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.settle(workspaceId, occurrenceId, body, idempotencyKey, actor, request.id);
  }

  @Get("occurrences/:occurrenceId/movements")
  @ApiOkResponse()
  listOccurrenceMovements(
    @Param("workspaceId") workspaceId: string,
    @Param("occurrenceId") occurrenceId: string,
  ) {
    return this.finance.listMovements(workspaceId, { occurrenceId, limit: 100 });
  }

  @Get("movements")
  @ApiOkResponse()
  listMovements(@Param("workspaceId") workspaceId: string, @Query() query: MovementQueryDto) {
    return this.finance.listMovements(workspaceId, query);
  }

  @Post("movements/:movementId/reversals")
  @WorkspaceRoles("OWNER", "EDITOR")
  @ApiOperation({ summary: "Estorna uma liquidação com motivo, sem apagar o registro original." })
  @ApiCreatedResponse()
  reverse(
    @Param("workspaceId") workspaceId: string,
    @Param("movementId") movementId: string,
    @Body() body: ReverseMovementDto,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.reverse(
      workspaceId,
      movementId,
      body.reason,
      idempotencyKey,
      actor,
      request.id,
    );
  }

  @Post("months/:month/close")
  @WorkspaceRoles("OWNER")
  @ApiOperation({ summary: "Fecha o mês após confirmar o tratamento das pendências." })
  @ApiOkResponse()
  closeMonth(
    @Param("workspaceId") workspaceId: string,
    @Param("month") month: string,
    @Body() body: CloseMonthDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.closeMonth(workspaceId, month, body.confirmPending, actor, request.id);
  }

  @Post("months/:month/reopen")
  @WorkspaceRoles("OWNER")
  @ApiOperation({ summary: "Reabre o mês e invalida fechamentos posteriores para reconfirmação." })
  @ApiOkResponse()
  reopenMonth(
    @Param("workspaceId") workspaceId: string,
    @Param("month") month: string,
    @Body() body: ReopenMonthDto,
    @Actor() actor: ActorIdentity,
    @Req() request: RequestWithActor,
  ) {
    return this.finance.reopenMonth(workspaceId, month, body, actor, request.id);
  }
}
