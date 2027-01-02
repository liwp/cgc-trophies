import type { Flight } from "../types";
import { rowKey } from "./rowKeys";
import type { ClubGliderStats, DayStats, Superlative, TopTask } from "./stats";

/** The query parameter naming the list the flight pop-up was opened from. */
export const FROM_PARAM = "from";

/**
 * Names for the stats page's lists of flights. The same key names a row's
 * expanded state (useExpanded) and the list a flight's pop-up steps through
 * (`?from=<key>`), so a shared link can rebuild that list and open its row.
 */
export const dayKey = (day: DayStats) => rowKey("day", day.date.getTime());
export const taskKey = (task: TopTask) => rowKey("task", task.route.join("-"));
export const gliderKey = (stats: ClubGliderStats) =>
  rowKey("glider", stats.glider.registration);
export const highlightKey = (card: Superlative) =>
  rowKey("highlight", card.key);

/**
 * Every list of flights on the stats page by its key, each in the order the
 * page shows it. Lists of one flight are left out: there's nothing to step
 * to.
 */
export const flightLists = ({
  days,
  topTasks,
  clubGliders,
  highlights,
}: {
  days: DayStats[];
  topTasks: TopTask[];
  clubGliders: ClubGliderStats[];
  highlights: Superlative[];
}): Map<string, Flight[]> => {
  const lists: [string, Flight[]][] = [
    ...days.map((d): [string, Flight[]] => [dayKey(d), d.flights]),
    ...topTasks.map((t): [string, Flight[]] => [taskKey(t), t.flights]),
    ...clubGliders.map((g): [string, Flight[]] => [gliderKey(g), g.flights]),
    ...highlights.flatMap((c): [string, Flight[]][] =>
      "dayFlights" in c ? [[highlightKey(c), c.dayFlights]] : [],
    ),
  ];
  return new Map(lists.filter(([, flights]) => flights.length > 1));
};

/** Where a flight sits in its list, and its neighbours; none if it isn't in it. */
export const stepsFrom = (
  list: Flight[] | undefined,
  id: string,
):
  | { index: number; total: number; previous?: Flight; next?: Flight }
  | undefined => {
  const index = list?.findIndex((f) => f.id === id) ?? -1;
  if (!list || index < 0) return undefined;
  return {
    index,
    total: list.length,
    previous: list[index - 1],
    next: list[index + 1],
  };
};
