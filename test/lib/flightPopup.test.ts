import { createMemoryRouter } from "react-router";
import { FROM_PARAM } from "../../src/lib/flightLists";
import {
  FLIGHT_PARAM,
  flightUrl,
  popupFromSearch,
} from "../../src/lib/flightPopup";
import {
  expandedKeys,
  type Intent,
  navigateWith,
  withExpanded,
} from "../../src/lib/pageHistory";
import { makeFlight } from "../helpers/flight";

const a = makeFlight({ id: "A" });
const b = makeFlight({ id: "B" });
const byId = new Map([a, b].map((f) => [f.id, f]));
const lists = new Map([["day:1", [a, b]]]);

describe("flightUrl", () => {
  test("sets the flight and its list, keeping the rest of the query", () => {
    expect(flightUrl("/stats", "season=2025", "A", "day:1")).toBe(
      `/stats?season=2025&${FLIGHT_PARAM}=A&${FROM_PARAM}=day%3A1`,
    );
  });

  test("removing the flight removes its list too", () => {
    expect(
      flightUrl(
        "/stats",
        `season=2025&${FLIGHT_PARAM}=A&${FROM_PARAM}=x`,
        null,
      ),
    ).toBe("/stats?season=2025");
  });

  test("an empty query leaves no question mark", () => {
    expect(flightUrl("/stats", `${FLIGHT_PARAM}=A`, null)).toBe("/stats");
  });
});

describe("popupFromSearch", () => {
  test("an unknown id shows nothing", () => {
    expect(popupFromSearch(`${FLIGHT_PARAM}=Z`, byId, lists).shown).toBe(
      undefined,
    );
  });

  test("no flight in the query shows nothing", () => {
    expect(popupFromSearch("season=2025", byId, lists).shown).toBe(undefined);
  });

  test("finds the flight and the list it steps through", () => {
    const popup = popupFromSearch(
      `${FLIGHT_PARAM}=B&${FROM_PARAM}=day:1`,
      byId,
      lists,
    );
    expect(popup.shown).toBe(b);
    expect(popup.from).toBe("day:1");
    expect(popup.list).toEqual([a, b]);
  });
});

// The pop-up's open/close rules, driven through the page history rules on a
// memory router, as useFlightPopup drives them through the app's router.
describe("the pop-up on a memory router", () => {
  const setup = (initial: string) => {
    const router = createMemoryRouter([{ path: "*", element: null }], {
      initialEntries: [initial],
    });
    const at = () => router.state.location;
    const shown = () => popupFromSearch(at().search, byId, lists).shown;
    const go = async (intent: Intent, id: string | null, from?: string) => {
      navigateWith(
        (t, o) => router.navigate(t as never, o),
        at().state,
        intent,
        flightUrl(at().pathname, at().search, id, from),
      );
      await new Promise((r) => setTimeout(r, 0));
    };
    const back = async () => {
      await router.navigate(-1);
      await new Promise((r) => setTimeout(r, 0));
    };
    return { router, at, shown, go, back };
  };

  test("opening pushes an entry, and Back closes it", async () => {
    const { router, at, shown, go, back } = setup("/stats?season=2025");
    await router.navigate(at(), {
      replace: true,
      state: withExpanded(null, "day:1", true),
    });
    await go("open-flight", "A", "day:1");
    expect(router.state.historyAction).toBe("PUSH");
    expect(shown()).toBe(a);
    await back();
    expect(shown()).toBe(undefined);
    expect(expandedKeys(at().state)).toEqual(["day:1"]);
  });

  test("stepping replaces the entry, so closing still takes one step back", async () => {
    const { router, at, shown, go } = setup("/stats?season=2025");
    await go("open-flight", "A", "day:1");
    await go("keep-rows", "B", "day:1");
    expect(router.state.historyAction).toBe("REPLACE");
    expect(shown()).toBe(b);
    await go("close-flight", null);
    expect(router.state.historyAction).toBe("POP");
    expect(at().search).toBe("?season=2025");
  });

  test("a deep link opens the pop-up, and closing it replaces the entry", async () => {
    const { router, at, shown, go } = setup(
      `/stats?season=2025&${FLIGHT_PARAM}=A`,
    );
    expect(shown()).toBe(a);
    await go("close-flight", null);
    expect(router.state.historyAction).toBe("REPLACE");
    expect(at().search).toBe("?season=2025");
    expect(shown()).toBe(undefined);
  });

  test("a deep link to an unknown flight shows nothing", () => {
    const { shown } = setup(`/stats?${FLIGHT_PARAM}=nope`);
    expect(shown()).toBe(undefined);
  });
});
