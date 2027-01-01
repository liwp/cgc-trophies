import type { ScoredFlight } from "../types";

/**
 * Positions for a ranked list's scores, in list order, with ties shared and
 * the next position skipped, as in sports: scores 9, 7, 7, 5 are 1, 2, 2, 4.
 * Only neighbours compare, so a list ranked by something other than its
 * score still numbers in its own order.
 */
export function sharedPositions(scores: number[]): number[] {
  const positions: number[] = [];
  scores.forEach((score, i) => {
    positions.push(i > 0 && score === scores[i - 1] ? positions[i - 1] : i + 1);
  });
  return positions;
}

/** A pilot's other flight, and where it would finish as their best. */
export interface OtherFlight {
  flight: ScoredFlight;
  /**
   * Its position if it were the pilot's best, against the other pilots' best
   * flights (ties shared): where they'd finish if the best didn't count.
   */
  wouldBe: number;
}

/** A pilot's line in a flight trophy's standings. */
export interface Standing {
  /** The pilot's best flight: their first in the results. */
  best: ScoredFlight;
  position: number;
  /** Their other flights, in results order. */
  others: OtherFlight[];
}

/**
 * A flight trophy's results as pilot standings: each pilot's best flight,
 * numbered with shared positions, and their other flights under it. The
 * results are already ranked, best first.
 */
export function pilotStandings(results: ScoredFlight[]): Standing[] {
  const index = new Map(results.map((r, i) => [r.id, i]));
  const byPilot = new Map<string, ScoredFlight[]>();
  for (const r of results)
    byPilot.set(r.pilot, [...(byPilot.get(r.pilot) ?? []), r]);
  const bests = [...byPilot.values()].map(([best]) => best);
  const positions = sharedPositions(bests.map((b) => b.score.value));

  // Where a flight would land among the other pilots' bests: one more than
  // those ranked ahead of it, a tie on score not counting as ahead.
  const wouldBe = (flight: ScoredFlight) =>
    1 +
    bests.filter(
      (b) =>
        b.pilot !== flight.pilot &&
        (index.get(b.id) ?? 0) < (index.get(flight.id) ?? 0) &&
        b.score.value !== flight.score.value,
    ).length;

  return bests.map((best, i) => ({
    best,
    position: positions[i],
    others: (byPilot.get(best.pilot) ?? [])
      .slice(1)
      .map((flight) => ({ flight, wouldBe: wouldBe(flight) })),
  }));
}
