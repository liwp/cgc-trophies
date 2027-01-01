import type { Flight } from "../types";
import { pilotStandings, sharedPositions } from "./positions";
import type { TrophyResults } from "./results";

/** A podium place: gold, silver or bronze. */
export type Place = 1 | 2 | 3;

/** A flight's place on one trophy's podium. */
export interface Podium {
  place: Place;
  trophyId: string;
  trophyName: string;
  /** The trophy's one-line summary, for the season. */
  trophySummary: string;
}

export const placeName: Record<Place, "Gold" | "Silver" | "Bronze"> = {
  1: "Gold",
  2: "Silver",
  3: "Bronze",
};

/**
 * Each flight's podium places, by flight id, best place first (ties keep the
 * trophies' order). A place is the position the trophy pages show: on a
 * flight trophy, each pilot's best flight in the pilot standings (a pilot's
 * other flights get nothing); on a ladder, every flight counting towards a
 * top-three total. Ties share a place, so two flights can take silver and
 * then there's no bronze. Excluded flights get nothing.
 */
export function podiumPlaces(
  evaluated: TrophyResults[],
): Map<string, Podium[]> {
  const places = new Map<string, Podium[]>();
  const add = (flightId: string, podium: Podium) =>
    places.set(flightId, [...(places.get(flightId) ?? []), podium]);

  for (const e of evaluated) {
    // Each result's position and the flights it places: the pilot's best
    // flight, or a ladder total's flights.
    const placed: { position: number; flights: Flight[] }[] =
      e.type === "flight"
        ? pilotStandings(e.results).map((s) => ({
            position: s.position,
            flights: [s.best],
          }))
        : sharedPositions(e.results.map((r) => r.totalScore)).map(
            (position, i) => ({ position, flights: e.results[i].flights }),
          );
    for (const { position, flights } of placed) {
      if (position > 3) continue;
      const podium = {
        place: position as Place,
        trophyId: e.trophy.id,
        trophyName: e.trophy.name,
        trophySummary: e.trophy.summary,
      };
      for (const flight of flights) add(flight.id, podium);
    }
  }
  // A stable sort, so equal places stay in the trophies' order.
  for (const podiums of places.values())
    podiums.sort((a, b) => a.place - b.place);
  return places;
}
