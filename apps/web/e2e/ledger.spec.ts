import { expect, test, type Page } from "@playwright/test";

const currentMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" })
  .format(new Date())
  .slice(0, 7);

function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthNumber! - 1 + offset, 1)).toISOString().slice(0, 7);
}

const previousMonth = shiftMonth(currentMonth, -1);
const laterMonth = shiftMonth(currentMonth, 2);

async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api/bff/v1/workspaces${path}`, { data });
  expect(response.status(), await response.text()).toBeLessThan(300);
  return (await response.json()) as { id: string };
}

async function createScenario(page: Page): Promise<string> {
  const { id } = await post(page, "", {
    name: `Contas E2E ${Date.now()}`,
    openingBalance: "100.00",
    startDate: `${previousMonth}-01`,
  });
  for (const [description, category, amount, expectedDate] of [
    ["Energia E2E", "Moradia", "60.00", `${previousMonth}-10`],
    ["Farmácia E2E", "Saúde", "15.00", `${previousMonth}-12`],
    ["Seguro E2E", "Carro", "90.00", `${laterMonth}-20`],
  ] as const) {
    await post(page, `/${id}/occurrences`, {
      kind: "EXPENSE",
      description,
      category,
      amount,
      expectedDate,
      competence: expectedDate.slice(0, 7),
    });
  }
  return id;
}

test("bills are grouped by urgency and can be filtered and searched", async ({ page }) => {
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/contas?month=${previousMonth}`);

  const overdue = page.getByRole("list", { name: "Atrasadas" });
  await expect(overdue.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("R$ 75,00 em atraso")).toBeVisible();

  await overdue.getByRole("button", { name: "Pagar Energia E2E" }).click();
  await page.getByRole("button", { name: "Confirmar movimentação" }).click();
  await expect(page.getByRole("list", { name: "Pagas" })).toContainText("Energia E2E");
  await expect(page.getByText("R$ 15,00 em atraso")).toBeVisible();

  await page.getByRole("button", { name: /^Pagas 1/ }).click();
  await expect(overdue).toHaveCount(0);
  await page.getByRole("button", { name: /^Todas 2/ }).click();

  // A busca ignora acentos e também olha a categoria.
  await page.getByLabel("Buscar lançamento").fill("saude");
  await expect(overdue).toContainText("Farmácia E2E");
  await expect(page.getByRole("list", { name: "Pagas" })).toHaveCount(0);
  await page.getByLabel("Buscar lançamento").fill("nada parecido");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByRole("list", { name: "Pagas" })).toBeVisible();
});

test("a month points to overdue entries left in earlier months", async ({ page }) => {
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/contas?month=${laterMonth}`);
  await expect(page.getByRole("list", { name: "Mais adiante" })).toContainText("Seguro E2E");
  await expect(page.getByText(/2 lançamentos atrasados de meses anteriores/)).toContainText(
    "R$ 75,00",
  );
  await page.getByRole("link", { name: "Ver na Visão do mês" }).click();
  await expect(page.getByRole("list", { name: "Lançamentos em aberto" })).toContainText(
    "Energia E2E",
  );
});

test("the list and the entry details fit narrow viewports", async ({ page }) => {
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/contas?month=${previousMonth}`);
  await page.getByRole("button", { name: "Pagar Farmácia E2E" }).click();
  await page.getByLabel("Valor recebido ou pago").fill("5,00");
  await page.getByRole("button", { name: "Confirmar movimentação" }).click();
  await expect(page.getByText("Parcial", { exact: true })).toBeVisible();

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/${workspaceId}/contas?month=${previousMonth}`);
    const entry = page.getByRole("listitem").filter({ hasText: "Energia E2E" });
    const open = entry.getByRole("button").first();
    await expect(open).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    // O cartão corta o que passa da borda, então a rolagem da página não acusa o problema.
    const card = (await page.getByRole("list", { name: "Atrasadas" }).boundingBox())!;
    const pay = (await page.getByRole("button", { name: "Pagar Farmácia E2E" }).boundingBox())!;
    expect(pay.x + pay.width).toBeLessThanOrEqual(card.x + card.width);

    await open.click();
    const detail = page.getByRole("dialog", { name: "Energia E2E" });
    await expect(detail.getByText("Nada registrado ainda.")).toBeVisible();
    const box = (await detail.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);

    // Voltar do pagamento mantém o detalhe aberto e o foco onde estava.
    const settle = detail.getByRole("button", { name: "Registrar pagamento" });
    await settle.click();
    await page.keyboard.press("Escape");
    await expect(settle).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
  }
});
