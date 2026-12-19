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
  await expect(page.getByRole("heading", { name: "Saldo no fim de cada mês" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mês a mês" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Contas que aumentaram" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Recebido e pago por mês/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /Saldo disponível e previsto/ })).toBeVisible();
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
    name: "Contas que aumentaram",
  });
  const increasedExpense = increasesTable.getByRole("row", {
    name: /Conta E2E com aumento/,
  });
  await expect(increasesTable.getByRole("columnheader")).toContainText([
    "Conta",
    "outubro de 2026",
    "dezembro de 2026",
    "Aumento",
    "Variação",
  ]);
  await expect(increasedExpense).toContainText("R$ 30,00");
  await expect(increasedExpense).toContainText("30%");

  const details = page.getByRole("heading", { name: /^Detalhes de/ });
  await expect(details).toHaveText("Detalhes de dezembro de 2026");
  await page.getByRole("button", { name: "Abrir outubro de 2026" }).click();
  await expect(details).toHaveText("Detalhes de outubro de 2026");
  await expect(details).toBeFocused();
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

test("recurring rules are created, edited, removed and restored", async ({ page }) => {
  await page.goto("/demo/dashboard");
  const workspace = await postThroughBff(page, "v1/workspaces", {
    name: `Recorrências E2E ${Date.now()}`,
    openingBalance: "0.00",
  });
  const { id } = workspace.body as { id: string };
  await page.goto(`/${id}/recorrencias`);
  const total = (label: string) => page.locator("dl > div").filter({ hasText: label });

  await page.getByRole("button", { name: "Nova recorrência" }).click();
  const create = page.getByRole("dialog", { name: "Nova recorrência" });
  await create.getByRole("combobox", { name: "Tipo" }).click();
  await page.getByRole("option", { name: "Receita que se repete" }).click();
  await expect(create.getByRole("combobox", { name: "Origem do dinheiro" })).toHaveCount(0);
  await create.getByLabel("Nome").fill("Salário E2E");
  await create.getByLabel("Categoria").fill("Salário");
  await create.getByLabel("Valor mensal").fill("1.900,00");
  await create.getByRole("button", { name: "Criar recorrência" }).click();
  await expect(create).toBeHidden();
  // A lista acompanha o tipo que acabou de ser criado.
  await expect(page.getByRole("list", { name: "Receitas" })).toContainText("R$ 1.900,00");

  await page.getByRole("button", { name: /^Contas 0/ }).click();
  await page.getByRole("button", { name: "Nova recorrência" }).click();
  await create.getByLabel("Nome").fill("Internet E2E");
  await create.getByLabel("Categoria").fill("Serviços");
  await create.getByLabel("Valor mensal").fill("80,00");
  await create.getByLabel("Dia esperado").fill("12");
  await create.getByRole("combobox", { name: "Origem do dinheiro" }).click();
  await page.getByRole("option", { name: /Salário E2E/ }).click();
  await create.getByRole("button", { name: "Criar recorrência" }).click();
  const bills = page.getByRole("list", { name: "Contas" });
  await expect(bills).toContainText("Sai de Salário E2E");
  await expect(total("Sobra antes dos avulsos")).toContainText("R$ 1.820,00");

  await page.getByRole("button", { name: "Editar Internet E2E" }).click();
  const edit = page.getByRole("dialog", { name: "Editar recorrência" });
  await edit.getByLabel("Valor mensal").fill("100,00");
  await expect(edit.getByText("De R$ 80,00 para R$ 100,00 por mês.")).toBeVisible();
  await expect(edit.getByRole("radio")).toHaveCount(2);
  await edit.getByRole("radio").last().check();
  await edit.getByRole("button", { name: "Salvar alteração" }).click();
  await expect(edit).toBeHidden();
  await expect(total("Sai todo mês")).toContainText("R$ 100,00");

  await page.getByRole("button", { name: "Remover recorrência Internet E2E" }).click();
  const remove = page.getByRole("dialog", { name: "Remover recorrência?" });
  await expect(remove.getByText(/Lançamentos que já existem continuam no mês/)).toBeVisible();
  await remove.getByRole("button", { name: "Remover recorrência" }).click();
  await expect(page.getByText("Nenhuma conta recorrente")).toBeVisible();
  await expect(total("Sai todo mês")).toContainText("R$ 0,00");

  await page.getByRole("button", { name: /^Removidas 1/ }).click();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("button", { name: "Reativar Internet E2E" })).toBeInViewport({
      ratio: 1,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.getByRole("button", { name: "Reativar Internet E2E" }).click();
  await page
    .getByRole("dialog", { name: "Reativar recorrência?" })
    .getByRole("button", { name: "Reativar recorrência" })
    .click();
  await expect(page.getByText("Nenhuma recorrência removida")).toBeVisible();
  await expect(total("Sai todo mês")).toContainText("R$ 100,00");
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
