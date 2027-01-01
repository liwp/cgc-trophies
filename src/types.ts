export interface Flight {
  id: string;
  date: Date;
  clubName: string;
  pilot: string;
  glider: { type: string; handicap: number; registration: string };
  ladders: string[];
  task: {
    claimType: string;
    isCompleted: boolean;
    crossCountryPoints: number;
    isDeclared: boolean;
    scoringDistanceKm: number;
    taskDistanceKm: number;
    taskAchievement: string;
    handicappedDistanceKm: number;
    handicappedSpeedKph: number;
    scoringSpeedKph: number;
    taskShape: "triangle" | "out-and-return" | "other";
    /** The BGA classes the task as an FAI triangle ("Triangle Shape" 2). */
    isFaiTriangle: boolean;
    /** A triangle's shortest and longest legs as % of the course, else null. */
    triangleLegsPct: { shortest: number; longest: number } | null;
    launchSite: string;
    start: string;
    finish: string;
    turnpoints: string[];
    heightLoss: number;
    /** Km taken off the scoring distance for losing over 1000 m height. */
    distancePenaltyKm: number;
  };
}

export type TaskShape = Flight["task"]["taskShape"];

/**
 * A day of the year. `day` is a day of the month, or "lastSunday" for the
 * month's last Sunday (UK clock changes are on the last Sundays of March and
 * October). `offsetDays` shifts the result, e.g. -1 for the day before.
 */
export interface SeasonDate {
  month: number;
  day: number | "lastSunday";
  offsetDays?: number;
}

export interface SeasonConfig {
  start: SeasonDate;
  end: SeasonDate;
}

export interface ClubConfig {
  name: string;
  shortName: string;
  code: string;
  launchSite: string;
}

// --- Flight trophy DSL ------------------------------------------------------
// A flight trophy's `expr` is a pipeline of [op, ...args] tuples (see
// trophies.config.ts for the documentation). Field paths are derived from
// Flight, so a typo or a comparator/value of the wrong type is a compile error.

// Dotted paths to Flight's leaf values; arrays also expose `.length`.
type PathsOf<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends readonly unknown[]
    ? `${Prefix}${K}` | `${Prefix}${K}.length`
    : T[K] extends Date
      ? `${Prefix}${K}`
      : T[K] extends object
        ? PathsOf<T[K], `${Prefix}${K}.`>
        : `${Prefix}${K}`;
}[keyof T & string];

type ValueAt<T, P extends string> = P extends `${infer K}.${infer Rest}`
  ? K extends keyof T
    ? ValueAt<T[K], Rest>
    : never
  : P extends keyof T
    ? T[P]
    : never;

export type FlightField = PathsOf<Flight>;
export type FlightValue<P extends FlightField> = ValueAt<Flight, P>;

type FieldsOfType<V> = {
  [P in FlightField]: FlightValue<P> extends V ? P : never;
}[FlightField];

export type ScoreUnit = "km" | "kph" | "pts";

export type FilterExpr =
  // Keep flights where the boolean field is true.
  | ["filter", FieldsOfType<boolean>]
  // Keep flights where the field equals the value.
  | { [P in FlightField]: ["filter", P, "=", FlightValue<P>] }[FlightField]
  | ["filter", FieldsOfType<number>, "<=" | ">", number]
  // Array equality in either direction (reversible routes, e.g. BUG-MEN).
  | ["filter", FieldsOfType<string[]>, "<=>", string[]];

export type ScoreExpr = ["score", FieldsOfType<number>, ScoreUnit];

export type SortExpr = [
  "sort",
  "score.value" | FieldsOfType<number>,
  "asc" | "desc",
];

export type TrophyExpr = FilterExpr | ScoreExpr | SortExpr;

/** Fields a version leaves out are taken from the headline trophy. */
export interface TrophyVersion
  extends Partial<
    Pick<FlightTrophy, "summary" | "description" | "expr" | "season">
  > {
  /** Inclusive: this version applied through this season (e.g. `untilSeason: 2025`
   *  means it was in force through the 2025 season and superseded from 2026). */
  untilSeason: number;
}

export interface FlightTrophy {
  id: string;
  type?: "flight";
  name: string;
  /** One line, plain text: shown on the home and admin pages. */
  summary: string;
  /** Markdown: shown on the trophy page. */
  description: string;
  img?: string[];
  expr: TrophyExpr[];
  history?: TrophyVersion[];
  season?: SeasonConfig;
  exclude?: Record<string, string>;
  include?: Record<string, string>;
  excludePilotsWithMilestone?: string;
}

export interface LadderTrophy {
  id: string;
  type: "ladder";
  name: string;
  /** One line, plain text: shown on the home and admin pages. */
  summary: string;
  /** Markdown: shown on the trophy page. */
  description: string;
  img?: string[];
  ladderKey: string;
  groupBy: "pilot" | "registration";
  topN: number;
  gliderFilter?: string[];
  excludePilotsWithMilestone?: string;
}

export type PilotMilestones = Record<string, Record<string, number>>;

/** {flightId: "reason"} map of flights excluded from scoring. */
export type ExcludedFlights = Record<string, string>;

/** A glider the club owns, for the stats page's club glider table. */
export interface ClubGlider {
  /** Short type name, e.g. "K21" */
  name: string;
  /** Competition number, e.g. "HTV" */
  compNo: string;
  /** e.g. "G-CHTV" */
  registration: string;
  /**
   * Case-insensitive regex tested against flight.glider.type, so another
   * glider entered with the same competition number doesn't count.
   */
  type: string;
}

export type Trophy = FlightTrophy | LadderTrophy;

export interface ScoredFlight extends Flight {
  score: { value: number; unit: string };
  exclude?: string;
  include?: string;
}

/** A flight that would have counted for a trophy but is excluded, and why. */
export interface ExcludedFlight extends ScoredFlight {
  exclude: string;
}

export interface LadderResult {
  key: string;
  totalScore: number;
  totalDistance: number;
  pilots: string[];
  flights: Flight[];
}

export interface IgcTrackPoint {
  time: string;
  lat: number;
  lon: number;
  baroAlt: number;
  gpsAlt: number;
}

export interface IgcTaskPoint {
  lat: number;
  lon: number;
  name: string;
}

export interface IgcData {
  task: IgcTaskPoint[];
  track: IgcTrackPoint[];
}

export interface HeightLossResult {
  startAltitude: number;
  finishAltitude: number;
  heightLoss: number;
}

export interface TrophiesConfig {
  club: ClubConfig;
  season: SeasonConfig;
  pilotMilestones?: PilotMilestones;
  excludedFlights?: ExcludedFlights;
  clubGliders?: ClubGlider[];
  trophies: Trophy[];
}

export type RecordRule =
  | { kind: "distance"; shape: "any" | "triangle"; maxTurnpoints?: number }
  | {
      kind: "speed";
      shape: "any" | "triangle" | "out-and-return";
      minDistanceKm: number;
    }
  | { kind: "height" };

/** A BGA turnpoint code, or a custom turnpoint that isn't in the BGA list */
export type RecordTurnpoint = string | { name: string };

export type RecordGroup =
  | "distance"
  | "triangle"
  | "out-and-return"
  | "any-course"
  | "height";

export interface ClubRecord {
  /** km, km/h or ft, per the rule kind */
  value: number;
  /** Speed records only */
  distanceKm?: number;
  pilot: string;
  /** The route's turnpoints, without the start and finish */
  turnpoints: RecordTurnpoint[];
  glider: string;
  /** ISO yyyy-mm-dd */
  date: string;
  /** BGA Ladder flight id */
  flightId?: string;
}

export interface RecordCategory {
  id: string;
  /** Full name, e.g. "Fastest 600 km triangle" */
  label: string;
  /** Short name within its group, e.g. "600km △" */
  code: string;
  group: RecordGroup;
  rule: RecordRule;
  /** Left out while no flight has claimed the category */
  record?: ClubRecord;
  /** Oldest first */
  superseded: ClubRecord[];
  ukRecord?: { status: "current" | "former"; lists: string[] };
}

export interface CandidateRecord {
  category: RecordCategory;
  flight: Flight;
  value: number;
  /**
   * The record this candidate beats: the current record or an earlier
   * candidate. Left out for the first flight in an unclaimed category.
   */
  beats?: number;
}
