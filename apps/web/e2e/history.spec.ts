import { expect, test, type Page } from "@playwright/test";

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
  new Date(),
);

function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthNumber! - 1 + offset, 1)).toISOString().slice(0, 7);
}

const currentMonth = today.slice(0, 7);
const previousMonth = shiftMonth(currentMonth, -1);
const nextMonth = shiftMonth(currentMonth, 1);

async function post(page: Page, path: string, data: unknown, key?: string) {
  const response = await page.request.post(`/api/bff/v1/workspaces${path}`, {
    data,
    ...(key ? { headers: { "idempotency-key": key } } : {}),
  });
  expect(response.status(), await response.text()).toBeLessThan(300);
  return (await response.json()) as { id: string };
}

async function createEntry(
  page: Page,
  workspaceId: string,
  entry: { kind: "INCOME" | "EXPENSE"; description: string; amount: string; expectedDate: string },
) {
  const competence = entry.expectedDate.slice(0, 7);
  return (await post(page, `/${workspaceId}/occurrences`, { ...entry, competence })).id;
}

/** Saldo de R$ 100,00; no mês anterior entram R$ 500,00 e saem 55 pagamentos de R$ 1,00. */
async function createScenario(page: Page): Promise<string> {
  const { id } = await post(page, "", {
    name: `Histórico E2E ${Date.now()}`,
    openingBalance: "100.00",
    startDate: `${previousMonth}-01`,
  });
  const settle = (occurrenceId: string, amount: string, settledOn: string, key: string) =>
    post(
      page,
      `/${id}/occurrences/${occurrenceId}/settlements`,
      { amount, settledOn, method: "Pix" },
      `${id}-${key}`,
    );
  const salary = await createEntry(page, id, {
    kind: "INCOME",
    description: "Salário E2E",
    amount: "500.00",
    expectedDate: `${previousMonth}-03`,
  });
  await settle(salary, "500.00", `${previousMonth}-03`, "salary");
  const market = await createEntry(page, id, {
    kind: "EXPENSE",
    description: "Mercado E2E",
    amount: "60.00",
    expectedDate: `${previousMonth}-10`,
  });
  for (let index = 0; index < 55; index += 1) {
    await settle(market, "1.00", `${previousMonth}-10`, `market-${index}`);
  }
  return id;
}

async function expectToFit(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

test("history lists the whole month, filters by type and reverses a payment", async ({ page }) => {
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/historico?month=${previousMonth}`);

  const list = page.getByRole("list", { name: "Movimentações" });
  await expect(page.getByRole("button", { name: /^Todas 56/ })).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveCount(56);
  await page.getByRole("button", { name: /^Recebimentos 1/ }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("+R$ 500,00");

  await page.getByRole("button", { name: /^Estornar Salário E2E/ }).click();
  const dialog = page.getByRole("dialog", { name: "Estornar movimentação" });
  await dialog.getByLabel("Motivo do estorno").fill("Valor errado");
  await dialog.getByRole("button", { name: "Confirmar estorno" }).click();
  await expect(list.getByText("Estornada")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Estornar/ })).toHaveCount(0);

  // O estorno tem a data de hoje e aparece no mês atual.
  await page.goto(`/${workspaceId}/historico?month=${currentMonth}`);
  await page.getByRole("button", { name: /^Estornos 1/ }).click();
  await expect(list).toContainText("Valor errado");
  await expect(list).toContainText("−R$ 500,00");
});

test("history fits narrow viewports and is read-only for viewers", async ({ page }) => {
  await page.route("**/api/bff/v1/session", async (route) => {
    const response = await route.fetch();
    const session = (await response.json()) as { workspaces: { role: string }[] };
    await route.fulfill({
      response,
      json: {
        ...session,
        workspaces: session.workspaces.map((workspace) => ({ ...workspace, role: "VIEWER" })),
      },
    });
  });
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/historico?month=${previousMonth}`);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("list", { name: "Movimentações" })).toBeVisible();
    await expectToFit(page);
  }
  await expect(page.getByRole("button", { name: /^Estornar/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Importar planilha" })).toHaveCount(0);
  await page.goto(`/${workspaceId}/historico/importar`);
  await expect(page.getByText("Somente leitura")).toBeVisible();
  await expect(page.getByLabel("Escolher planilha Excel")).toHaveCount(0);
});

test("cash flow shows the balance of each day and what is still planned", async ({ page }) => {
  const workspaceId = await createScenario(page);
  const bill = { kind: "EXPENSE", description: "Aluguel E2E", amount: "200.00" } as const;
  await createEntry(page, workspaceId, { ...bill, expectedDate: `${nextMonth}-05` });

  await page.goto(`/${workspaceId}/fluxos?month=${previousMonth}`);
  await expect(page.getByRole("img", { name: /Saldo diário de/ })).toBeVisible();
  const realized = page.getByRole("list", { name: "Movimentações por dia" });
  // Com 55 pagamentos no dia, o saldo só fecha se a API considerar o mês inteiro.
  await expect(realized.getByText("Saldo R$ 545,00")).toBeVisible();
  await expect(realized.getByText("Saldo R$ 600,00")).toBeVisible();
  await expect(page.getByText("Saldo no fim do mês")).toBeVisible();

  await page.goto(`/${workspaceId}/fluxos?month=${nextMonth}`);
  const planned = page.getByRole("list", { name: "Previsões por dia" });
  await expect(planned).toContainText("Aluguel E2E");
  // Restam R$ 5,00 do mercado em atraso, além do aluguel.
  await expect(planned).toContainText("Em atraso desde");
  await expect(planned.getByText("Saldo R$ 340,00")).toBeVisible();
  await page.getByRole("button", { name: "Já realizado" }).click();
  await expect(page.getByText("Nada movimentado neste mês")).toBeVisible();

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole("button", { name: "Ainda previsto" }).click();
    await expect(planned).toBeVisible();
    await expectToFit(page);
  }
});
