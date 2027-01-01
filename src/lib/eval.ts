import _ from "lodash";

const { chain, get, isEqual } = _;

import type {
  ExcludedFlights,
  Flight,
  FlightTrophy,
  LadderResult,
  LadderTrophy,
  PilotMilestones,
  ScoredFlight,
  SeasonConfig,
  SeasonDate,
} from "../types";

type Comparator = (x: any, y: any) => boolean;

const comparators: Record<string, Comparator> = {
  "=": (x, y) => x === y,
  "<=": (x, y) => x <= y,
  ">": (x, y) => x > y,
  "<=>": (xs, ys) => isEqual(xs, [...ys].reverse()) || isEqual(xs, ys),
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Flight dates are UTC midnight (see csv.ts), so season days are compared as
// UTC days too, making the result independent of the runtime's timezone.
function utcDay(year: number, { month, day, offsetDays = 0 }: SeasonDate) {
  let dayOfMonth: number;
  if (day === "lastSunday") {
    // Day 0 of the next month is this month's last day; step back to Sunday.
    const lastDay = new Date(Date.UTC(year, month, 0));
    dayOfMonth = lastDay.getUTCDate() - lastDay.getUTCDay();
  } else {
    dayOfMonth = day;
  }
  return Date.UTC(year, month - 1, dayOfMonth) / DAY_MS + offsetDays;
}

// Both the start and end days are part of the season. A season whose start is
// later in the year than its end (e.g. Oct-Mar) ends in the following year.
export function inSeasonPredicate(
  season: number,
  config: SeasonConfig,
): (flight: { date: Date }) => boolean {
  const start = utcDay(season, config.start);
  let end = utcDay(season, config.end);
  if (start > end) {
    end = utcDay(season + 1, config.end);
  }

  return ({ date }) => {
    const day = Math.floor(new Date(date).getTime() / DAY_MS);
    return start <= day && day <= end;
  };
}

export function milestoneExcludedPilots(
  pilotMilestones: PilotMilestones | undefined,
  milestone: string | undefined,
  season: number,
): Set<string> {
  if (!pilotMilestones || !milestone) return new Set();
  const milestoneMap = pilotMilestones[milestone] || {};
  const excluded = new Set<string>();
  for (const [pilot, year] of Object.entries(milestoneMap)) {
    if (year === 0 || year < season) {
      excluded.add(pilot);
    }
  }
  return excluded;
}

export function trophyEval(
  defaultSeason: SeasonConfig,
  season: number,
  flights: Flight[],
  trophy: FlightTrophy,
  pilotMilestones?: PilotMilestones,
  excludedFlights?: ExcludedFlights,
): ScoredFlight[] {
  const inSeason = inSeasonPredicate(season, trophy.season || defaultSeason);

  // Excluded flights still run through the pipeline, tagged with the reason,
  // so callers can show which flights would otherwise have counted.
  const excludedIds: ExcludedFlights = {
    ...excludedFlights,
    ...trophy.exclude,
  };
  const includedIds: Record<string, string> = trophy.include || {};
  const excludedPilots = milestoneExcludedPilots(
    pilotMilestones,
    trophy.excludePilotsWithMilestone,
    season,
  );

  let chain_ = chain(flights)
    .filter(inSeason)
    .filter((flight) => !excludedPilots.has(flight.pilot))
    .map((flight) => ({
      ...flight,
      exclude: excludedIds[flight.id],
      include: includedIds[flight.id],
    }));

  for (const expr of trophy.expr) {
    switch (expr[0]) {
      case "filter": {
        const [, field, comparator = "=", value = true] = expr;
        const pred = comparators[comparator];
        // Unreachable for type-checked configs; guards untyped (cast) ones.
        if (!pred) {
          throw new Error(
            `Unknown filter predicate: ${comparator} in ${expr.join(" ")}`,
          );
        }
        chain_ = chain_.filter(
          (flight: any) => flight.include || pred(get(flight, field), value),
        );
        break;
      }
      case "score": {
        // Higher is better for every unit (km, kph, pts), so scoring also
        // ranks flights best-first. A later "sort" can still reorder them.
        const [, field, unit] = expr;
        chain_ = chain_
          .map((f: any) =>
            Object.assign({}, f, { score: { value: get(f, field), unit } }),
          )
          .orderBy("score.value", "desc");
        break;
      }
      case "sort": {
        const [, field, order] = expr;
        chain_ = chain_.orderBy(field, order);
        break;
      }
      default: {
        // Unreachable for type-checked configs; guards untyped (cast) ones.
        const unknown = expr as unknown[];
        throw new Error(`Unknown op: ${unknown.join(" ")}`);
      }
    }
  }

  return chain_
    .map((flight: any) => {
      if (flight.include) {
        console.log(`flight included - ${flight.id}: ${flight.include}`);
      }
      return flight;
    })
    .value() as ScoredFlight[];
}

/**
 * Select the top N flights by crossCountryPoints, ensuring at least
 * 2 distinct pilots are represented. If the best N flights are all
 * from one pilot, the lowest-scoring flight is swapped with the best
 * available flight from another pilot.
 *
 * Returns null if fewer than 2 pilots have flights.
 */
function selectTopFlightsMultiPilot(
  sorted: Flight[],
  topN: number,
): Flight[] | null {
  const selected = sorted.slice(0, topN);
  const pilots = new Set(selected.map((f) => f.pilot));

  if (pilots.size >= 2) return selected;

  const candidate = sorted.slice(topN).find((f) => !pilots.has(f.pilot));
  if (!candidate) return null;

  selected[selected.length - 1] = candidate;
  return selected;
}

/** In-season flights that qualify for a ladder, ignoring excluded flights. */
export function ladderQualifyingFlights(
  defaultSeason: SeasonConfig,
  season: number,
  flights: Flight[],
  trophy: LadderTrophy,
  pilotMilestones?: PilotMilestones,
): Flight[] {
  const inSeason = inSeasonPredicate(season, defaultSeason);
  const excludedPilots = milestoneExcludedPilots(
    pilotMilestones,
    trophy.excludePilotsWithMilestone,
    season,
  );

  return flights
    .filter(inSeason)
    .filter((f) => f.ladders.includes(trophy.ladderKey))
    .filter((f) => !excludedPilots.has(f.pilot))
    .filter((f) => {
      if (!trophy.gliderFilter) return true;
      return trophy.gliderFilter.some((pattern) =>
        new RegExp(pattern, "i").test(f.glider.type),
      );
    });
}

export function ladderEval(
  defaultSeason: SeasonConfig,
  season: number,
  flights: Flight[],
  trophy: LadderTrophy,
  pilotMilestones?: PilotMilestones,
  excludedFlights?: ExcludedFlights,
): LadderResult[] {
  // 1. Filter to in-season flights qualifying for this ladder
  const qualifying = ladderQualifyingFlights(
    defaultSeason,
    season,
    flights,
    trophy,
    pilotMilestones,
  ).filter((f) => !excludedFlights?.[f.id]);

  // 2. Group by pilot or glider registration
  const groups = new Map<string, Flight[]>();
  for (const flight of qualifying) {
    const key =
      trophy.groupBy === "registration"
        ? flight.glider.registration
        : flight.pilot;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)?.push(flight);
  }

  // 3. Per group: sort by crossCountryPoints desc, select top N
  const results: LadderResult[] = [];
  for (const [key, groupFlights] of groups) {
    const sorted = [...groupFlights].sort(
      (a, b) => b.task.crossCountryPoints - a.task.crossCountryPoints,
    );

    const topFlights =
      trophy.groupBy === "registration"
        ? selectTopFlightsMultiPilot(sorted, trophy.topN)
        : sorted.slice(0, trophy.topN);

    if (!topFlights) continue;

    const totalScore = topFlights.reduce(
      (sum, f) => sum + f.task.crossCountryPoints,
      0,
    );
    const totalDistance = topFlights.reduce(
      (sum, f) => sum + f.task.scoringDistanceKm,
      0,
    );
    const pilots = [...new Set(topFlights.map((f) => f.pilot))];

    results.push({
      key,
      totalScore,
      totalDistance,
      pilots,
      flights: topFlights,
    });
  }

  // 4. Sort groups by totalScore descending
  results.sort((a, b) => b.totalScore - a.totalScore);

  return results;
}
