import { expect, test, type Page } from "@playwright/test";

async function createExpense(page: Page, description: string) {
  await page.getByRole("button", { name: "Nova conta", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nova conta avulsa" });
  await dialog.getByLabel("Descrição").fill(description);
  await dialog.getByLabel("Categoria (opcional)").fill("Teste E2E");
  await dialog.getByLabel("Valor esperado").fill("321,55");
  await dialog.getByRole("button", { name: "Salvar lançamento" }).click();
  const row = entry(page, description);
  await expect(row).toBeVisible();
  return row;
}

function entry(page: Page, description: string) {
  return page.getByRole("listitem").filter({ hasText: description });
}

async function postThroughBff(page: Page, path: string, body: Record<string, unknown>) {
  return page.evaluate(
    async ({ path, body }) => {
      const response = await fetch(`/api/bff/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: (await response.json()) as unknown };
    },
    { path, body },
  );
}

async function getThroughBff(page: Page, path: string) {
  return page.evaluate(async (requestPath) => {
    const response = await fetch(`/api/bff/${requestPath}`);
    return { status: response.status, body: (await response.json()) as unknown };
  }, path);
}

test("demo dashboard presents the monthly balance and main sections", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Visão do mês" })).toBeVisible();
  await expect(page.getByText("Disponível agora", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navegação principal" })).toContainText(
    "Contas",
  );
  await expect(page.getByText(/^Previsto em /)).toBeVisible();
});

test("annual analysis shows cashflow, balances, monthly detail and recurring increases", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/analises");

  await expect(page.getByRole("heading", { name: "Análises", exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Ano do relatório" })).toBeVisible();
  await expect(page.getByText("Recebido no ano", { exact: true })).toBeVisible();
  await expect(page.getByText("Pago no ano", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recebido e pago por mês" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saldo disponível e projeção" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Visão geral dos meses" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Contas que aumentaram" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Recebido e pago por mês/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /Saldo disponível e projeção/ })).toBeVisible();
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Navegação" }).getByRole("link", { name: "Análises" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fitsViewport).toBe(true);
});

test("annual analysis compares recurring expenses between selected months", async ({ page }) => {
  await page.goto("/demo/dashboard");
  const createdWorkspace = await postThroughBff(page, "v1/workspaces", {
    name: `Comparação E2E ${Date.now()}`,
    openingBalance: "0.00",
    startDate: "2026-10-01",
  });
  expect(createdWorkspace.status).toBe(201);
  if (
    typeof createdWorkspace.body !== "object" ||
    createdWorkspace.body === null ||
    !("id" in createdWorkspace.body) ||
    typeof createdWorkspace.body.id !== "string"
  ) {
    throw new Error("A API não retornou o identificador do espaço E2E.");
  }
  const workspaceId = createdWorkspace.body.id;

  const createdRule = await postThroughBff(page, `v1/workspaces/${workspaceId}/expense-rules`, {
    name: "Conta E2E com aumento",
    category: "Serviços",
    amount: "100.00",
    dueDay: 15,
    competence: "2026-10",
  });
  expect(createdRule.status).toBe(201);
  const listedRules = await getThroughBff(page, `v1/workspaces/${workspaceId}/expense-rules`);
  expect(listedRules.status).toBe(200);
  if (
    typeof listedRules.body !== "object" ||
    listedRules.body === null ||
    !("items" in listedRules.body) ||
    !Array.isArray(listedRules.body.items)
  ) {
    throw new Error("A API não retornou a lista de contas recorrentes E2E.");
  }
  const ruleRecord = (listedRules.body.items as unknown[]).find(
    (item: unknown): item is { id: string; name: string } =>
      typeof item === "object" &&
      item !== null &&
      "id" in item &&
      typeof item.id === "string" &&
      "name" in item &&
      item.name === "Conta E2E com aumento",
  );
  if (!ruleRecord) {
    throw new Error("A API não retornou o identificador da conta recorrente E2E.");
  }
  const ruleId = ruleRecord.id;

  const generated = await postThroughBff(
    page,
    `v1/workspaces/${workspaceId}/months/2026-12/generate`,
    {},
  );
  expect(generated.status).toBe(201);
  const revised = await page.evaluate(
    async ({ path, body }) => {
      const response = await fetch(`/api/bff/${path}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: (await response.json()) as unknown };
    },
    {
      path: `v1/workspaces/${workspaceId}/expense-rules/${ruleId}`,
      body: { version: 1, effectiveFrom: "2026-12", amount: "130.00" },
    },
  );
  expect(revised.status).toBe(200);

  await page.goto(`/${workspaceId}/analises?month=2026-12`);
  await expect(page.getByRole("heading", { name: "Análises", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Mês base" }).click();
  await page.getByRole("option", { name: /outubro de 2026/i }).click();

  const increasesTable = page.getByRole("table", {
    name: "Aumentos mensais de contas recorrentes",
  });
  const increasedExpense = increasesTable.getByRole("row", {
    name: /Conta E2E com aumento/,
  });
  await expect(increasedExpense).toContainText("outubro de 2026");
  await expect(increasedExpense).toContainText("dezembro de 2026");
  await expect(increasedExpense).toContainText("R$ 30,00");
  await expect(increasedExpense).toContainText("30%");
});

test("a user can record a partial expense payment", async ({ page }) => {
  await page.goto("/demo/contas");
  await expect(page.getByRole("heading", { name: "Contas", exact: true })).toBeVisible();
  const energyRow = entry(page, "Energia elétrica");
  const paymentButton = energyRow.getByRole("button", { name: "Pagar Energia elétrica" });
  await paymentButton.click();
  await page.getByLabel("Valor recebido ou pago").fill("50,00");
  await page.getByRole("button", { name: "Confirmar movimentação" }).click();
  await expect(energyRow.getByText("Parcial")).toBeVisible();

  await energyRow.getByRole("button").first().click();
  const detail = page.getByRole("dialog", { name: "Energia elétrica" });
  await expect(detail.getByText(/estorne antes as movimentações/)).toBeVisible();
  await expect(detail.getByRole("button", { name: "Editar lançamento" })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: "Cancelar lançamento" })).toHaveCount(0);

  await detail.getByRole("button", { name: "Registrar pagamento" }).click();
  await page.getByLabel("Valor recebido ou pago").fill("150,00");
  await page.getByRole("button", { name: "Confirmar movimentação" }).click();
  await expect(detail.getByText("Paga", { exact: true })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Registrar pagamento" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("list", { name: "Pagas" }).getByText("Energia elétrica"),
  ).toBeVisible();

  // O estorno também parte do detalhe e devolve o valor ao saldo em aberto.
  await energyRow.getByRole("button").first().click();
  await detail.getByRole("button", { name: /^Estornar −R\$ 50,00/ }).click();
  await page.getByLabel("Motivo do estorno").fill("Correção E2E");
  await page.getByRole("button", { name: "Confirmar estorno" }).click();
  await expect(detail.getByText(/Estorno · Correção E2E/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(paymentButton).toBeVisible();
});

test("the mobile workspace shell fits a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/dashboard");
  await expect(page.getByRole("navigation", { name: "Navegação móvel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Visão do mês" })).toBeVisible();
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fitsViewport).toBe(true);
});

test("a planned expense can be edited and cancelled without removing its history on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/contas");
  const description = "E2E editar " + Date.now();
  const row = await createExpense(page, description);

  await row.getByRole("button").first().click();
  await page.getByRole("button", { name: "Editar lançamento" }).click();
  const editDialog = page.getByRole("dialog", { name: "Editar lançamento" });
  const box = await editDialog.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null),
  ).toBe(true);
  const updatedDescription = description + " atualizado";
  await editDialog.getByLabel("Descrição").fill(updatedDescription);
  await editDialog.getByRole("button", { name: "Salvar alteração" }).click();
  const detail = page.getByRole("dialog", { name: updatedDescription });
  await detail.getByRole("button", { name: "Cancelar lançamento" }).click();
  const cancelDialog = page.getByRole("dialog", { name: "Cancelar lançamento?" });
  await expect(cancelDialog.getByText(/histórico será mantido/i)).toBeVisible();
  const confirmCancellation = cancelDialog.getByRole("button", { name: "Confirmar cancelamento" });
  await confirmCancellation.hover();
  await expect(page.getByRole("tooltip")).toContainText(/cancele apenas o planejamento/i);
  await confirmCancellation.click();
  await expect(detail.getByText("Cancelada", { exact: true })).toBeVisible();
  await expect(detail.getByText(/histórico foi preservado/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("list", { name: "Canceladas" }).getByText(updatedDescription),
  ).toBeVisible();
});

test("edit errors for conflict and forbidden status keep the form values", async ({ page }) => {
  await page.goto("/demo/contas");
  const description = "E2E erro " + Date.now();
  const row = await createExpense(page, description);
  let patchCount = 0;
  await page.route("**/api/bff/v1/workspaces/*/occurrences/*", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    patchCount += 1;
    const status = patchCount === 1 ? 409 : 403;
    await route.fulfill({
      status,
      contentType: "application/problem+json",
      body: JSON.stringify({
        type: "about:blank",
        title: patchCount === 1 ? "Conflito" : "Permissão negada",
        status,
        detail: "Resposta de teste.",
        instance: "/e2e",
        code: patchCount === 1 ? "CONFLICT" : "FORBIDDEN",
        requestId: "e2e",
      }),
    });
  });

  await row.getByRole("button").first().click();
  await page.getByRole("button", { name: "Editar lançamento" }).click();
  const dialog = page.getByRole("dialog", { name: "Editar lançamento" });
  const changedValue = description + " preservado";
  await dialog.getByLabel("Descrição").fill(changedValue);
  await dialog.getByRole("button", { name: "Salvar alteração" }).click();
  await expect(dialog.getByRole("alert")).toContainText("mudou");
  await expect(dialog.getByLabel("Descrição")).toHaveValue(changedValue);

  await dialog.getByRole("button", { name: "Salvar alteração" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Seu perfil não pode alterar este espaço");
  await expect(dialog.getByLabel("Descrição")).toHaveValue(changedValue);
  expect(patchCount).toBe(2);
});

test("recurrence edits show their effective competence and removal archives the rule", async ({
  page,
}) => {
  await page.goto("/demo/recorrencias");
  const name = "E2E recorrência " + Date.now();
  await page.getByRole("button", { name: "Nova receita", exact: true }).click();
  const createDialog = page.getByRole("dialog", { name: "Nova receita recorrente" });
  await createDialog.getByLabel("Nome").fill(name);
  await createDialog.getByLabel("Categoria").fill("Salário E2E");
  await createDialog.getByLabel("Valor mensal").fill("900,00");
  await createDialog.getByLabel("Dia esperado").fill("5");
  await createDialog.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(createDialog).toBeHidden();
  const editRuleButton = page.getByRole("button", { name: "Editar " + name });
  await expect(editRuleButton).toBeVisible();
  await editRuleButton.hover();
  await expect(page.getByRole("tooltip")).toContainText("competência efetiva");

  await editRuleButton.click();
  const editDialog = page.getByRole("dialog", { name: "Editar recorrência" });
  await expect(
    editDialog.getByText(/ocorrências abertas a partir desta competência/i),
  ).toBeVisible();
  const updatedName = name + " ajustada";
  await editDialog.getByLabel("Nome").fill(updatedName);
  await editDialog.getByRole("button", { name: "Salvar alteração" }).click();
  const updatedRuleButton = page.getByRole("button", { name: "Editar " + updatedName });
  await expect(updatedRuleButton).toBeVisible();

  const removeButton = page.getByRole("button", { name: "Remover recorrência " + updatedName });
  await removeButton.hover();
  await expect(page.getByRole("tooltip")).toContainText("cancele-os em Contas ou Receitas");
  await removeButton.click();
  const disableDialog = page.getByRole("dialog", { name: "Remover recorrência?" });
  await expect(disableDialog.getByText(/continuam nas telas Contas ou Receitas/i)).toBeVisible();
  await disableDialog.getByRole("button", { name: "Remover recorrência" }).click();
  await expect(page.getByRole("button", { name: "Editar " + updatedName })).toHaveCount(0);

  const expenseName = "E2E conta recorrente " + Date.now();
  await page.getByRole("button", { name: "Nova conta", exact: true }).click();
  const expenseDialog = page.getByRole("dialog", { name: "Nova conta recorrente" });
  await expenseDialog.getByLabel("Nome").fill(expenseName);
  await expenseDialog.getByLabel("Categoria").fill("Serviços E2E");
  await expenseDialog.getByLabel("Valor mensal").fill("80,00");
  await expenseDialog.getByLabel("Dia esperado").fill("12");
  await expenseDialog.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(expenseDialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Remover recorrência " + expenseName }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remover recorrência " + expenseName }).click();
  const removeExpenseDialog = page.getByRole("dialog", { name: "Remover recorrência?" });
  await removeExpenseDialog.getByRole("button", { name: "Remover recorrência" }).click();
  await expect(page.getByRole("button", { name: "Editar " + expenseName })).toHaveCount(0);

  const showInactive = page.getByRole("button", { name: "Mostrar inativas" });
  await expect(showInactive).toBeVisible();
  await showInactive.hover();
  await expect(page.getByRole("tooltip")).toContainText("para poder reativá-las");
  await showInactive.click();
  const rule = page
    .locator("li")
    .filter({ has: page.getByRole("button", { name: "Reativar " + updatedName }) });
  await expect(rule.getByText("Inativa")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reativar " + updatedName })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reativar " + expenseName })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ocultar inativas" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fitsViewport).toBe(true);
});

test("viewers see financial records as read-only", async ({ page }) => {
  await page.route("**/api/bff/v1/session", async (route) => {
    const response = await route.fetch();
    const session = (await response.json()) as {
      workspaces: { id: string; role: string }[];
      [key: string]: unknown;
    };
    await route.fulfill({
      response,
      json: {
        ...session,
        workspaces: session.workspaces.map((workspace) => ({ ...workspace, role: "VIEWER" })),
      },
    });
  });
  await page.goto("/demo/contas");
  await expect(page.getByText("Somente leitura")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Pagar|Definir valor|Nova conta)/ })).toHaveCount(
    0,
  );
  await entry(page, "Aluguel").getByRole("button").click();
  const detail = page.getByRole("dialog", { name: "Aluguel" });
  await expect(detail.getByText("Valor previsto")).toBeVisible();
  await expect(
    detail.getByRole("button", { name: /Registrar|Editar|Cancelar|Estornar/ }),
  ).toHaveCount(0);
});
