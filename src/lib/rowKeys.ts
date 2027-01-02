/**
 * The kinds of expandable row in the app. A row's key is its kind and its
 * id (see rowKey), so no two tables' rows can share one: the key is what
 * keeps a row open across Back (useExpanded), and for the stats tables it
 * also names the list the flight pop-up steps through (flightLists).
 */
export type RowKind =
  | "day"
  | "task"
  | "glider"
  | "pilot"
  | "highlight"
  | "result"
  | "ladder"
  | "admin"
  | "contenders";

/** A row's key: its kind and an id unique within that kind on the page. */
export const rowKey = (kind: RowKind, id: string | number) => `${kind}:${id}`;
