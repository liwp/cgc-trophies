import CONFIG from "trophies-config";
import type {
  ClubConfig,
  ExcludedFlight,
  Flight,
  FlightTrophy,
  LadderResult,
  LadderTrophy,
  ScoredFlight,
  Trophy,
} from "../types";
import { ladderEval, ladderQualifyingFlights, trophyEval } from "./eval";
import { type Podium, podiumPlaces } from "./medals";
import { formatPilotName } from "./trophyCopyData";

export type TrophyResults = (
  | { type: "ladder"; trophy: LadderTrophy; results: LadderResult[] }
  | { type: "flight"; trophy: FlightTrophy; results: ScoredFlight[] }
) & {
  /** Flights that would have counted for the trophy but are excluded. */
  excluded: ExcludedFlight[];
};

export interface SeasonFlights {
  /** The club's flights launched from the club site (used by flight trophies). */
  flights: Flight[];
  /** All of the club's flights, wherever launched (used by ladders). */
  allFlights: Flight[];
  /**
   * Every flight in the club's BGA download, including members' flights
   * filed under another club.
   */
  anyClubFlights: Flight[];
}

/** Split fetched flights into the club's flights and its home-site launches. */
export function selectSeasonFlights(
  fetched: Flight[],
  club: Pick<ClubConfig, "name" | "launchSite">,
): SeasonFlights {
  const allFlights = fetched.filter((f) => f.clubName === club.name);
  const flights = allFlights.filter(
    (f) => f.task.launchSite === club.launchSite,
  );
  return { flights, allFlights, anyClubFlights: fetched };
}

/**
 * The trophy as it was defined for a season: the history version with the
 * smallest `untilSeason` that is `>= season`, else the headline trophy.
 */
export function resolveTrophy<T extends Trophy>(trophy: T, season: number): T {
  if (!("history" in trophy) || !trophy.history?.length) return trophy;

  const match = trophy.history
    .filter((version) => version.untilSeason >= season)
    .sort((a, b) => a.untilSeason - b.untilSeason)[0];

  if (!match) return trophy;

  const { untilSeason: _untilSeason, ...overrides } = match;
  return { ...trophy, ...overrides };
}

export interface SeasonResults {
  /** Every trophy's results, in config order, each trophy resolved for the season. */
  trophies: TrophyResults[];
  /** Each flight id's podium places across those results, best first. */
  podiums: Map<string, Podium[]>;
}

/**
 * Score every trophy for a season. The one place pages get results from, so
 * the home, trophy, admin and stats pages (and their podium medals) agree.
 */
export function seasonResults(
  season: number,
  seasonFlights: Pick<SeasonFlights, "flights" | "allFlights">,
  trophies: Trophy[] = CONFIG.trophies,
): SeasonResults {
  const results = trophies.map((trophy) =>
    evaluateTrophy(trophy, season, seasonFlights),
  );
  return { trophies: results, podiums: podiumPlaces(results) };
}

/**
 * Score one trophy for a season. Resolves the trophy's season-scoped history
 * first, so callers pass the trophy as configured.
 */
export function evaluateTrophy(
  trophy: Trophy,
  season: number,
  { flights, allFlights }: Pick<SeasonFlights, "flights" | "allFlights">,
): TrophyResults {
  const resolved = resolveTrophy(trophy, season);
  const { excludedFlights = {}, pilotMilestones } = CONFIG;
  if (resolved.type === "ladder") {
    const excluded = ladderQualifyingFlights(
      CONFIG.season,
      season,
      allFlights,
      resolved,
      pilotMilestones,
    )
      .filter((f) => excludedFlights[f.id])
      .map((f) => ({
        ...f,
        score: { value: f.task.crossCountryPoints, unit: "pts" },
        exclude: excludedFlights[f.id],
      }));
    return {
      type: "ladder",
      trophy: resolved,
      results: ladderEval(
        CONFIG.season,
        season,
        allFlights,
        resolved,
        pilotMilestones,
        excludedFlights,
      ),
      excluded,
    };
  }
  const scored = trophyEval(
    CONFIG.season,
    season,
    flights,
    resolved,
    pilotMilestones,
    excludedFlights,
  );
  return {
    type: "flight",
    trophy: resolved,
    results: scored.filter((f) => !f.exclude),
    excluded: scored.filter((f): f is ExcludedFlight => !!f.exclude),
  };
}

/** "512.3 km", "87.6 kph", "1234 pts". */
export function formatScore({
  value,
  unit,
}: {
  value: number;
  unit: string;
}): string {
  return `${value.toFixed(unit === "pts" ? 0 : 1)} ${unit}`;
}

/** The winner's display name, or undefined when nothing qualified. */
export function winnerName(evaluated: TrophyResults): string | undefined {
  if (evaluated.type === "ladder") {
    const [winner] = evaluated.results;
    if (!winner) return undefined;
    return evaluated.trophy.groupBy === "registration"
      ? `${winner.key} (${winner.pilots.map(formatPilotName).join(", ")})`
      : formatPilotName(winner.key);
  }
  const [winner] = evaluated.results;
  return winner && formatPilotName(winner.pilot);
}

/** The winner's formatted score, or undefined when nothing qualified. */
export function winnerScore(evaluated: TrophyResults): string | undefined {
  if (evaluated.type === "ladder") {
    const [winner] = evaluated.results;
    return winner && formatScore({ value: winner.totalScore, unit: "pts" });
  }
  const [winner] = evaluated.results;
  return winner && formatScore(winner.score);
}

/** The flights that make up the winning result (none when nothing qualified). */
export function winnerFlights(evaluated: TrophyResults): Flight[] {
  if (evaluated.type === "ladder") {
    return evaluated.results[0]?.flights ?? [];
  }
  const [winner] = evaluated.results;
  return winner ? [winner] : [];
}
