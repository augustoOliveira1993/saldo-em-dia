import {
  BadRequestException,
  Inject,
  Injectable,
} from "@nestjs/common";
import type { ActorIdentity } from "../../../platform/auth/actor.js";
import {
  dateOnlyToUtc,
  parseMoneyToCents,
  validateCompetence,
} from "../domain/money.js";
import {
  FINANCE_REPOSITORY,
  type FinanceRepository,
} from "./finance-repository.port.js";
import type {
  CreateExpenseRuleDto,
  CreateOccurrenceDto,
  CreateSourceDto,
  CreateWorkspaceDto,
  OccurrenceQueryDto,
  ReopenMonthDto,
  SettleOccurrenceDto,
  UpdateOccurrenceDto,
} from "../infra/http/finance.dto.js";

@Injectable()
export class FinanceService {
  constructor(
    @Inject(FINANCE_REPOSITORY)
    private readonly repository: FinanceRepository,
  ) {}

  getSession(actor: ActorIdentity) {
    return this.repository.getSession(actor);
  }

  createWorkspace(actor: ActorIdentity, input: CreateWorkspaceDto, requestId: string) {
    try {
      parseMoneyToCents(input.openingBalance, true);
      if (input.startDate) dateOnlyToUtc(input.startDate);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Saldo de abertura inválido.");
    }
    return this.repository.createWorkspace(actor, input, requestId);
  }

  summary(workspaceId: string, competence: string) {
    return this.validateCompetence(competence).then(() => this.repository.getSummary(workspaceId, competence));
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
      throw new BadRequestException(error instanceof Error ? error.message : "Lançamento inválido.");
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
    try {
      if (input.amount !== undefined && parseMoneyToCents(input.amount) <= 0n) {
        throw new Error("O valor deve ser maior que zero.");
      }
      if (input.expectedDate) dateOnlyToUtc(input.expectedDate);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Lançamento inválido.");
    }
    return this.repository.updateOccurrence(workspaceId, occurrenceId, input, actor, requestId);
  }

  listRules(workspaceId: string) {
    return this.repository.listRules(workspaceId);
  }

  createSource(
    workspaceId: string,
    input: CreateSourceDto,
    actor: ActorIdentity,
    requestId: string,
  ) {
    try {
      this.assertCompetence(input.competence);
      if (parseMoneyToCents(input.amount) <= 0n) throw new Error("O valor deve ser maior que zero.");
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Fonte de receita inválida.");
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
      if (parseMoneyToCents(input.amount) <= 0n) throw new Error("O valor deve ser maior que zero.");
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Conta recorrente inválida.");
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
      if (parseMoneyToCents(input.amount) <= 0n) throw new Error("O valor deve ser maior que zero.");
      dateOnlyToUtc(input.settledOn);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Movimentação inválida.");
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
    if (input.reason.trim().length < 2) throw new BadRequestException("Informe o motivo da reabertura.");
    return this.repository.reopenMonth(workspaceId, competence, input.reason.trim(), actor, requestId);
  }

  private assertCompetence(value: string): void {
    try {
      validateCompetence(value);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "Competência inválida.");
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
