import {
  dayKey,
  flightLists,
  gliderKey,
  highlightKey,
  stepsFrom,
  taskKey,
} from "../../src/lib/flightLists";
import type {
  ClubGliderStats,
  DayStats,
  Superlative,
  TopTask,
} from "../../src/lib/stats";
import type { Flight } from "../../src/types";

const f = (id: string) => ({ id }) as Flight;

const day = (time: number, ids: string[]) =>
  ({ date: new Date(time), flights: ids.map(f) }) as unknown as DayStats;
const task = (route: string[], ids: string[]) =>
  ({ route, flights: ids.map(f) }) as unknown as TopTask;
const glider = (registration: string, ids: string[]) =>
  ({
    glider: { registration },
    flights: ids.map(f),
  }) as unknown as ClubGliderStats;

describe("flight list keys", () => {
  it("names each kind of list", () => {
    expect(dayKey(day(1000, []))).toBe("day:1000");
    expect(taskKey(task(["GRL", "CAL", "GRL"], []))).toBe("task:GRL-CAL-GRL");
    expect(gliderKey(glider("G-CJXR", []))).toBe("glider:G-CJXR");
    expect(
      highlightKey({ key: "earliest", title: "", value: "", dayFlights: [] }),
    ).toBe("highlight:earliest");
  });
});

describe("flightLists", () => {
  const lists = flightLists({
    days: [day(1000, ["a", "b"]), day(2000, ["c"])],
    topTasks: [task(["GRL", "CAL"], ["d", "e", "f"])],
    clubGliders: [glider("G-CJXR", ["g", "h"])],
    highlights: [
      { key: "earliest", title: "", value: "", dayFlights: ["i", "j"].map(f) },
      { key: "longest", title: "", value: "", pilot: "P", flight: f("k") },
    ] as Superlative[],
  });
  const ids = (key: string) => lists.get(key)?.map((x) => x.id);

  it("keeps each list in the page's order", () => {
    expect(ids("day:1000")).toEqual(["a", "b"]);
    expect(ids("task:GRL-CAL")).toEqual(["d", "e", "f"]);
    expect(ids("glider:G-CJXR")).toEqual(["g", "h"]);
    expect(ids("highlight:earliest")).toEqual(["i", "j"]);
  });

  it("leaves out lists of one flight and single-flight cards", () => {
    expect(lists.has("day:2000")).toBe(false);
    expect(lists.has("highlight:longest")).toBe(false);
    expect(lists.size).toBe(4);
  });
});

describe("stepsFrom", () => {
  const list = ["a", "b", "c"].map(f);

  it("gives a flight's place and neighbours", () => {
    expect(stepsFrom(list, "b")).toEqual({
      index: 1,
      total: 3,
      previous: list[0],
      next: list[2],
    });
  });

  it("stops at the ends", () => {
    expect(stepsFrom(list, "a")?.previous).toBeUndefined();
    expect(stepsFrom(list, "c")?.next).toBeUndefined();
  });

  it("is nothing without a list, or for a flight not in it", () => {
    expect(stepsFrom(undefined, "a")).toBeUndefined();
    expect(stepsFrom(list, "z")).toBeUndefined();
  });
});
