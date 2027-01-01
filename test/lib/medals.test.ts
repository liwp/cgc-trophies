import { podiumPlaces } from "../../src/lib/medals";
import type { TrophyResults } from "../../src/lib/results";
import type {
  Flight,
  FlightTrophy,
  LadderResult,
  LadderTrophy,
} from "../../src/types";
import { makeFlight } from "../helpers/flight";

const flightTrophy = (id: string): FlightTrophy => ({
  id,
  name: `${id} name`,
  summary: "Test",
  description: "Test",
  expr: [["score", "task.handicappedSpeedKph", "kph"]],
});

const ladderTrophy = (id: string): LadderTrophy => ({
  id,
  type: "ladder",
  name: `${id} name`,
  summary: "Test",
  description: "Test",
  ladderKey: "open",
  groupBy: "pilot",
  topN: 6,
});

// Ranked best first: each result scores less than the one before.
const scored = (flight: Flight, i: number) => ({
  ...flight,
  score: { value: 100 - i, unit: "kph" },
});

const flightResults = (
  id: string,
  results: Flight[],
  excluded: Flight[] = [],
): TrophyResults => ({
  type: "flight",
  trophy: flightTrophy(id),
  results: results.map(scored),
  excluded: excluded.map((f, i) => ({ ...scored(f, i), exclude: "Test" })),
});

const ladderResult = (
  key: string,
  flights: Flight[],
  totalScore = 100 - Number(key.replace(/\D/g, "")),
): LadderResult => ({
  key,
  totalScore,
  totalDistance: 1,
  pilots: [key],
  flights,
});

const ladderResults = (id: string, results: LadderResult[]): TrophyResults => ({
  type: "ladder",
  trophy: ladderTrophy(id),
  results,
  excluded: [],
});

// Each flight its own pilot unless given one.
const f = (id: string, pilot = id) => makeFlight({ id, pilot });

describe("podiumPlaces", () => {
  test("flight trophy: the first three results get places 1, 2, 3; the fourth gets nothing", () => {
    const places = podiumPlaces([
      flightResults("F", [f("a"), f("b"), f("c"), f("d")]),
    ]);
    expect(places.get("a")).toEqual([
      { place: 1, trophyId: "F", trophyName: "F name", trophySummary: "Test" },
    ]);
    expect(places.get("b")?.[0].place).toBe(2);
    expect(places.get("c")?.[0].place).toBe(3);
    expect(places.has("d")).toBe(false);
  });

  test("ladder trophy: every flight of each top-three result gets that result's place; flights of the fourth result get nothing", () => {
    const places = podiumPlaces([
      ladderResults("L", [
        ladderResult("p1", [f("a1"), f("a2")]),
        ladderResult("p2", [f("b1")]),
        ladderResult("p3", [f("c1"), f("c2")]),
        ladderResult("p4", [f("d1")]),
      ]),
    ]);
    expect(places.get("a1")?.[0].place).toBe(1);
    expect(places.get("a2")?.[0].place).toBe(1);
    expect(places.get("b1")?.[0].place).toBe(2);
    expect(places.get("c2")?.[0].place).toBe(3);
    expect(places.has("d1")).toBe(false);
  });

  test("flight trophy: a pilot's other flights get no place; the next pilot takes it", () => {
    const places = podiumPlaces([
      flightResults("F", [
        f("a1", "A"),
        f("a2", "A"),
        f("b", "B"),
        f("c", "C"),
      ]),
    ]);
    expect(places.get("a1")?.[0].place).toBe(1);
    expect(places.has("a2")).toBe(false);
    expect(places.get("b")?.[0].place).toBe(2);
    expect(places.get("c")?.[0].place).toBe(3);
  });

  test("ties share a place, and the place after is skipped", () => {
    const tie = (id: string, value: number) => ({
      ...makeFlight({ id, pilot: id }),
      score: { value, unit: "kph" },
    });
    const places = podiumPlaces([
      {
        type: "flight",
        trophy: flightTrophy("F"),
        results: [tie("a", 9), tie("b", 7), tie("c", 7), tie("d", 5)],
        excluded: [],
      },
      ladderResults("L", [
        ladderResult("p1", [f("l1")], 50),
        ladderResult("p2", [f("l2")], 50),
        ladderResult("p3", [f("l3")], 40),
      ]),
    ]);
    expect(places.get("b")?.[0].place).toBe(2);
    expect(places.get("c")?.[0].place).toBe(2);
    // 1, 2, 2, 4: no bronze.
    expect(places.has("d")).toBe(false);
    expect(places.get("l1")?.[0].place).toBe(1);
    expect(places.get("l2")?.[0].place).toBe(1);
    expect(places.get("l3")?.[0].place).toBe(3);
  });

  test("excluded flights get no place", () => {
    const places = podiumPlaces([flightResults("F", [f("a")], [f("x")])]);
    expect(places.has("x")).toBe(false);
  });

  test("a flight on two podiums lists both, best first", () => {
    const places = podiumPlaces([
      flightResults("F", [f("o1"), f("o2"), f("a")]),
      ladderResults("L", [ladderResult("p1", [f("a")])]),
    ]);
    expect(places.get("a")).toEqual([
      { place: 1, trophyId: "L", trophyName: "L name", trophySummary: "Test" },
      { place: 3, trophyId: "F", trophyName: "F name", trophySummary: "Test" },
    ]);
  });
});
