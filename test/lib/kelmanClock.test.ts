import { evaluateTrophy } from "../../src/lib/results";
import { resolveTrophy } from "../../src/lib/trophyHistory";
import type { Flight, Trophy } from "../../src/types";
import CONFIG from "../../trophies.config";

const kelmanClock = CONFIG.trophies.find((t) => t.id === "7") as Trophy;

const flightOn = (date: string, task: Partial<Flight["task"]> = {}) =>
  ({
    id: date,
    date: new Date(date),
    pilot: `Pilot ${date}`,
    glider: {},
    task: {
      launchSite: "Gransden Lodge",
      isCompleted: true,
      turnpoints: ["NPT"],
      handicappedDistanceKm: 200,
      ...task,
    },
  }) as unknown as Flight;

describe("Kelman Clock period", () => {
  it.each([
    // [season, last day counted, next day, how the description puts it]
    [2024, "2025-03-31", "2025-04-01", "until 31 March."],
    [2025, "2026-03-29", "2026-03-30", "until 29 March."],
    [2026, "2027-03-27", "2027-03-28", "the day before the clocks go forward"],
    // 31 March is a Saturday, but the clocks go forward on the 25th.
    [2028, "2029-03-24", "2029-03-25", "the day before the clocks go forward"],
  ])("ends the %i season on %s", (season, lastDay, nextDay, wording) => {
    const firstDay = `${season}-10-01`;
    const flights = [`${season}-09-30`, firstDay, lastDay, nextDay].map(
      (date) => flightOn(date),
    );

    const { results } = evaluateTrophy(kelmanClock, season, {
      flights,
      allFlights: flights,
    });

    expect(results.map((r) => ("id" in r ? String(r.id) : "")).sort()).toEqual([
      firstDay,
      lastDay,
    ]);
    const { description } = resolveTrophy(kelmanClock, season);
    expect(description).toContain("from 1 October");
    expect(description).toContain(wording);
  });
});

describe("Kelman Clock land-outs", () => {
  const results = (season: number) => {
    const flights = [
      flightOn(`${season}-10-01`),
      flightOn(`${season}-10-02`, {
        isCompleted: false,
        handicappedDistanceKm: 250,
      }),
      flightOn(`${season}-10-03`, {
        finish: "HUS",
        handicappedDistanceKm: 300,
      }),
      // A height claim: no distance, and "not completed" on the ladder.
      flightOn(`${season}-10-04`, {
        isCompleted: false,
        handicappedDistanceKm: 0,
      }),
    ];
    return evaluateTrophy(kelmanClock, season, {
      flights,
      allFlights: flights,
    }).results.map((r) => ("id" in r ? String(r.id) : ""));
  };

  it("count from 2026, along with goal flights, but not height claims", () => {
    expect(results(2026)).toEqual(["2026-10-03", "2026-10-02", "2026-10-01"]);
  });

  it.each([2024, 2025])("don't count in %i", (season) => {
    expect(results(season)).toEqual([`${season}-10-03`, `${season}-10-01`]);
  });
});
