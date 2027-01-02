import { expect, type Page, test } from "@playwright/test";
import { mockFlights } from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockFlights(page);
});

test("homepage shows the season's winners and stats", async ({ page }) => {
  await page.goto("/?season=2024");

  await expect(
    page.getByRole("heading", { name: "CGC 2024 Trophies" }),
  ).toBeVisible();

  // Season stat card (ALL FLIGHTS = 273 / 368 attempts for 2024).
  await expect(page.getByText("368 attempts")).toBeVisible();

  // A known ladder-trophy winner for 2024.
  const row = page.locator("tr", { hasText: "Pot Pewter Pringle" });
  await expect(row).toContainText("Alex Holswilder");
  await expect(row).toContainText("18682");
});

test("a trophy detail page renders its scored flights", async ({ page }) => {
  await page.goto("/?season=2023");
  await page.getByRole("link", { name: "Mug Metal Machin Trophy" }).click();

  await expect(
    page.getByRole("heading", { name: "Mug Metal Machin Trophy" }),
  ).toBeVisible();

  // 2023 winner of this distance trophy.
  const table = page.locator("table");
  await expect(table).toContainText("Mark Lawrence-jones");
  await expect(table).toContainText("465.9");
});

// Flight 121723 is excluded from the 2024 Kelman Clock in trophies.config.ts.
for (const path of ["/trophy/7", "/admin"]) {
  test(`excluded flights aren't listed on ${path}`, async ({ page }) => {
    await page.goto(`${path}?season=2024`);
    await expect(page.getByText("The Kelman Clock").last()).toBeVisible();
    await expect(page.getByText("Excluded flights")).toHaveCount(0);
    await expect(page.getByText("award stands")).toHaveCount(0);
  });
}

test("switching season updates the results", async ({ page }) => {
  await page.goto("/?season=2024");
  await expect(
    page.locator("tr", { hasText: "Pot Pewter Pringle" }),
  ).toContainText("Alex Holswilder");

  await page.getByRole("button", { name: "Previous season" }).click();

  await expect(page).toHaveURL(/season=2023/);
  await expect(
    page.locator("tr", { hasText: "Pot Pewter Pringle" }),
  ).toContainText("Robert Theil");
});

test("an unknown trophy id is handled gracefully", async ({ page }) => {
  await page.goto("/trophy/999?season=2024");
  await expect(page.getByText("Unknown trophy: 999")).toBeVisible();
});

test("the homepage loads with no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/?season=2024");
  await page.waitForLoadState("networkidle");

  // Ignore the missing-favicon 404, which is unrelated to the app.
  const appErrors = errors.filter((e) => !e.includes("favicon"));
  expect(appErrors).toEqual([]);
});

test("a failed flight download shows an error message", async ({ page }) => {
  // Registered after beforeEach's mock, so it takes precedence.
  await page.route("**/getlogfilescsv/**", (route) =>
    route.fulfill({ status: 503, body: "Service Unavailable" }),
  );

  await page.goto("/?season=2024");

  await expect(page.getByText("Failed to load flight data.")).toBeVisible();
});

test("icon-only links are named by their tooltips", async ({ page }) => {
  await page.goto("/trophy/8?season=2023");

  const ladderLink = page.getByRole("link", { name: "BGA Ladder" }).first();
  await expect(ladderLink).toBeVisible();
  await expect(
    page.getByRole("link", { name: "IGC Viewer" }).first(),
  ).toBeVisible();

  // The tooltip is shown on keyboard focus, not just on hover.
  const tooltip = page.getByRole("tooltip", { name: "BGA Ladder" }).first();
  await expect(tooltip).toHaveCSS("opacity", "0");
  await ladderLink.focus();
  await expect(tooltip).toHaveCSS("opacity", "1");

  await page.goto("/?season=2024");
  await expect(page.getByRole("link", { name: "Admin view" })).toBeVisible();
});

test("ladder rows can be expanded from the keyboard", async ({ page }) => {
  await page.goto("/trophy/L1?season=2024");
  const rows = page.locator("tbody tr");
  const toggle = page.getByRole("button", {
    name: "Flights for Alex Holswilder",
  });
  // Count the rows only once the results have rendered: counting straight
  // after the navigation can catch the page still loading.
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  const collapsedRows = await rows.count();

  await toggle.focus();
  await page.keyboard.press("Enter");

  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  // The winner's six counting flights are listed under their row.
  await expect(rows).toHaveCount(collapsedRows + 6);
});

test("the season picker stays within the available seasons", async ({
  page,
}) => {
  const currentYear = new Date().getFullYear();

  // A hand-edited season beyond the range: can't go further, and stepping
  // back lands on the latest real season rather than 2098.
  await page.goto("/?season=2099");
  await expect(
    page.getByRole("button", { name: "Next season" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Previous season" }).click();
  await expect(page).toHaveURL(new RegExp(`season=${currentYear}`));

  // Likewise below the first season.
  await page.goto("/?season=1990");
  await expect(
    page.getByRole("button", { name: "Previous season" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Next season" }).click();
  await expect(page).toHaveURL(/season=2007/);
});

test("the home page fits a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?season=2024");
  await expect(page.getByRole("link", { name: "Glass Jug" })).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

for (const id of ["1", "L1", "L5"]) {
  test(`trophy ${id}'s results fit a phone screen`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`/trophy/${id}?season=2024`);
    await expect(page.getByRole("listitem").first()).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
}

test("the admin page links to the other pages", async ({ page }) => {
  await page.goto("/admin?season=2024");
  await expect(page.getByRole("link", { name: "Admin view" })).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Season stats" }),
  ).toHaveAttribute("href", "/stats?season=2024");
  await expect(page.getByRole("link", { name: "Club records" })).toBeVisible();
  await page.getByRole("link", { name: "Trophies" }).click();
  await expect(
    page.getByRole("heading", { name: "CGC 2024 Trophies" }),
  ).toBeVisible();
});

test("the admin page fits a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/admin?season=2024");
  await expect(
    page.getByRole("heading", { name: /Open Ladder flights missing/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

// Double Century's 2024 version, whose turnpoint later changed.
const DOUBLE_CENTURY_2024 = "Fastest BIC–HUS (205.0 km), pre-300 km pilots";
const doubleCenturyTip = (page: Page) =>
  page.getByRole("tooltip").filter({ hasText: "Bicester Control Tower (BIC)" });

test("hovering a trophy's summary shows its description", async ({ page }) => {
  await page.goto("/?season=2024");
  const tip = doubleCenturyTip(page);
  await expect(tip).toBeHidden();
  await page.getByRole("button", { name: DOUBLE_CENTURY_2024 }).hover();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText("The task can be done either way round.");
  // The season's own version, not the current one.
  await expect(tip).not.toContainText("Bicester North West");
});

test("the admin page shows a trophy's description on its summary", async ({
  page,
}) => {
  await page.goto("/admin?season=2024");
  await page.getByRole("button", { name: DOUBLE_CENTURY_2024 }).hover();
  await expect(doubleCenturyTip(page)).toBeVisible();
});

test.describe("on a touch phone @touch", () => {
  test.use({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  });

  test("a tap on a trophy's summary shows its description in the viewport", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    const summary = page.getByRole("button", { name: DOUBLE_CENTURY_2024 });
    const tip = doubleCenturyTip(page);
    await summary.tap();
    await expect(tip).toBeVisible();
    await expect
      .poll(async () => {
        const box = await tip.boundingBox();
        return box !== null && box.x >= 0 && box.x + box.width <= 360 - 8;
      })
      .toBe(true);
    await summary.tap();
    await expect(tip).toBeHidden();
  });
});

test.describe("hover tooltips", () => {
  // Trophy summaries, top to bottom: each has its description in a tooltip.
  const summaries = (page: Page) =>
    page.locator("button[aria-describedby].text-left");
  // Tip's tooltips (fixed), not the icons' always-rendered, faded ones.
  const visibleTips = (page: Page) =>
    page.locator('[role="tooltip"].fixed').filter({ visible: true });
  const centre = async (page: Page, i: number) => {
    const box = await summaries(page).nth(i).boundingBox();
    if (!box) throw new Error(`summary ${i} has no box`);
    return { x: box.x + 10, y: box.y + box.height / 2 };
  };

  test("sweeping the pointer over summaries opens none of them", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    await expect(summaries(page).nth(3)).toBeVisible();
    const from = await centre(page, 0);
    const to = await centre(page, 3);
    await page.mouse.move(from.x, from.y);
    await page.mouse.move(to.x, to.y, { steps: 10 });
    // Checked at once: a tip opened in passing would still be lingering.
    expect(await visibleTips(page).count()).toBe(0);
  });

  test("resting on a summary opens its tooltip", async ({ page }) => {
    await page.goto("/?season=2024");
    await page.getByRole("button", { name: DOUBLE_CENTURY_2024 }).hover();
    await expect(doubleCenturyTip(page)).toBeVisible();
    await expect(visibleTips(page)).toHaveCount(1);
  });

  test("moving to the next summary shows only its tooltip", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    await summaries(page).nth(0).hover();
    await expect(visibleTips(page)).toHaveCount(1);
    const first = await visibleTips(page).textContent();
    await summaries(page).nth(1).hover();
    // At once, without the open delay, and the previous one closes.
    await expect(visibleTips(page)).toHaveCount(1, { timeout: 200 });
    await expect(visibleTips(page)).not.toHaveText(first ?? "");
  });
});

test.describe("a trophy's row on the home page", () => {
  const row = (page: Page, name: string) =>
    page.getByRole("table").locator("tbody tr", { hasText: name });
  const expand = (page: Page, name: string) =>
    page
      .getByRole("table")
      .getByRole("button", { name: `Contenders for ${name}` });

  test("folds out places 2 to 5 from anywhere on it, then a link to all results", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    const rows = page.getByRole("table").locator("tbody tr");
    // Counted once the table is there, not while the flights load.
    await expect(row(page, "Pot Pewter Pringle")).toBeVisible();
    const before = await rows.count();
    await row(page, "Pot Pewter Pringle").getByText("18682").click();
    await expect(expand(page, "Pot Pewter Pringle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    // Four runners-up, then the link.
    await expect(rows).toHaveCount(before + 5);
    const first = rows.nth(1);
    await expect(first).toContainText(/^\s*2\s*Peter Baker\s*18426 pts/);
    await expect(page).toHaveURL(/\/\?season=2024$/);
    await page.getByRole("link", { name: "All results" }).click();
    await expect(
      page.getByRole("heading", { name: "Pot Pewter Pringle" }),
    ).toBeVisible();
  });

  test("the trophy's name still opens its page", async ({ page }) => {
    await page.goto("/?season=2024");
    await row(page, "Pot Pewter Pringle")
      .getByRole("link", { name: "Pot Pewter Pringle" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Pot Pewter Pringle" }),
    ).toBeVisible();
  });

  test("a flight trophy's contenders are its pilots' best flights", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    await expand(page, "Mug Metal Machin Trophy").click();
    const rows = page.getByRole("table").locator("tbody tr");
    const at = await rows.evaluateAll((trs) =>
      trs.findIndex((tr) =>
        tr.textContent?.includes("Mug Metal Machin Trophy"),
      ),
    );
    // As on its page: James Alexander second, no pilot twice.
    await expect(rows.nth(at + 1)).toContainText(/^\s*2\s*James Alexander/);
    const names = await Promise.all(
      [1, 2, 3, 4].map((n) =>
        rows
          .nth(at + n)
          .locator("td")
          .nth(1)
          .innerText(),
      ),
    );
    expect(new Set(names).size).toBe(4);
  });

  test("still shows the summary's tooltip without opening the row", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    await page.getByRole("button", { name: DOUBLE_CENTURY_2024 }).click();
    await expect(doubleCenturyTip(page)).toBeVisible();
    await expect(page).toHaveURL(/\/\?season=2024$/);
  });

  test("stays open across Back", async ({ page }) => {
    await page.goto("/?season=2024");
    await expand(page, "Pot Pewter Pringle").click();
    await page.getByRole("link", { name: "All results" }).click();
    await expect(
      page.getByRole("heading", { name: "Pot Pewter Pringle" }),
    ).toBeVisible();
    await page.goBack();
    await expect(expand(page, "Pot Pewter Pringle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});

test.describe("a trophy's card on a phone @touch", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test("folds out its contenders from its winner, and links to all results", async ({
    page,
  }) => {
    await page.goto("/?season=2024");
    const card = page.locator("ul.sm\\:hidden > li", {
      hasText: "Pot Pewter Pringle",
    });
    await card.getByText("Alex Holswilder").tap();
    await expect(
      card.getByRole("button", { name: "Contenders for Pot Pewter Pringle" }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(card.getByRole("listitem")).toHaveCount(4);
    await expect(card.getByRole("listitem").first()).toContainText(
      "Peter Baker",
    );
    await card.getByRole("link", { name: "All results" }).tap();
    await expect(
      page.getByRole("heading", { name: "Pot Pewter Pringle" }),
    ).toBeVisible();
  });
});

test.describe("a flight trophy's standings", () => {
  const MMM = "/trophy/8?season=2024";
  const table = (page: Page) => page.getByRole("table");
  const rows = (page: Page) => table(page).locator("tbody tr");
  const open = async (page: Page) => {
    await page.goto(MMM);
    await expect(
      page.getByRole("heading", { name: "Mug Metal Machin Trophy" }),
    ).toBeVisible();
  };

  test("number each pilot's best flight, one row per pilot", async ({
    page,
  }) => {
    await open(page);
    await expect(table(page).getByRole("columnheader").first()).toHaveText(
      "Rank",
    );
    await expect(rows(page).first()).toContainText(/^\s*1\s*Alex Holswilder/);
    await expect(rows(page).nth(1)).toContainText(/^\s*2\s*James Alexander/);
    // No pilot twice, and no toggle to hide repeats.
    const pilots = await rows(page).locator("td:nth-child(2)").allInnerTexts();
    const names = pilots.map((p) => p.replace(/\+\d+$/, "").trim());
    expect(new Set(names).size).toBe(names.length);
    await expect(page.getByText("One flight per pilot?")).toHaveCount(0);
  });

  test("a pilot's other flights fold out, each with where it would finish", async ({
    page,
  }) => {
    await open(page);
    const alex = rows(page).first();
    const expand = alex.getByRole("button", {
      name: "Other flights by Alex Holswilder",
    });
    await expect(alex).toContainText("+9");
    await expect(rows(page)).toHaveCount(await rows(page).count());
    const before = await rows(page).count();

    // Anywhere on the row opens it.
    await alex.getByText("680.0 km").click();
    await expect(expand).toHaveAttribute("aria-expanded", "true");
    await expect(rows(page)).toHaveCount(before + 9);
    const first = rows(page).nth(1);
    await expect(first).toContainText(/^\s*\(\d+\)/);
    await expect(first).toContainText(
      /would be \d+(st|nd|rd|th) as the pilot's best/,
    );

    // A link in the row does its own thing, not fold it.
    await alex.getByRole("link", { name: "BGA Ladder" }).click({
      modifiers: ["ControlOrMeta"],
    });
    await expect(expand).toHaveAttribute("aria-expanded", "true");

    await expand.click();
    await expect(rows(page)).toHaveCount(before);
  });

  test("a pilot with one flight has nothing to fold out", async ({ page }) => {
    await open(page);
    const single = rows(page).filter({ hasNotText: /\+\d+/ }).first();
    await expect(
      single.getByRole("button", { name: /^Other flights by/ }),
    ).toHaveCount(0);
  });

  test("on a phone, the standings fold out as cards", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page);
    const cards = page.locator("ul.sm\\:hidden > li");
    const before = await cards.count();
    await expect(cards.first()).toContainText("Alex Holswilder");
    await cards.first().getByText("680.0 km").click();
    await expect(cards).toHaveCount(before + 9);
    await expect(cards.nth(1)).toContainText(/\(\d+\)/);
  });
});

test("a ladder trophy still numbers its results", async ({ page }) => {
  await page.goto("/?season=2024");
  await page.getByRole("link", { name: "Pot Pewter Pringle" }).click();
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows.first()).toContainText(/^\s*1\s*Alex Holswilder/);
  await expect(rows.nth(1)).toContainText(/^\s*2\s*Peter Baker/);
});

test("a flight trophy's rows stay one line, its columns still, on a laptop screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/trophy/8?season=2024");
  const table = page.getByRole("table");
  await expect(table.locator("tbody tr").first()).toBeVisible();
  const columns = () =>
    table
      .locator("thead th")
      .evaluateAll((ths) => ths.map((t) => t.getBoundingClientRect().left));
  const before = await columns();
  // Opened too: the folded-out rows carry longer tasks and wider places,
  // and opening them mustn't move the columns.
  await table
    .getByRole("button", { name: "Other flights by Markandy Beatty" })
    .click();
  expect(await columns()).toEqual(before);
  const heights = await table
    .locator("tbody tr")
    .evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));
  // A wrapped task or score makes a row about twice as tall.
  expect(Math.max(...heights)).toBeLessThan(1.5 * Math.min(...heights));
  const card = page.locator("div.overflow-x-auto:has(> table)");
  expect(
    await card.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test.describe("ladder rows", () => {
  const PPP = "/trophy/L1?season=2024";

  test("stay open across Back", async ({ page }) => {
    await page.goto(PPP);
    // The table's chevron; the phone's card has its own, hidden here.
    const expand = page
      .getByRole("table")
      .getByRole("button", { name: "Flights for Alex Holswilder" });
    await expand.click();
    await expect(expand).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("link", { name: "All Trophies" }).click();
    // Once the home page is drawn: the trophy page has gone, not just its URL.
    await expect(
      page.getByRole("heading", { name: "CGC 2024 Trophies" }),
    ).toBeVisible();
    await expect(expand).toHaveCount(0);
    await page.goBack();
    await expect(expand).toHaveAttribute("aria-expanded", "true");
  });

  test("open from anywhere on a phone's card, and its links don't close it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(PPP);
    const card = page.locator("ul.sm\\:hidden > li").first();
    const expand = card.getByRole("button", {
      name: "Flights for Alex Holswilder",
    });
    await card.getByText("18682 pts").click();
    await expect(expand).toHaveAttribute("aria-expanded", "true");
    await card
      .getByRole("link", { name: "BGA Ladder" })
      .first()
      .click({ modifiers: ["ControlOrMeta"] });
    await expect(expand).toHaveAttribute("aria-expanded", "true");
  });
});

test("the admin page opens a pilot's row on one ladder only", async ({
  page,
}) => {
  await page.goto("/admin?season=2024");
  // Each turns into "Hide results" once clicked.
  const show = page.getByRole("button", { name: /^Show all results/ });
  await expect(show.first()).toBeVisible();
  while ((await show.count()) > 0) await show.first().click();
  const alex = page.getByRole("button", {
    name: "Flights for Alex Holswilder",
  });
  expect(await alex.count()).toBeGreaterThan(1);
  await alex.first().click();
  await expect(alex.first()).toHaveAttribute("aria-expanded", "true");
  await expect(alex.nth(1)).toHaveAttribute("aria-expanded", "false");
});
