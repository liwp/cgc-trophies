import { createMemoryRouter } from "react-router";
import {
  expandedKeys,
  type Intent,
  navigateWith,
  plan,
  withExpanded,
} from "../../src/lib/pageHistory";

describe("expandedKeys", () => {
  it("reads the expanded rows from an entry's state", () => {
    expect(expandedKeys({ expanded: ["day:1", "task:A-B"] })).toEqual([
      "day:1",
      "task:A-B",
    ]);
  });

  it("is empty for an entry with no state, or none of its own", () => {
    expect(expandedKeys(null)).toEqual([]);
    expect(expandedKeys(undefined)).toEqual([]);
    expect(expandedKeys({ pushedFlight: true })).toEqual([]);
  });

  it("ignores anything that isn't a list of keys", () => {
    expect(expandedKeys({ expanded: "day:1" })).toEqual([]);
    expect(expandedKeys({ expanded: ["day:1", 2, null] })).toEqual(["day:1"]);
  });
});

describe("withExpanded", () => {
  it("adds a row once", () => {
    const once = withExpanded(null, "day:1", true);
    expect(once).toEqual({ expanded: ["day:1"] });
    expect(withExpanded(once, "day:1", true)).toEqual({ expanded: ["day:1"] });
  });

  it("removes a row, keeping the others", () => {
    expect(
      withExpanded({ expanded: ["day:1", "day:2"] }, "day:1", false),
    ).toEqual({ expanded: ["day:2"] });
  });

  it("keeps the rest of the entry's state", () => {
    expect(withExpanded({ pushedFlight: true }, "day:1", true)).toEqual({
      pushedFlight: true,
      expanded: ["day:1"],
    });
  });
});

describe("plan", () => {
  const rows = { expanded: ["day:1"] };

  test("keep-rows replaces the entry, keeping its state", () => {
    expect(plan("keep-rows", { ...rows, pushedFlight: true })).toEqual({
      kind: "go",
      replace: true,
      state: { ...rows, pushedFlight: true },
    });
  });

  test("reset-rows replaces the entry with no state", () => {
    expect(plan("reset-rows", rows)).toEqual({
      kind: "go",
      replace: true,
      state: null,
    });
  });

  test("open-flight pushes an entry with the rows, marked as pushed", () => {
    expect(plan("open-flight", rows)).toEqual({
      kind: "go",
      replace: false,
      state: { ...rows, pushedFlight: true },
    });
  });

  test("close-flight goes back from a pushed pop-up", () => {
    expect(plan("close-flight", { ...rows, pushedFlight: true })).toEqual({
      kind: "back",
    });
  });

  test("close-flight on a linked pop-up replaces it, keeping the rows", () => {
    expect(plan("close-flight", rows)).toEqual({
      kind: "go",
      replace: true,
      state: rows,
    });
  });
});

describe("navigateWith on a memory router", () => {
  const setup = (initial: string) => {
    const router = createMemoryRouter([{ path: "*", element: null }], {
      initialEntries: [initial],
    });
    const go = async (intent: Intent, to: string) => {
      navigateWith(
        (t, o) => router.navigate(t as never, o),
        router.state.location.state,
        intent,
        to,
      );
      // Let the router settle (back is asynchronous).
      await new Promise((r) => setTimeout(r, 0));
    };
    // Stands in for a row toggle, which writes the entry directly.
    const expand = (key: string) =>
      router.navigate(router.state.location, {
        replace: true,
        state: withExpanded(router.state.location.state, key, true),
      });
    const at = () => router.state.location;
    return { router, go, expand, at };
  };

  test("the site toggle keeps the rows", async () => {
    const { go, expand, at } = setup("/stats?season=2025");
    await expand("day:1");
    await go("keep-rows", "/stats?season=2025&site=all");
    expect(at().search).toBe("?season=2025&site=all");
    expect(expandedKeys(at().state)).toEqual(["day:1"]);
  });

  test("a season change resets the rows", async () => {
    const { go, expand, at } = setup("/stats?season=2025");
    await expand("day:1");
    await go("reset-rows", "/stats?season=2024");
    expect(expandedKeys(at().state)).toEqual([]);
  });

  test("closing a pushed pop-up goes back to the rows' entry", async () => {
    const { router, go, expand, at } = setup("/stats?season=2025");
    await expand("day:1");
    await go("open-flight", "/stats?season=2025&flight=F1");
    expect(expandedKeys(at().state)).toEqual(["day:1"]);
    await go("keep-rows", "/stats?season=2025&flight=F2");
    await go("close-flight", "/stats?season=2025");
    expect(router.state.historyAction).toBe("POP");
    expect(at().search).toBe("?season=2025");
    expect(expandedKeys(at().state)).toEqual(["day:1"]);
  });

  test("closing a linked pop-up replaces its entry", async () => {
    const { router, go, expand, at } = setup("/stats?season=2025&flight=F1");
    await expand("day:1");
    await go("close-flight", "/stats?season=2025");
    expect(router.state.historyAction).toBe("REPLACE");
    expect(at().search).toBe("?season=2025");
    expect(expandedKeys(at().state)).toEqual(["day:1"]);
  });
});
