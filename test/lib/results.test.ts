import {
  CONTENDERS,
  contenders,
  evaluateTrophy,
  formatScore,
  placings,
  selectSeasonFlights,
  type TrophyResults,
  winnerFlights,
  winnerName,
  winnerScore,
} from "../../src/lib/results";
import type {
  FlightTrophy,
  LadderResult,
  LadderTrophy,
  ScoredFlight,
} from "../../src/types";
import { makeFlight } from "../helpers/flight";

const flightTrophy: FlightTrophy = {
  id: "F",
  name: "Speed",
  summary: "Test",
  description: "Fastest flight",
  expr: [
    ["filter", "task.isCompleted"],
    ["score", "task.handicappedSpeedKph", "kph"],
    ["sort", "score.value", "desc"],
  ],
};

const ladderTrophy: LadderTrophy = {
  id: "L",
  type: "ladder",
  name: "Ladder",
  summary: "Test",
  description: "Open ladder",
  ladderKey: "open",
  groupBy: "pilot",
  topN: 6,
};

const scored = (
  pilot: string,
  value: number,
  unit = "kph",
  id = pilot,
): ScoredFlight => ({ ...makeFlight({ id, pilot }), score: { value, unit } });

const ladderResult = (overrides: Partial<LadderResult>): LadderResult => ({
  key: "Smith, Jane",
  totalScore: 1234.4,
  totalDistance: 600,
  pilots: ["Smith, Jane"],
  flights: [],
  ...overrides,
});

// Narrow evaluateTrophy's result, failing the test if it's the wrong kind.
function flightResultsOf(evaluated: TrophyResults): ScoredFlight[] {
  if (evaluated.type !== "flight") {
    throw new Error(`expected flight results, got ${evaluated.type}`);
  }
  return evaluated.results;
}

function ladderResultsOf(evaluated: TrophyResults): LadderResult[] {
  if (evaluated.type !== "ladder") {
    throw new Error(`expected ladder results, got ${evaluated.type}`);
  }
  return evaluated.results;
}

describe("evaluateTrophy", () => {
  it("scores flight trophies from the launch-site flights", () => {
    const flights = [
      makeFlight({ id: "1", pilot: "Slow, Sam" }),
      makeFlight({
        id: "2",
        pilot: "Fast, Fay",
        task: { handicappedSpeedKph: 95 },
      }),
    ];
    const elsewhere = makeFlight({ id: "3", pilot: "Away, Al" });

    const evaluated = evaluateTrophy(flightTrophy, 2024, {
      flights,
      allFlights: [...flights, elsewhere],
    });

    expect(flightResultsOf(evaluated).map((r) => r.id)).toEqual(["2", "1"]);
  });

  it("scores ladder trophies from all of the club's flights", () => {
    const local = makeFlight({ id: "1", pilot: "Home, Hal" });
    const elsewhere = makeFlight({ id: "2", pilot: "Away, Al" });

    const evaluated = evaluateTrophy(ladderTrophy, 2024, {
      flights: [local],
      allFlights: [local, elsewhere],
    });

    expect(
      ladderResultsOf(evaluated)
        .map((r) => r.key)
        .sort(),
    ).toEqual(["Away, Al", "Home, Hal"]);
  });

  it("separates a flight trophy's excluded flights from its results", () => {
    const flights = [
      makeFlight({ id: "1", pilot: "Kept, Kim" }),
      makeFlight({ id: "2", pilot: "Excluded, Ed" }),
    ];

    const evaluated = evaluateTrophy(
      { ...flightTrophy, exclude: { 2: "bad trace" } },
      2024,
      { flights, allFlights: flights },
    );

    expect(flightResultsOf(evaluated).map((r) => r.id)).toEqual(["1"]);
    expect(evaluated.excluded.map((f) => [f.id, f.exclude])).toEqual([
      ["2", "bad trace"],
    ]);
  });

  it("lists the club-wide excluded flights that a ladder would count", () => {
    // 131406 is in trophies.config.ts excludedFlights.
    const date = new Date("2026-07-08");
    const kept = makeFlight({ id: "1", date, pilot: "Clark, Aidan" });
    const excluded = makeFlight({ id: "131406", date, pilot: "Clark, Aidan" });

    const evaluated = evaluateTrophy(ladderTrophy, 2026, {
      flights: [],
      allFlights: [kept, excluded],
    });

    expect(
      ladderResultsOf(evaluated).flatMap((r) => r.flights.map((f) => f.id)),
    ).toEqual(["1"]);
    expect(evaluated.excluded.map((f) => [f.id, f.score])).toEqual([
      ["131406", { value: 100, unit: "pts" }],
    ]);
  });

  it("applies the trophy version in force for the season", () => {
    const trophy: FlightTrophy = {
      ...flightTrophy,
      summary: "Test",
      description: "Current task",
      expr: [["filter", "task.turnpoints", "<=>", ["BNW", "HUS"]]],
      history: [
        {
          untilSeason: 2023,
          summary: "Test",
          description: "Old task",
          expr: [["filter", "task.turnpoints", "<=>", ["BIC", "HUS"]]],
        },
      ],
    };
    const flights = [
      makeFlight({
        id: "old",
        date: new Date("2023-06-15"),
        task: { turnpoints: ["BIC", "HUS"] },
      }),
      makeFlight({
        id: "new",
        date: new Date("2024-06-15"),
        task: { turnpoints: ["BNW", "HUS"] },
      }),
    ];

    const in2023 = evaluateTrophy(trophy, 2023, {
      flights,
      allFlights: flights,
    });
    const in2024 = evaluateTrophy(trophy, 2024, {
      flights,
      allFlights: flights,
    });

    expect(in2023.trophy.description).toBe("Old task");
    expect(flightResultsOf(in2023).map((r) => r.id)).toEqual(["old"]);
    expect(in2024.trophy.description).toBe("Current task");
    expect(flightResultsOf(in2024).map((r) => r.id)).toEqual(["new"]);
  });
});

describe("formatScore", () => {
  it.each([
    [{ value: 512.34, unit: "km" }, "512.3 km"],
    [{ value: 87.65, unit: "kph" }, "87.7 kph"],
    [{ value: 1234.4, unit: "pts" }, "1234 pts"],
  ])("formats %o as %s", (score, expected) => {
    expect(formatScore(score)).toBe(expected);
  });
});

describe("winner helpers", () => {
  const flightResults = (results: ScoredFlight[]): TrophyResults => ({
    type: "flight",
    trophy: flightTrophy,
    results,
    excluded: [],
  });
  const ladderResults = (
    results: LadderResult[],
    groupBy: LadderTrophy["groupBy"] = "pilot",
  ): TrophyResults => ({
    type: "ladder",
    trophy: { ...ladderTrophy, groupBy },
    results,
    excluded: [],
  });

  it("describes a flight trophy winner", () => {
    const winner = scored("Smith, Jane", 87.65);
    const evaluated = flightResults([winner, scored("Doe, John", 80)]);

    expect(winnerName(evaluated)).toBe("Jane Smith");
    expect(winnerScore(evaluated)).toBe("87.7 kph");
    expect(winnerFlights(evaluated)).toEqual([winner]);
  });

  it("describes a pilot ladder winner", () => {
    const flights = [makeFlight({ id: "1" }), makeFlight({ id: "2" })];
    const evaluated = ladderResults([ladderResult({ flights })]);

    expect(winnerName(evaluated)).toBe("Jane Smith");
    expect(winnerScore(evaluated)).toBe("1234 pts");
    expect(winnerFlights(evaluated)).toEqual(flights);
  });

  it("names a syndicate winner by registration with every pilot's full name", () => {
    const evaluated = ladderResults(
      [
        ladderResult({
          key: "G-CKYO",
          pilots: ["Smith, Jane", "Doe, John"],
        }),
      ],
      "registration",
    );

    expect(winnerName(evaluated)).toBe("G-CKYO (Jane Smith, John Doe)");
  });

  it("returns nothing when no flights qualified", () => {
    for (const evaluated of [flightResults([]), ladderResults([])]) {
      expect(winnerName(evaluated)).toBeUndefined();
      expect(winnerScore(evaluated)).toBeUndefined();
      expect(winnerFlights(evaluated)).toEqual([]);
    }
  });
});

describe("selectSeasonFlights", () => {
  const club = {
    name: "Cambridge Gliding Centre",
    launchSite: "Gransden Lodge",
  };

  it("keeps the club's flights, and its home-site launches separately", () => {
    const home = makeFlight({ id: "home" });
    const away = makeFlight({
      id: "away",
      task: { launchSite: "Aston Down" },
    });
    const otherClub = makeFlight({ id: "other", clubName: "Other GC" });

    const { flights, allFlights } = selectSeasonFlights(
      [home, away, otherClub],
      club,
    );

    expect(allFlights.map((f) => f.id)).toEqual(["home", "away"]);
    expect(flights.map((f) => f.id)).toEqual(["home"]);
  });
});

describe("placings and contenders", () => {
  const flight = (results: ScoredFlight[]): TrophyResults => ({
    type: "flight",
    trophy: flightTrophy,
    results,
    excluded: [],
  });
  const ladder = (results: LadderResult[]): TrophyResults => ({
    type: "ladder",
    trophy: ladderTrophy,
    results,
    excluded: [],
  });

  it("ranks a flight trophy by each pilot's best flight, ties shared", () => {
    const evaluated = flight([
      scored("A, Al", 90, "kph", "a1"),
      scored("A, Al", 88, "kph", "a2"),
      scored("B, Bo", 80, "kph", "b1"),
      scored("C, Cy", 80, "kph", "c1"),
      scored("D, Di", 70, "kph", "d1"),
    ]);
    expect(placings(evaluated)).toEqual([
      { key: "a1", position: 1, name: "Al A", score: "90.0 kph" },
      { key: "b1", position: 2, name: "Bo B", score: "80.0 kph" },
      { key: "c1", position: 2, name: "Cy C", score: "80.0 kph" },
      { key: "d1", position: 4, name: "Di D", score: "70.0 kph" },
    ]);
  });

  it("ranks a ladder by totals, ties shared", () => {
    const evaluated = ladder([
      ladderResult({ key: "A, Al", totalScore: 900 }),
      ladderResult({ key: "B, Bo", totalScore: 900 }),
      ladderResult({ key: "C, Cy", totalScore: 700 }),
    ]);
    expect(
      placings(evaluated).map((p) => [p.name, p.position, p.score]),
    ).toEqual([
      ["Al A", 1, "900 pts"],
      ["Bo B", 1, "900 pts"],
      ["Cy C", 3, "700 pts"],
    ]);
  });

  it("lists the runners-up after the winner: places 2 to 5", () => {
    const evaluated = flight(
      ["A", "B", "C", "D", "E", "F"].map((p, i) =>
        scored(`${p}, X`, 100 - i, "kph", p),
      ),
    );
    expect(contenders(evaluated).map((c) => c.key)).toEqual([
      "B",
      "C",
      "D",
      "E",
    ]);
    expect(CONTENDERS).toBe(4);
  });

  it("has no runners-up for a lone result or none", () => {
    expect(contenders(flight([scored("A, X", 90)]))).toEqual([]);
    expect(contenders(flight([]))).toEqual([]);
  });
});
