import { useMemo, useRef } from "react";
import { useLocation, useSearchParams } from "react-router";
import type { Flight } from "../types";
import { FROM_PARAM, stepsFrom } from "./flightLists";
import { usePageHistory } from "./pageHistory";

/** The query parameter naming the flight whose pop-up is open. */
export const FLIGHT_PARAM = "flight";

/** This page's URL with the pop-up's flight and list set, or removed. */
export function flightUrl(
  pathname: string,
  search: string,
  id: string | null,
  from?: string,
): string {
  const next = new URLSearchParams(search);
  if (id) next.set(FLIGHT_PARAM, id);
  else next.delete(FLIGHT_PARAM);
  if (id && from) next.set(FROM_PARAM, from);
  else next.delete(FROM_PARAM);
  const query = next.toString();
  return `${pathname}${query && `?${query}`}`;
}

/** The pop-up's way through its list: where it is, and a step either way. */
export type Steps = {
  index: number;
  total: number;
  previous?: () => void;
  next?: () => void;
};

/**
 * What a URL's query says the pop-up shows: the named flight (undefined for
 * none, or an id that isn't one of `byId`'s) and the list it steps through.
 */
export function popupFromSearch(
  search: string,
  byId: Map<string, Flight>,
  lists: Map<string, Flight[]>,
): { shown?: Flight; from?: string; list?: Flight[] } {
  const params = new URLSearchParams(search);
  const shown = byId.get(params.get(FLIGHT_PARAM) ?? "");
  const from = params.get(FROM_PARAM) ?? undefined;
  return { shown, from, list: from ? lists.get(from) : undefined };
}

/**
 * The flight pop-up's state and controls, kept in the URL (`?flight=<id>`,
 * and `&from=<key>` for the list it steps through) via the page's history
 * rules: opening pushes an entry, stepping replaces it, closing goes back
 * (or replaces, on a visit that started on the pop-up's link).
 */
export function useFlightPopup(
  flights: Flight[],
  lists: Map<string, Flight[]>,
) {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const go = usePageHistory();
  const byId = useMemo(() => new Map(flights.map((f) => [f.id, f])), [flights]);
  const { shown, from, list } = popupFromSearch(params.toString(), byId, lists);
  // The flight last shown, kept after closing so the sheet slides away with
  // its content.
  const lastRef = useRef<Flight | undefined>(undefined);
  if (shown) lastRef.current = shown;

  const open = (f: Flight, listKey?: string) =>
    go("open-flight", flightUrl(pathname, params.toString(), f.id, listKey));

  // A step goes from the flight in the URL now, not as of the last render:
  // React Router applies navigations a moment late, so a quick second press
  // would otherwise repeat the first.
  const step = (direction: "previous" | "next") => () => {
    const id = new URLSearchParams(window.location.search).get(FLIGHT_PARAM);
    const to = stepsFrom(list, id ?? "")?.[direction];
    if (to)
      go("keep-rows", flightUrl(pathname, params.toString(), to.id, from));
  };
  const found = shown && stepsFrom(list, shown.id);
  const steps: Steps | undefined = found
    ? {
        index: found.index,
        total: found.total,
        previous: found.previous && step("previous"),
        next: found.next && step("next"),
      }
    : undefined;

  /** Take the flight out of the URL, once the dialog has closed. */
  const close = () => {
    if (shown) go("close-flight", flightUrl(pathname, params.toString(), null));
  };

  return { shown, flight: shown ?? lastRef.current, steps, open, close };
}
