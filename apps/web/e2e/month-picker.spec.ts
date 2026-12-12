import { expect, test, type Page } from "@playwright/test";

async function viewportLayout(page: Page) {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const overflowingElements = Array.from(document.querySelectorAll<HTMLElement>("body *"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: String(element.className),
          text: element.textContent?.trim().slice(0, 50) ?? "",
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        };
      })
      .filter((element) => element.width > 0 && (element.left < 0 || element.right > width))
      .slice(0, 8);

    return { width, scrollWidth: document.documentElement.scrollWidth, overflowingElements };
  });
}

test("a user can select a month and return to the current competence on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const currentMonth = await page.evaluate(() => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    return `${year}-${month}`;
  });

  await page.goto(`/demo/dashboard?month=${currentMonth}`);
  await expect(page.getByRole("heading", { name: "Visão do mês", exact: true })).toBeVisible();
  const initialLayout = await viewportLayout(page);
  const picker = page.getByRole("button", { name: /Selecionar competência/ });
  await picker.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Escolher competência" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Competência selecionada")).toBeVisible();
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(390);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(picker).toBeFocused();

  await picker.click();
  await dialog.locator('button[aria-pressed="false"]:not(:disabled)').first().click();
  await expect(dialog).toBeHidden();
  await page.waitForURL(
    (url) => url.pathname === "/demo/dashboard" && url.searchParams.get("month") !== currentMonth,
  );
  await expect(page.getByRole("heading", { name: "Visão do mês", exact: true })).toBeVisible();

  await picker.click();
  await dialog.getByRole("button", { name: "Mês atual", exact: true }).click();
  await page.waitForURL((url) => url.searchParams.get("month") === currentMonth);
  const finalLayout = await viewportLayout(page);
  expect(
    finalLayout.scrollWidth,
    JSON.stringify({ initialLayout, finalLayout }),
  ).toBeLessThanOrEqual(390);
});

test("the month picker fits a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/demo/dashboard");
  const picker = page.getByRole("button", { name: /Selecionar competência/ });
  await expect(picker).toBeVisible();
  const compactPickerBox = await picker.boundingBox();
  expect(compactPickerBox).not.toBeNull();
  expect(compactPickerBox!.x + compactPickerBox!.width).toBeLessThanOrEqual(320);
  await picker.click();
  const dialog = page.getByRole("dialog", { name: "Escolher competência" });
  await expect(dialog).toBeVisible();
  const compactDialogBox = await dialog.boundingBox();
  expect(compactDialogBox).not.toBeNull();
  expect(compactDialogBox!.x + compactDialogBox!.width).toBeLessThanOrEqual(320);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
