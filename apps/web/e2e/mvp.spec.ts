import { expect, test } from "@playwright/test";

test("demo dashboard presents the monthly balance and main sections", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Visão do mês" })).toBeVisible();
  await expect(page.getByText("Disponível agora", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navegação principal" })).toContainText(
    "Contas",
  );
  await expect(page.getByText("Saldo projetado")).toBeVisible();
});

test("a user can record a partial expense payment", async ({ page }) => {
  await page.goto("/demo/contas");
  await expect(page.getByRole("heading", { name: "Contas", exact: true })).toBeVisible();
  const energyRow = page.getByRole("row", { name: /Energia elétrica/ });
  await expect(energyRow).toBeVisible();
  await energyRow.getByRole("button", { name: "Registrar pagamento" }).click();
  await page.getByLabel("Valor recebido ou pago").fill("50,00");
  await page.getByRole("button", { name: "Confirmar movimentação" }).click();
  await expect(energyRow.getByText("Parcial")).toBeVisible();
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
