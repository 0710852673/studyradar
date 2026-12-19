const { test, expect } = require(process.env.PLAYWRIGHT_TEST_MODULE || "/tmp/studyradar-playwright/node_modules/@playwright/test");

const publicRoutes = ["/", "/about", "/features", "/how-it-works", "/ol-al", "/terms", "/privacy"];

test.describe("public Study Radar pages", () => {
  for (const route of publicRoutes) {
    test(`renders ${route} without horizontal overflow on mobile and desktop`, async ({ page }) => {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        await expect(page.locator("body")).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        expect(overflow, `horizontal overflow at ${width}px on ${route}`).toBe(false);
      }
    });
  }
});

async function mockPublicAuthSettings(page, settings) {
  await page.route("**/rest/v1/rpc/get_public_auth_settings", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([{
        signups_enabled: settings.signupsEnabled,
        google_login_enabled: settings.googleLoginEnabled,
      }]),
    });
  });
}

test.describe("authentication UI with mocked Supabase", () => {
  test("shows a safe sign-in fallback when public auth settings cannot load", async ({ page }) => {
    await page.route("**/rest/v1/rpc/get_public_auth_settings", (route) =>
      route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "stubbed failure" }) }),
    );
    await page.goto("/auth");
    await expect(page.getByRole("heading", { name: "Study Radar" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Registration and Google sign-in are temporarily disabled");
    await expect(page.locator('form button[type="submit"]')).toBeEnabled();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  });

  test("enforces Terms consent before a mocked registration request", async ({ page }) => {
    await mockPublicAuthSettings(page, { signupsEnabled: true, googleLoginEnabled: true });
    let signupRequests = 0;
    await page.route("**/auth/v1/signup**", async (route) => {
      signupRequests += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ user: { id: "e2e-user", aud: "authenticated", role: "authenticated", email: "e2e@example.invalid", app_metadata: { provider: "email", providers: ["email"] }, user_metadata: { name: "Isolated E2E Student" }, identities: [], created_at: new Date().toISOString() }, session: null }),
      });
    });

    await page.goto("/auth?mode=signup");
    await expect(page.getByPlaceholder("Your name")).toBeVisible();
    await page.getByPlaceholder("Your name").fill("Isolated E2E Student");
    await page.getByPlaceholder("Email").fill("e2e@example.invalid");
    await page.getByPlaceholder("Password").fill("throwaway-password-123");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole("alert")).toContainText("Please accept the Terms and Privacy Policy");
    expect(signupRequests).toBe(0);

    await page.getByRole("checkbox").check();
    const signupResponse = page.waitForResponse((response) => response.url().includes("/auth/v1/signup"));
    await page.locator('form button[type="submit"]').click();
    await expect(await signupResponse).toBeTruthy();
    await expect(page.getByText("Check your inbox")).toBeVisible();
    expect(signupRequests).toBe(1);
  });

  test("does not expose registration when the public setting disables signups", async ({ page }) => {
    await mockPublicAuthSettings(page, { signupsEnabled: false, googleLoginEnabled: true });
    await page.goto("/auth?mode=signup");
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  });
});
