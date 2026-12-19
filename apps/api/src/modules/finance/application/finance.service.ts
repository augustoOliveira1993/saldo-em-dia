import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { ActorIdentity } from "../../../platform/auth/actor.js";
import { dateOnlyToUtc, parseMoneyToCents, validateCompetence } from "../domain/money.js";
import { FINANCE_REPOSITORY, type FinanceRepository } from "./finance-repository.port.js";
import type {
  CreateExpenseRuleDto,
  CreateOccurrenceDto,
  CreateSourceDto,
  CreateWorkspaceDto,
  CancelOccurrenceDto,
  OccurrenceQueryDto,
  ReopenMonthDto,
  SettleOccurrenceDto,
  UpdateExpenseRuleDto,
  UpdateIncomeSourceDto,
  UpdateOccurrenceDto,
} from "../infra/http/finance.dto.js";
import type { HistoricalImportRequest } from "@saldo/contracts";

@Injectable()
export class FinanceService {
  constructor(
    @Inject(FINANCE_REPOSITORY)
    private readonly repository: FinanceRepository,
  ) {}

  getSession(actor: ActorIdentity) {
    return this.repository.getSession(actor);
  }

  consolidatedSummary(actor: ActorIdentity, competence: string) {
    return this.validateCompetence(competence).then(() =>
      this.repository.getConsolidatedSummary(actor, competence),
    );
  }

  importHistorical(
    workspaceId: string,
    input: HistoricalImportRequest,
    actor: ActorIdentity,
    requestId: string,
  ) {
    try {
      if (!input.sourceFileName.trim()) throw new Error("Informe o nome do arquivo de origem.");
      const sourceRows = new Set<string>();
      for (const row of input.rows) {
        const sourceRow = `${row.sourceSheet.trim().toLocaleLowerCase("pt-BR")}:${row.sourceCell.trim().toUpperCase()}`;
        if (sourceRows.has(sourceRow))
          throw new Error("A planilha possui uma linha repetida na prévia.");
        sourceRows.add(sourceRow);
        validateCompetence(row.competence);
        dateOnlyToUtc(row.expectedDate);
        if (row.expectedDate.slice(0, 7) !== row.competence) {
          throw new Error("A data esperada deve pertencer à competência da linha.");
        }
        const amount = parseMoneyToCents(row.amount);
        const settled = parseMoneyToCents(row.settledAmount, true);
        if (amount <= 0n || settled < 0n || settled > amount) {
          throw new Error("Confira os valores de cada linha importada.");
        }
        if (settled > 0n !== (row.settledOn !== null)) {
          throw new Error("Informe a data de pagamento somente para itens pagos.");
        }
        if (row.settledOn) {
          dateOnlyToUtc(row.settledOn);
          if (row.settledOn.slice(0, 7) !== row.competence) {
            throw new Error("A data de pagamento deve pertencer à competência da linha.");
          }
        }
        if (row.kind === "INCOME" && (row.fundingType || row.fundingSourceId)) {
          throw new Error("Origem de salário não é permitida em uma receita.");
        }
        if (row.fundingType === "INCOME_SOURCE" && !row.fundingSourceId) {
          throw new Error("Selecione a fonte que pagará cada conta importada.");
        }
        if (row.fundingType === "SHARED" && row.fundingSourceId) {
          throw new Error("Saldo compartilhado não pode apontar para um salário.");
        }
      }
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Importação inválida.",
      );
    }
    return this.repository.importHistorical(workspaceId, input, actor, requestId);
  }

  createWorkspace(actor: ActorIdentity, input: CreateWorkspaceDto, requestId: string) {
    try {
      parseMoneyToCents(input.openingBalance, true);
      if (input.startDate) dateOnlyToUtc(input.startDate);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Saldo de abertura inválido.",
      );
    }
    return this.repository.createWorkspace(actor, input, requestId);
  }

  summary(workspaceId: string, competence: string) {
    return this.validateCompetence(competence).then(() =>
      this.repository.getSummary(workspaceId, competence),
    );
  }

  monthCashFlow(workspaceId: string, competence: string) {
    return this.validateCompetence(competence).then(() =>
      this.repository.getMonthCashFlow(workspaceId, competence),
    );
  }

  monthFunding(workspaceId: string, competence: string) {
    return this.validateCompetence(competence).then(() =>
      this.repository.getMonthFunding(workspaceId, competence),
    );
  }

  monthLedger(workspaceId: string, competence: string, kind: "INCOME" | "EXPENSE") {
    return this.validateCompetence(competence).then(() =>
      this.repository.getMonthLedger(workspaceId, competence, kind),
    );
  }

  monthForecast(workspaceId: string, competence: string) {
    return this.validateCompetence(competence).then(() =>
      this.repository.getMonthForecast(workspaceId, competence),
    );
  }

  getAnnualOverview(workspaceId: string, year: number) {
    return this.repository.getAnnualOverview(workspaceId, year);
  }

  getAnnualExpenseIncreases(workspaceId: string, fromCompetence: string, toCompetence: string) {
    this.assertCompetence(fromCompetence);
    this.assertCompetence(toCompetence);
    if (fromCompetence >= toCompetence) {
      throw new BadRequestException("O mês base deve ser anterior ao mês comparado.");
    }
    return this.repository.getAnnualExpenseIncreases(workspaceId, fromCompetence, toCompetence);
  }

  generateMonth(workspaceId: string, competence: string, actor: ActorIdentity, requestId: string) {
    this.assertCompetence(competence);
    return this.repository.generateMonth(workspaceId, competence, actor, requestId);
  }

  listOccurrences(workspaceId: string, query: OccurrenceQueryDto) {
    this.assertCompetence(query.month);
    return this.repository.listOccurrences(workspaceId, query);
  }

  createOccurrence(
    workspaceId: string,
    input: CreateOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    try {
      const amount = parseMoneyToCents(input.amount);
      if (amount <= 0n) throw new Error("O valor deve ser maior que zero.");
      dateOnlyToUtc(input.expectedDate);
      this.assertCompetence(input.competence);
      if (input.expectedDate.slice(0, 7) !== input.competence) {
        throw new Error("A data prevista deve pertencer à competência selecionada.");
      }
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Lançamento inválido.",
      );
    }
    return this.repository.createOccurrence(workspaceId, input, actor, requestId);
  }

  updateOccurrence(
    workspaceId: string,
    occurrenceId: string,
    input: UpdateOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    if (
      input.amount === undefined &&
      input.expectedDate === undefined &&
      input.description === undefined &&
      input.category === undefined &&
      input.fundingType === undefined &&
      input.fundingSourceId === undefined
    ) {
      throw new BadRequestException("Informe ao menos um campo para alterar.");
    }
    try {
      if (input.description !== undefined && !input.description.trim()) {
        throw new Error("Informe uma descrição para o lançamento.");
      }
      if (input.amount !== undefined && parseMoneyToCents(input.amount) <= 0n) {
        throw new Error("O valor deve ser maior que zero.");
      }
      if (input.expectedDate) dateOnlyToUtc(input.expectedDate);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Lançamento inválido.",
      );
    }
    return this.repository.updateOccurrence(workspaceId, occurrenceId, input, actor, requestId);
  }

  cancelOccurrence(
    workspaceId: string,
    occurrenceId: string,
    input: CancelOccurrenceDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    return this.repository.cancelOccurrence(workspaceId, occurrenceId, input, actor, requestId);
  }

  recurrenceTotals(workspaceId: string) {
    return this.repository.getRecurrenceTotals(workspaceId);
  }

  listRules(workspaceId: string) {
    return this.repository.listRules(workspaceId);
  }

  updateIncomeSource(
    workspaceId: string,
    sourceId: string,
    input: UpdateIncomeSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    this.assertCompetence(input.effectiveFrom);
    if (
      input.name === undefined &&
      input.amount === undefined &&
      input.expectedDay === undefined &&
      input.category === undefined &&
      input.active === undefined
    ) {
      throw new BadRequestException("Informe ao menos um campo para alterar.");
    }
    try {
      if (input.name !== undefined && !input.name.trim()) {
        throw new Error("Informe o nome da fonte de renda.");
      }
      if (input.amount !== undefined && parseMoneyToCents(input.amount) <= 0n) {
        throw new Error("O valor deve ser maior que zero.");
      }
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Fonte de renda inválida.",
      );
    }
    return this.repository.updateIncomeSource(workspaceId, sourceId, input, actor, requestId);
  }

  updateExpenseRule(
    workspaceId: string,
    ruleId: string,
    input: UpdateExpenseRuleDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    this.assertCompetence(input.effectiveFrom);
    if (
      input.name === undefined &&
      input.category === undefined &&
      input.amount === undefined &&
      input.dueDay === undefined &&
      input.fundingType === undefined &&
      input.fundingSourceId === undefined &&
      input.active === undefined
    ) {
      throw new BadRequestException("Informe ao menos um campo para alterar.");
    }
    try {
      if (input.name !== undefined && !input.name.trim()) {
        throw new Error("Informe o nome da regra de despesa.");
      }
      if (input.category !== undefined && !input.category.trim()) {
        throw new Error("Informe a categoria da regra de despesa.");
      }
      if (input.amount !== undefined && parseMoneyToCents(input.amount) <= 0n) {
        throw new Error("O valor deve ser maior que zero.");
      }
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Conta recorrente inválida.",
      );
    }
    return this.repository.updateExpenseRule(workspaceId, ruleId, input, actor, requestId);
  }

  createSource(
    workspaceId: string,
    input: CreateSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    try {
      this.assertCompetence(input.competence);
      if (parseMoneyToCents(input.amount) <= 0n)
        throw new Error("O valor deve ser maior que zero.");
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Fonte de receita inválida.",
      );
    }
    return this.repository.createSource(workspaceId, input, actor, requestId);
  }

  createExpenseRule(
    workspaceId: string,
    input: CreateExpenseRuleDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    try {
      this.assertCompetence(input.competence);
      if (parseMoneyToCents(input.amount) <= 0n)
        throw new Error("O valor deve ser maior que zero.");
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Conta recorrente inválida.",
      );
    }
    return this.repository.createExpenseRule(workspaceId, input, actor, requestId);
  }

  settle(
    workspaceId: string,
    occurrenceId: string,
    input: SettleOccurrenceDto,
    idempotencyKey: string | undefined,
    actor: ActorIdentity,
    requestId: string,
  ) {
    const key = this.requireIdempotencyKey(idempotencyKey);
    try {
      if (parseMoneyToCents(input.amount) <= 0n)
        throw new Error("O valor deve ser maior que zero.");
      dateOnlyToUtc(input.settledOn);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Movimentação inválida.",
      );
    }
    return this.repository.settle(workspaceId, occurrenceId, input, key, actor, requestId);
  }

  listMovements(
    workspaceId: string,
    query: { month?: string; occurrenceId?: string; limit: number; cursor?: string },
  ) {
    if (query.month) this.assertCompetence(query.month);
    return this.repository.listMovements(workspaceId, query);
  }

  reverse(
    workspaceId: string,
    movementId: string,
    reason: string,
    idempotencyKey: string | undefined,
    actor: ActorIdentity,
    requestId: string,
  ) {
    const key = this.requireIdempotencyKey(idempotencyKey);
    if (reason.trim().length < 2) throw new BadRequestException("Informe o motivo do estorno.");
    return this.repository.reverse(workspaceId, movementId, reason.trim(), key, actor, requestId);
  }

  closeMonth(
    workspaceId: string,
    competence: string,
    confirmPending: boolean,
    actor: ActorIdentity,
    requestId: string,
  ) {
    this.assertCompetence(competence);
    return this.repository.closeMonth(workspaceId, competence, confirmPending, actor, requestId);
  }

  reopenMonth(
    workspaceId: string,
    competence: string,
    input: ReopenMonthDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    this.assertCompetence(competence);
    if (input.reason.trim().length < 2)
      throw new BadRequestException("Informe o motivo da reabertura.");
    return this.repository.reopenMonth(
      workspaceId,
      competence,
      input.reason.trim(),
      actor,
      requestId,
    );
  }

  private assertCompetence(value: string): void {
    try {
      validateCompetence(value);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Competência inválida.",
      );
    }
  }

  private validateCompetence(value: string): Promise<void> {
    this.assertCompetence(value);
    return Promise.resolve();
  }

  private requireIdempotencyKey(value: string | undefined): string {
    if (!value || !/^[a-zA-Z0-9._:-]{12,100}$/.test(value)) {
      throw new BadRequestException("Envie uma chave Idempotency-Key válida.");
    }
    return value;
  }
}
