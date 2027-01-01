import { useNavigate } from "react-router-dom";
import { FROM_PARAM } from "./flightLists";

/**
 * Owns what a page keeps in its history entries' state: which rows are
 * expanded, and whether the flight pop-up's entry was pushed (so closing it
 * can go back) or arrived by a link (so closing it replaces). Callers say what
 * they are doing (an `Intent`); the rules for the state live here, so a
 * navigation can't drop the expanded rows by forgetting to carry them.
 */

/** Where the expanded rows sit in a history entry's state. */
const ROWS = "expanded";
/** Set on the entry the flight pop-up pushed when it opened. */
const PUSHED = "pushedFlight";

type EntryState = Record<string, unknown>;

const asState = (state: unknown): EntryState =>
  state && typeof state === "object" ? (state as EntryState) : {};

/** The row keys expanded in a history entry's state. */
export const expandedKeys = (state: unknown): string[] => {
  const keys = asState(state)[ROWS];
  return Array.isArray(keys)
    ? keys.filter((k): k is string => typeof k === "string")
    : [];
};

/**
 * A history entry's state with a row expanded or collapsed, keeping whatever
 * else is in it (such as how the flight pop-up was opened).
 */
export const withExpanded = (
  state: unknown,
  key: string,
  expanded: boolean,
): EntryState => {
  const keys = expandedKeys(state).filter((k) => k !== key);
  return { ...asState(state), [ROWS]: expanded ? [...keys, key] : keys };
};

/** What a navigation is for, which decides the state its entry gets. */
export type Intent =
  /** The same rows under a new URL: the site toggle, a pop-up step, filling in the season. */
  | "keep-rows"
  /** Different rows: a season change starts collapsed. */
  | "reset-rows"
  /** Open the flight pop-up as a new entry, keeping the rows. */
  | "open-flight"
  /** Close the flight pop-up: back if it pushed its entry, else replace it. */
  | "close-flight";

export type Plan =
  { kind: "back" } | { kind: "go"; replace: boolean; state: EntryState | null };

/** How to carry out an intent from an entry with the given state. */
export function plan(intent: Intent, current: unknown): Plan {
  const { [PUSHED]: pushed, ...rest } = asState(current);
  switch (intent) {
    case "keep-rows":
      return { kind: "go", replace: true, state: asState(current) };
    case "reset-rows":
      return { kind: "go", replace: true, state: null };
    case "open-flight":
      return { kind: "go", replace: false, state: { ...rest, [PUSHED]: true } };
    case "close-flight":
      return pushed
        ? { kind: "back" }
        : { kind: "go", replace: true, state: rest };
  }
}

type Navigate = (
  to: string | number,
  options?: { replace?: boolean; state?: unknown },
) => unknown;

/** Carry out an intent with a router's navigate, from the current state. */
export function navigateWith(
  navigate: Navigate,
  current: unknown,
  intent: Intent,
  to: string,
): void {
  const p = plan(intent, current);
  if (p.kind === "back") navigate(-1);
  else navigate(to, { replace: p.replace, state: p.state });
}

/**
 * The current history entry's own state, as React Router keeps it. Read live:
 * row toggles write it behind React Router's back (see `setRowExpanded`).
 */
export const entryState = (): unknown => window.history.state?.usr;

/** Whether the current entry has a row expanded (or a shared pop-up link opened it). */
export const isRowExpanded = (key: string): boolean =>
  expandedKeys(entryState()).includes(key) ||
  new URLSearchParams(window.location.search).get(FROM_PARAM) === key;

/**
 * Record a row toggle in the current entry. Written directly, as routing
 * through React Router would re-render the page and lag a click behind.
 */
export const setRowExpanded = (key: string, expanded: boolean): void => {
  const { state } = window.history;
  window.history.replaceState(
    { ...state, usr: withExpanded(state?.usr, key, expanded) },
    "",
  );
};

/** This page's URL with its query changed by `update`, from the live location. */
export const withParams = (update: (params: URLSearchParams) => void) => {
  const params = new URLSearchParams(window.location.search);
  update(params);
  const search = params.toString();
  return `${window.location.pathname}${search && `?${search}`}`;
};

/** Navigate for an intent; `to` is ignored when closing goes back. */
export function usePageHistory(): (intent: Intent, to: string) => void {
  const navigate = useNavigate();
  return (intent, to) =>
    navigateWith(navigate as unknown as Navigate, entryState(), intent, to);
}
