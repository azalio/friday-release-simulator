import { expect, test } from "@playwright/test";

test("Back rolls the decision counters back before Postmortem", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.clear();
    Date.now = () => 1_720_000_000_000;
    Math.random = () => 0.123456;
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Start Shift" }).click();

  const rightChoice = page
    .locator("main")
    .getByRole("button")
    .filter({ hasText: /→$/ });

  await rightChoice.click();
  await rightChoice.click();
  await page.getByRole("button", { name: "Back" }).click();

  for (let turn = 0; turn < 30; turn += 1) {
    if (await page.getByRole("heading", { name: "Postmortem" }).count()) {
      break;
    }
    await page.keyboard.press("ArrowRight");
  }

  await expect(page.getByRole("heading", { name: "Postmortem" })).toBeVisible();

  const metric = async (label: string) => {
    const text = await page
      .getByText(new RegExp(`^${label}: \\d+$`))
      .innerText();
    return Number(text.split(": ")[1]);
  };

  const decisions = await metric("Decisions");
  const onTime = await metric("On time");
  const timedOut = await metric("Timed out");

  expect(onTime + timedOut).toBe(decisions);
});
