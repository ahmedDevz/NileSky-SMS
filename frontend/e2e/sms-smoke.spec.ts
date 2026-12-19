import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = process.env.DEMO_PASSWORD;
if (!DEMO_PASSWORD) throw new Error("Set DEMO_PASSWORD in the environment before running Playwright E2E");

async function signIn(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
}

test.describe("authentication and access control", () => {
  test("anonymous visitors are redirected to the sign-in page", async ({ page }) => {
    await page.goto("/overview");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Welcome to NileSky SMS" })).toBeVisible();
  });

  test("invalid credentials are rejected with a visible error", async ({ page }) => {
    await signIn(page, "admin@nilesky.demo", "WrongPassword#1");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(/incorrect email or password/i)).toBeVisible();
  });

  test("technicians cannot reach governance pages even by direct URL", async ({ page }) => {
    await signIn(page, "technician@nilesky.demo");
    await expect(page).toHaveURL(/\/overview$/);
    await expect(page.getByRole("heading", { name: "Safety overview" })).toBeVisible();

    await expect(page.getByRole("link", { name: "Administration", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Audit trail", exact: true })).toHaveCount(0);

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "You do not have permission for this page" })).toBeVisible();

    await page.goto("/audit-trail");
    await expect(page.getByRole("heading", { name: "You do not have permission for this page" })).toBeVisible();
  });
});

test.describe("authenticated workspace", () => {
  test("accountable manager sees demo mode and can navigate every module", async ({ page }) => {
    await signIn(page, "admin@nilesky.demo");
    await expect(page).toHaveURL(/\/overview$/);
    await expect(page.getByRole("heading", { name: "Safety overview" })).toBeVisible();
    await expect(page.getByText("Demonstration data mode.", { exact: false })).toBeVisible();

    const modules = [
      ["Safety Reporting", "/reports", "Safety reporting"],
      ["Hazards & Risks", "/hazards", "Hazard register"],
      ["Safety Actions", "/actions", "Safety actions"],
      ["Management of Change", "/changes", "Management of change"],
      ["Safety Assurance", "/assurance", "Safety assurance"],
      ["Safety Promotion", "/promotion", "Safety promotion"],
      ["Administration", "/admin", "Administration"],
      ["Audit trail", "/audit-trail", "Audit trail"],
    ] as const;

    for (const [linkName, path, heading] of modules) {
      await page.getByRole("link", { name: linkName, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible();
    }
  });

  test("a technician can submit a safety report and see it listed", async ({ page }) => {
    const title = `E2E smoke report ${Date.now()}`;
    await signIn(page, "technician@nilesky.demo");
    await expect(page).toHaveURL(/\/overview$/);

    await page.getByRole("link", { name: "Safety Reporting", exact: true }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("heading", { name: "Safety reporting" })).toBeVisible();

    await page.getByTestId("new-report-button").click();
    const dialog = page.getByRole("dialog", { name: "Submit a safety report" });
    await expect(dialog).toBeVisible();
    await page.getByTestId("report-title").fill(title);
    await page
      .getByTestId("report-description")
      .fill("Automated end-to-end verification report describing a fictional tool control observation.");
    await dialog.getByRole("combobox").nth(1).selectOption({ label: "Base Maintenance" });
    await page.getByTestId("report-submit").click();

    await expect(page.getByText(title)).toBeVisible();
  });
});
