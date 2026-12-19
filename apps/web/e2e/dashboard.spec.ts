import { expect, test, type Page } from "@playwright/test";

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
  new Date(),
);
const currentMonth = today.slice(0, 7);

function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthNumber! - 1 + offset, 1)).toISOString().slice(0, 7);
}

const previousMonth = shiftMonth(currentMonth, -1);
const nextMonth = shiftMonth(currentMonth, 1);

async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api/bff/v1/workspaces${path}`, { data });
  expect(response.status(), await response.text()).toBeLessThan(300);
  return (await response.json()) as { id: string };
}

async function createScenario(page: Page): Promise<string> {
  const { id } = await post(page, "", {
    name: `Painel E2E ${Date.now()}`,
    openingBalance: "100.00",
    startDate: `${previousMonth}-01`,
  });
  for (const [kind, description, amount, expectedDate] of [
    ["EXPENSE", "Conta atrasada E2E", "60.00", `${previousMonth}-10`],
    ["EXPENSE", "Conta futura E2E", "90.00", `${nextMonth}-01`],
    ["INCOME", "Receita futura E2E", "200.00", `${nextMonth}-05`],
  ] as const) {
    await post(page, `/${id}/occurrences`, {
      kind,
      description,
      amount,
      expectedDate,
      competence: expectedDate.slice(0, 7),
    });
  }
  return id;
}

test("an overdue entry from an earlier month comes first and can be paid from the dashboard", async ({
  page,
}) => {
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/dashboard?month=${currentMonth}`);

  const equation = page.getByRole("region", { name: "Saldo do mês" });
  await expect(equation).toContainText("R$ 100,00");
  await expect(equation).toContainText("R$ 60,00");
  await expect(equation).toContainText("R$ 40,00");
  await equation.getByText("De onde vem o disponível").click();
  await expect(equation.getByText(/Estornos já estão descontados/)).toBeVisible();

  await expect(page.getByText("1 lançamento atrasado")).toBeVisible();
  const agenda = page.getByRole("list", { name: "Lançamentos em aberto" });
  await expect(agenda.getByRole("listitem").first()).toContainText(/há \d+ dias/);
  await agenda.getByRole("button", { name: "Pagar Conta atrasada E2E" }).click();
  await page.getByRole("button", { name: "Confirmar movimentação" }).click();

  await expect(page.getByText("Tudo em dia por aqui")).toBeVisible();
  await expect(page.getByText("1 lançamento atrasado")).toHaveCount(0);
  await expect(page.getByText(/o saldo deve continuar em R\$ 40,00/)).toBeVisible();
});

test("the forecast warns about a negative balance and lists the values", async ({ page }) => {
  const workspaceId = await createScenario(page);
  await page.goto(`/${workspaceId}/dashboard?month=${nextMonth}`);
  const day = `01/${nextMonth.slice(5)}`;
  await expect(page.getByText(`−R$ 50,00 em ${day}`, { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: /Saldo previsto de/ })).toBeVisible();
  await page.getByText("Ver valores por data").click();
  await expect(page.getByRole("row").last()).toContainText("R$ 150,00");
});

test("the dashboard fits narrow viewports and hides actions from viewers", async ({ page }) => {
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
  await page.goto(`/${workspaceId}/dashboard?month=${nextMonth}`);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("list", { name: "Lançamentos em aberto" })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await expect(page.getByRole("button", { name: /^(Pagar|Receber) / })).toHaveCount(0);
});
