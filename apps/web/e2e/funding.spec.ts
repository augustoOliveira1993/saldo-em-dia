import { expect, test, type Page } from "@playwright/test";

const currentMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" })
  .format(new Date())
  .slice(0, 7);

async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api/bff/v1/workspaces${path}`, { data });
  expect(response.status(), await response.text()).toBeLessThan(300);
  return (await response.json()) as { id: string };
}

test("bills are summed by funding source on the dashboard and in income", async ({ page }) => {
  const { id } = await post(page, "", {
    name: `Origens E2E ${Date.now()}`,
    openingBalance: "0.00",
    startDate: `${currentMonth}-01`,
  });
  for (const [name, amount] of [
    ["Salário Ana", "1000.00"],
    ["Salário Beto", "500.00"],
  ]) {
    await post(page, `/${id}/income-sources`, {
      name,
      amount,
      expectedDay: 28,
      competence: currentMonth,
    });
  }
  const response = await page.request.get(`/api/bff/v1/workspaces/${id}/income-sources`);
  const { items: sources } = (await response.json()) as {
    items: { id: string; name: string }[];
  };
  const sourceId = (name: string) => sources.find((source) => source.name === name)!.id;
  for (const [description, amount, funding] of [
    [
      "Aluguel E2E",
      "300.00",
      { fundingType: "INCOME_SOURCE", fundingSourceId: sourceId("Salário Ana") },
    ],
    [
      "Cartão E2E",
      "650.00",
      { fundingType: "INCOME_SOURCE", fundingSourceId: sourceId("Salário Beto") },
    ],
    ["Internet E2E", "80.00", { fundingType: "SHARED" }],
    ["Extra E2E", "20.00", {}],
  ] as const) {
    await post(page, `/${id}/occurrences`, {
      kind: "EXPENSE",
      description,
      amount,
      expectedDate: `${currentMonth}-28`,
      competence: currentMonth,
      ...funding,
    });
  }

  await page.goto(`/${id}/dashboard?month=${currentMonth}`);
  const rows = page.getByRole("list", { name: "Contas por origem" }).getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(rows.filter({ hasText: "Salário Ana" })).toContainText("R$ 300,00 de R$ 1.000,00");
  await expect(rows.filter({ hasText: "Salário Beto" })).toContainText(
    "As contas passam R$ 150,00 da receita",
  );
  await expect(rows.filter({ hasText: "Saldo compartilhado" })).toContainText("R$ 80,00");
  await expect(rows.filter({ hasText: "Sem origem definida" })).toContainText("R$ 20,00");

  await page.goto(`/${id}/receitas?month=${currentMonth}`);
  const cards = page.getByRole("list", { name: "Resumo por fonte de renda" }).getByRole("listitem");
  await expect(cards.filter({ hasText: "Salário Ana" })).toContainText("R$ 700,00");
  await expect(cards.filter({ hasText: "Salário Beto" })).toContainText("−R$ 150,00");

  for (const path of ["dashboard", "receitas"]) {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${id}/${path}?month=${currentMonth}`);
      await expect(page.getByText("Salário Beto").first()).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    }
  }
});
