import { expect, test, type Page } from "@playwright/test";
import { utils, write } from "xlsx";

async function expectToFit(page: Page) {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** Cada mês traz uma conta paga, uma pendente e um salário. */
function createSpreadsheet(): Buffer {
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, utils.aoa_to_sheet([["Resumo"]]), "Database");
  for (const sheet of ["julho", "agosto", "Setembro", "Outubro", "Novembro"]) {
    const rows = [
      ["Aluguel E2E", 1000, "ok"],
      ["Dentista Augusto", 200],
      ["Salário casa", null, 3000],
    ];
    utils.book_append_sheet(workbook, utils.aoa_to_sheet(rows), sheet);
  }
  return write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

test("the first access creates the workspace with its income and bills", async ({ page }) => {
  await page.goto("/onboarding");
  const name = `Primeiro acesso ${Date.now()}`;
  await page.getByLabel("Nome do espaço").fill(name);
  await page.getByLabel(/^Saldo no início de/).fill("abc");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Informe um valor");
  await page.getByLabel(/^Saldo no início de/).fill("1.850,00");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: "Quem recebe e quanto?" })).toBeFocused();
  await page.getByLabel("Nome").fill("Salário E2E");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("valor de Salário E2E");
  await page.getByLabel("Valor mensal").fill("5.200,00");
  await expectToFit(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.getByLabel("Nome").fill("Aluguel E2E");
  await page.getByLabel("Valor mensal").fill("2400");
  await page.getByRole("button", { name: "Adicionar conta" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();

  // A linha em branco é ignorada.
  await expect(page.getByText("Aluguel E2E · todo dia 5")).toBeVisible();
  await expect(page.getByText("+R$ 5.200,00")).toBeVisible();

  // Uma falha no meio não pode repetir o que já foi criado.
  let failed = false;
  let workspacesCreated = 0;
  await page.route("**/api/bff/v1/workspaces", async (route) => {
    workspacesCreated += 1;
    await route.continue();
  });
  await page.route("**/expense-rules", async (route) => {
    if (failed) return route.continue();
    failed = true;
    await route.abort();
  });
  await page.getByRole("button", { name: "Criar espaço e abrir o mês" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("O espaço já foi criado");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("heading", { name: "Visão do mês" })).toBeVisible();
  expect(workspacesCreated).toBe(1);

  const workspaceId = new URL(page.url()).pathname.split("/")[1]!;
  await page.goto(`/${workspaceId}/recorrencias`);
  await expect(page.getByRole("button", { name: /^Contas 1/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Receitas 1/ })).toBeVisible();

  // Nada foi pago ainda, então o disponível é o saldo informado.
  await page.goto(`/${workspaceId}/consolidado`);
  const row = page
    .getByRole("list", { name: "Saldo por espaço" })
    .getByRole("listitem")
    .filter({ hasText: name });
  await expect(row).toContainText("Proprietário");
  await expect(row).toContainText("R$ 1.850,00");
  await expectToFit(page);
});

test("a workspace is created from the settings screen", async ({ page }) => {
  await page.goto("/demo/configuracoes");
  await expect(page.getByRole("heading", { name: "Papéis de acesso" })).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "Criar espaço" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar espaço financeiro" });
  const name = `Espaço E2E ${Date.now()}`;
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Saldo inicial").fill("-10,50");
  await dialog.getByRole("button", { name: "Criar espaço" }).click();
  await expect(page).not.toHaveURL(/\/demo\//);
  await expect(page.getByRole("heading", { name: "Visão do mês" })).toBeVisible();

  await page.goto(`${new URL(page.url()).pathname.replace("dashboard", "configuracoes")}`);
  await expect(
    page
      .getByRole("list", { name: "Seus espaços" })
      .getByRole("listitem")
      .filter({ hasText: name }),
  ).toContainText("Atual");
});

test("a spreadsheet is reviewed, imported and not duplicated", async ({ page }) => {
  const created = await page.request.post("/api/bff/v1/workspaces", {
    data: {
      name: `Importação E2E ${Date.now()}`,
      openingBalance: "0.00",
      startDate: "2026-07-01",
    },
  });
  const { id } = (await created.json()) as { id: string };
  await page.goto(`/${id}/historico/importar`);

  const input = page.getByLabel("Escolher planilha Excel");
  await input.setInputFiles({
    name: "contas.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a;b"),
  });
  await expect(page.locator("main").getByRole("alert")).toContainText("Escolha um arquivo .xlsx");

  const file = {
    name: "contas-2026.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: createSpreadsheet(),
  };
  await input.setInputFiles(file);
  await expect(
    page.getByText("15 lançamentos · 5 pagos ou recebidos · 10 em aberto"),
  ).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toContainText("Há contas de Augusto");
  await page.getByLabel("Marcar salários como recebidos").check();
  await expect(page.getByText("10 pagos ou recebidos · 5 em aberto")).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "Importar 15 lançamentos" }).click();
  await expect(page.getByRole("heading", { name: "15 lançamentos importados" })).toBeVisible();

  await page.getByRole("button", { name: "Importar outra planilha" }).click();
  await input.setInputFiles(file);
  await page.getByLabel("Marcar salários como recebidos").check();
  await page.getByRole("button", { name: "Importar 15 lançamentos" }).click();
  await expect(page.getByText("15 já existiam e foram ignorados.")).toBeVisible();

  await page.getByRole("link", { name: "Ver histórico" }).click();
  await expect(page.getByRole("button", { name: /^Todas 2/ })).toBeVisible();
});

test("the login screen leads to the demonstration and explains an error", async ({ page }) => {
  await page.goto("/login?erro=api");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Não foi possível concluir o acesso",
  );
  await expectToFit(page);
  await page.getByRole("link", { name: "Entrar na demonstração" }).click();
  await expect(page.getByRole("heading", { name: "Visão do mês" })).toBeVisible();
});
