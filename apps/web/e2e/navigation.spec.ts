import { expect, test } from "@playwright/test";

test("the sidebar groups every screen and marks the current one", async ({ page }) => {
  await page.goto("/demo/historico?month=2026-12");
  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  const groups = {
    "Dia a dia": ["Visão do mês", "Contas", "Receitas", "Fluxo de caixa"],
    Planejar: ["Recorrências", "Fechamento do mês"],
    Acompanhar: ["Análises", "Histórico", "Visão consolidada"],
  };
  for (const [name, items] of Object.entries(groups)) {
    await expect(menu.getByRole("list", { name, exact: true }).getByRole("link")).toHaveText(items);
  }
  await expect(menu.getByRole("link")).toHaveCount(10);
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Histórico");

  await menu.getByRole("link", { name: "Configurações" }).click();
  await page.waitForURL("**/demo/configuracoes?month=2026-12");
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Configurações");
});

test("the sidebar keeps every link and the logout reachable on a short desktop window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/demo/dashboard");
  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  await menu.getByRole("link", { name: "Configurações" }).focus();
  await expect(menu.getByRole("link", { name: "Configurações" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Sair da sessão" })).toBeInViewport({ ratio: 1 });
});

for (const width of [320, 390]) {
  test(`the bottom bar navigates and opens the full menu at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/demo/dashboard?month=2026-12");
    const bar = page.getByRole("navigation", { name: "Navegação móvel" });
    await expect(bar).toBeInViewport({ ratio: 1 });
    await expect(bar.getByRole("button", { name: "Novo lançamento" })).toBeVisible();
    const controls = bar.locator("a, button");
    await expect(controls).toHaveCount(5);
    for (const control of await controls.all()) {
      const box = await control.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }

    await bar.getByRole("link", { name: "Contas" }).click();
    await page.waitForURL("**/demo/contas?month=2026-12");
    await expect(bar.locator('[aria-current="page"]')).toHaveText("Contas");

    const more = bar.getByRole("button", { name: "Mais", exact: true });
    await more.click();
    const panel = page.getByRole("dialog", { name: "Navegação" });
    await expect(panel.getByRole("link")).toHaveCount(10);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(more).toBeFocused();

    await more.click();
    await panel.getByRole("link", { name: "Análises" }).click();
    await page.waitForURL("**/demo/analises?month=2026-12");
    await expect(panel).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });
}

test("a new entry can be created from the bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/recorrencias");
  const add = page
    .getByRole("navigation", { name: "Navegação móvel" })
    .getByRole("button", { name: "Novo lançamento" });
  const chooser = page.getByRole("dialog", { name: "Novo lançamento" });
  const form = page.getByRole("dialog", { name: "Nova conta avulsa" });

  await add.click();
  await chooser.getByRole("button", { name: "Nova conta", exact: true }).click();
  await expect(chooser).toBeHidden();
  await expect(form.getByLabel("Descrição")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(add).toBeFocused();

  const description = "E2E barra inferior " + Date.now();
  await add.click();
  await chooser.getByRole("button", { name: "Nova conta", exact: true }).click();
  await form.getByLabel("Descrição").fill(description);
  await form.getByLabel("Valor esperado").fill("45,90");
  await form.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(form).toBeHidden();
  await page.getByRole("link", { name: "Contas", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: description })).toBeVisible();
});

test("viewers do not get the new entry button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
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
  const sessionLoaded = page.waitForResponse("**/api/bff/v1/session");
  await page.goto("/demo/contas");
  await sessionLoaded;
  await expect(page.getByText("Somente leitura").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Novo lançamento" })).toHaveCount(0);
});
