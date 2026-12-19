import { expect, test, type Page } from "@playwright/test";

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
  new Date(),
);
const currentMonth = today.slice(0, 7);

function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthNumber! - 1 + offset, 1)).toISOString().slice(0, 7);
}

function label(month: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api/bff/v1/workspaces${path}`, { data });
  expect(response.status(), await response.text()).toBeLessThan(300);
  return (await response.json()) as { id: string };
}

async function createWorkspace(page: Page, startMonth: string): Promise<string> {
  const workspace = await post(page, "", {
    name: `Fechamento E2E ${Date.now()}`,
    openingBalance: "250.00",
    startDate: `${startMonth}-01`,
  });
  return workspace.id;
}

async function mockRole(page: Page, role: string) {
  await page.route("**/api/bff/v1/session", async (route) => {
    const response = await route.fetch();
    const session = (await response.json()) as { workspaces: { role: string }[] };
    await route.fulfill({
      response,
      json: {
        ...session,
        workspaces: session.workspaces.map((workspace) => ({ ...workspace, role })),
      },
    });
  });
}

test("a month with open entries is closed, survives a reload and is reopened", async ({ page }) => {
  const workspaceId = await createWorkspace(page, currentMonth);
  await post(page, `/${workspaceId}/occurrences`, {
    kind: "EXPENSE",
    description: "Conta pendente E2E",
    amount: "80.00",
    expectedDate: `${currentMonth}-01`,
    competence: currentMonth,
    fundingType: "SHARED",
  });

  await page.goto(`/${workspaceId}/dashboard?month=${currentMonth}`);
  await page.getByRole("link", { name: "Conferir e fechar o mês" }).click();
  await expect(page.getByRole("heading", { name: "Fechamento do mês", level: 1 })).toBeVisible();
  await expect(page.getByText("1 lançamento em aberto, contando")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "A pagar" }).last()).toContainText(
    "R$ 80,00",
  );

  const close = page.getByRole("button", { name: "Fechar o mês", exact: true });
  await expect(close).toBeDisabled();
  await page.getByRole("checkbox", { name: /Confirmo que vou fechar o mês/ }).check();
  await close.click();
  await expect(page.getByRole("status").filter({ hasText: "foi fechado com" })).toContainText(
    "R$ 250,00",
  );
  const closedHeading = page.getByRole("heading", {
    name: `O mês de ${label(currentMonth)} está fechado`,
  });
  await expect(closedHeading).toBeVisible();
  const year = currentMonth.slice(0, 4);
  await expect(page.getByRole("list", { name: `Meses de ${year}` })).toContainText("Fechado");

  // Um mês fechado recusa a geração de recorrências, mas precisa continuar consultável.
  await page.reload();
  await expect(closedHeading).toBeVisible();
  await expect(page.getByText(/Não foi possível preparar os lançamentos/)).toHaveCount(0);
  await page.goto(`/${workspaceId}/contas?month=${currentMonth}`);
  await expect(page.getByRole("listitem").filter({ hasText: "Conta pendente E2E" })).toBeVisible();
  await expect(page.getByText("Mês fechado.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Pagar|Nova conta)/ })).toHaveCount(0);

  await page.goto(`/${workspaceId}/fechamento?month=${currentMonth}`);
  await page.getByRole("button", { name: "Reabrir o mês" }).click();
  const confirm = page.getByRole("button", { name: "Confirmar reabertura" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel("Motivo para reabrir").fill("Correção E2E");
  await confirm.click();
  await expect(page.getByRole("status").filter({ hasText: "foi reaberto" })).toBeVisible();
  await expect(close).toBeVisible();
});

test("reopening an earlier month names the later months that must be closed again", async ({
  page,
}) => {
  const previousMonth = shiftMonth(currentMonth, -1);
  const workspaceId = await createWorkspace(page, previousMonth);
  for (const month of [previousMonth, currentMonth]) {
    await post(page, `/${workspaceId}/months/${month}/close`, { confirmPending: false });
  }
  await page.goto(`/${workspaceId}/fechamento?month=${previousMonth}`);
  await page.getByRole("button", { name: "Reabrir o mês" }).click();
  await page.getByLabel("Motivo para reabrir").fill("Correção E2E");
  await page.getByRole("button", { name: "Confirmar reabertura" }).click();
  await expect(page.getByRole("status").filter({ hasText: "foi reaberto" })).toContainText(
    label(currentMonth),
  );
});

test("a future month cannot be closed", async ({ page }) => {
  await page.goto(`/demo/fechamento?month=${shiftMonth(currentMonth, 1)}`);
  await expect(page.getByText(/Este mês ainda não começou/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar o mês", exact: true })).toHaveCount(0);
});

test("only owners can close a month", async ({ page }) => {
  await mockRole(page, "EDITOR");
  await page.goto("/demo/fechamento");
  await expect(page.getByText(/Somente o proprietário do espaço pode fechar/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar o mês", exact: true })).toHaveCount(0);
});

test("viewers can read a month even though they cannot prepare it", async ({ page }) => {
  await mockRole(page, "VIEWER");
  await page.route("**/api/bff/v1/workspaces/*/months/*/generate", (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/problem+json",
      body: JSON.stringify({
        type: "about:blank",
        title: "Acesso negado",
        status: 403,
        detail: "Seu perfil não permite esta ação.",
        instance: "/e2e",
        code: "HTTP_403",
        requestId: "e2e",
      }),
    }),
  );
  await page.goto("/demo/contas");
  await expect(page.getByRole("listitem").filter({ hasText: "Aluguel" })).toBeVisible();
});

test("the closing screen fits narrow viewports", async ({ page }) => {
  await page.goto("/demo/fechamento");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(page.getByRole("heading", { name: "Confira o saldo" })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});
