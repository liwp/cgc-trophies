import { groupBy, meanBy, orderBy, sortBy, sumBy, uniq } from "lodash";
import type { ClubGlider, Flight, SeasonConfig, TaskShape } from "../types";
import { inSeasonPredicate } from "./eval";
import { formatPilotName } from "./trophyCopyData";

interface CategoryStat {
  completed: number;
  total: number;
  percentage: number;
}

const categories = [
  {
    key: "open",
    pred: () => true,
  },
  {
    key: "under300km",
    pred: ({ task: { taskDistanceKm } }: Flight) => taskDistanceKm < 300,
  },
  {
    key: "300km",
    pred: ({ task: { taskDistanceKm } }: Flight) =>
      300 <= taskDistanceKm && taskDistanceKm < 400,
  },
  {
    key: "400km",
    pred: ({ task: { taskDistanceKm } }: Flight) =>
      400 <= taskDistanceKm && taskDistanceKm < 500,
  },
  {
    key: "500km",
    pred: ({ task: { taskDistanceKm } }: Flight) =>
      500 <= taskDistanceKm && taskDistanceKm < 600,
  },
  {
    key: "600km",
    pred: ({ task: { taskDistanceKm } }: Flight) =>
      600 <= taskDistanceKm && taskDistanceKm < 750,
  },
  {
    key: "750km",
    pred: ({ task: { taskDistanceKm } }: Flight) => 750 <= taskDistanceKm,
  },
] as const;

/** A distance category's key ("open" is every task). */
export type CategoryKey = (typeof categories)[number]["key"];

function updateCategory(
  stats: CategoryStat | undefined,
  flight: Flight,
): CategoryStat {
  let { completed, total } = stats || { total: 0, completed: 0, percentage: 0 };

  if (flight.task?.isCompleted) {
    completed += 1;
  }
  total += 1;

  return {
    ...stats,
    completed,
    total,
    percentage: (100 * completed) / total,
  };
}

function updateStats(prevStats: Record<string, CategoryStat>, flight: Flight) {
  if (flight.task.claimType !== "C") {
    return prevStats;
  }

  const nextStats = { ...prevStats };
  categories
    .filter(({ pred }) => pred(flight as any))
    .forEach(({ key }) => {
      nextStats[key] = updateCategory(nextStats[key], flight);
    });

  return nextStats;
}

function calculateStats(flights: Flight[]) {
  return flights.reduce(updateStats, {});
}

export interface SeasonSummary {
  flights: number;
  pilots: number;
  scoringKm: number;
  points: number;
  /** Percentage of flights that completed their task (0 when there are none). */
  completedPct: number;
  /** Percentage of flights with a declared task (0 when there are none). */
  declaredPct: number;
}

/** A season's claimed ("C") flights, the ones the stats page counts. */
function claimedInSeason(
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): Flight[] {
  const inSeason = inSeasonPredicate(season, seasonConfig);
  return flights.filter((f) => f.task.claimType === "C" && inSeason(f));
}

/**
 * A completed task, as the BGA Ladder judges it. Declared or not: the stats
 * report declarations separately, and the trophies filter on them themselves.
 */
export const isCompletedTask = (f: Flight) => f.task.isCompleted;

/**
 * Whether the ladder gave a completed task a speed. It sometimes doesn't (a
 * task time of zero), and a 0 kph would drag an average down.
 */
export const hasSpeed = (f: Flight) =>
  isCompletedTask(f) && f.task.handicappedSpeedKph > 0;

/** Mean handicapped speed of the flights with one; null without any. */
const avgSpeedKph = (flights: Flight[]) => {
  const timed = flights.filter(hasSpeed);
  return timed.length ? meanBy(timed, (f) => f.task.handicappedSpeedKph) : null;
};

/**
 * Club totals for one season's claimed ("C") flights. Completed means a
 * completed task, as in the distance categories above.
 */
function seasonSummaryOf(claimed: Flight[]): SeasonSummary {
  const pct = (pred: (f: Flight) => boolean) =>
    claimed.length ? (100 * claimed.filter(pred).length) / claimed.length : 0;
  return {
    flights: claimed.length,
    pilots: new Set(claimed.map((f) => f.pilot)).size,
    scoringKm: sumBy(claimed, (f) => f.task.scoringDistanceKm),
    points: sumBy(claimed, (f) => f.task.crossCountryPoints),
    completedPct: pct(isCompletedTask),
    declaredPct: pct((f) => f.task.isDeclared),
  };
}

export interface PilotStats {
  pilot: string;
  flights: number;
  scoringKm: number;
  points: number;
  bestKm: number;
  bestPoints: number;
  /** Completed tasks, declared or not. */
  completed: number;
  /** Percentage of flights that were completed tasks. */
  completionPct: number;
  /** Mean handicapped speed of completed tasks; null without any. */
  avgSpeedKph: number | null;
  /** Completed tasks of at least 300 and 500 km. */
  completed300: number;
  completed500: number;
  /** Registrations flown, in order of first flight. */
  gliders: string[];
}

/** Per-pilot totals for a season's claimed flights, most points first. */
function pilotStatsOf(claimed: Flight[]): PilotStats[] {
  const byPilot = groupBy(
    sortBy(claimed, (f) => f.date),
    (f) => f.pilot,
  );
  const stats = Object.entries(byPilot).map(([pilot, pilotFlights]) => {
    const completed = pilotFlights.filter(isCompletedTask);
    const completedOver = (km: number) =>
      completed.filter((f) => f.task.taskDistanceKm >= km).length;
    return {
      pilot,
      flights: pilotFlights.length,
      scoringKm: sumBy(pilotFlights, (f) => f.task.scoringDistanceKm),
      points: sumBy(pilotFlights, (f) => f.task.crossCountryPoints),
      bestKm: Math.max(...pilotFlights.map((f) => f.task.scoringDistanceKm)),
      bestPoints: Math.max(
        ...pilotFlights.map((f) => f.task.crossCountryPoints),
      ),
      completed: completed.length,
      completionPct: (100 * completed.length) / pilotFlights.length,
      avgSpeedKph: avgSpeedKph(completed),
      completed300: completedOver(300),
      completed500: completedOver(500),
      gliders: uniq(pilotFlights.map((f) => f.glider.registration)),
    };
  });
  return orderBy(stats, ["points", "pilot"], ["desc", "asc"]);
}

export interface MonthActivity {
  /** UTC year and month (1-12). */
  year: number;
  month: number;
  flights: number;
  scoringKm: number;
}

/**
 * Claimed flights and scoring km per calendar month of the season, from the
 * season's first month to its last, including months without flights.
 */
function monthlyActivityOf(
  claimed: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): MonthActivity[] {
  const { start, end } = seasonConfig;
  const months = ((end.month - start.month + 12) % 12) + 1;
  return Array.from({ length: months }, (_, i) => {
    const date = new Date(Date.UTC(season, start.month - 1 + i, 1));
    const [year, month] = [date.getUTCFullYear(), date.getUTCMonth() + 1];
    const inMonth = claimed.filter(
      (f) =>
        f.date.getUTCFullYear() === year && f.date.getUTCMonth() + 1 === month,
    );
    return {
      year,
      month,
      flights: inMonth.length,
      scoringKm: sumBy(inMonth, (f) => f.task.scoringDistanceKm),
    };
  });
}

export interface DayStats {
  date: Date;
  /** The day's flights, longest scoring distance first. */
  flights: Flight[];
  scoringKm: number;
}

/** The season's days with the most scoring km (then most flights), best first. */
function bestDaysOf(claimed: Flight[], limit = 10): DayStats[] {
  const byDay = groupBy(claimed, (f) => f.date.getTime());
  const days = Object.values(byDay).map((dayFlights) => ({
    date: dayFlights[0].date,
    flights: orderBy(dayFlights, (f) => f.task.scoringDistanceKm, "desc"),
    scoringKm: sumBy(dayFlights, (f) => f.task.scoringDistanceKm),
  }));
  return orderBy(
    days,
    ["scoringKm", (d) => d.flights.length, (d) => d.date.getTime()],
    ["desc", "desc", "asc"],
  ).slice(0, limit);
}

export interface TaskCount {
  completed: number;
  total: number;
}

/** A task's shape, FAI triangles (as the BGA classes them) apart. */
export type ShapeKey = "fai-triangle" | TaskShape;

const shapeOf = (f: Flight): ShapeKey =>
  f.task.isFaiTriangle ? "fai-triangle" : f.task.taskShape;

export interface TaskBreakdown {
  /** Per distance category (see `categories`), keyed like them. */
  bands: Record<CategoryKey, TaskCount>;
  shapes: Record<ShapeKey, TaskCount>;
}

export interface TopTask extends TaskCount {
  /** Start, turnpoints and finish, in the direction flown most often. */
  route: string[];
  taskDistanceKm: number;
  /** Mean handicapped speed of completed tasks; null without any. */
  avgSpeedKph: number | null;
  /** The task's completed flights fastest first, then the rest longest first. */
  flights: Flight[];
}

const taskCount = (fs: Flight[]): TaskCount => ({
  completed: fs.filter(isCompletedTask).length,
  total: fs.length,
});

/** The season's tasks: completed vs attempted per distance category and shape. */
function taskBreakdownOf(claimed: Flight[]): TaskBreakdown {
  const stats = calculateStats(claimed);
  const byShape = groupBy(claimed, shapeOf);
  return {
    bands: Object.fromEntries(
      categories.map(({ key }): [CategoryKey, TaskCount] => [
        key,
        {
          completed: stats[key]?.completed ?? 0,
          total: stats[key]?.total ?? 0,
        },
      ]),
    ) as Record<CategoryKey, TaskCount>,
    shapes: {
      "fai-triangle": taskCount(byShape["fai-triangle"] ?? []),
      triangle: taskCount(byShape.triangle ?? []),
      "out-and-return": taskCount(byShape["out-and-return"] ?? []),
      other: taskCount(byShape.other ?? []),
    },
  };
}

/** A flight's task: its start, turnpoints and finish. */
export const routeOf = (f: Flight) => [
  f.task.start,
  ...f.task.turnpoints,
  f.task.finish,
];

/**
 * The season's most flown tasks, a task and its reverse counting as one (e.g.
 * GRL-RUS-RAM-GRL and GRL-RAM-RUS-GRL). Tasks using a user-defined point (a
 * code starting with "*") are left out, as nobody else can fly them.
 */
function topTasksOf(claimed: Flight[], limit = 10): TopTask[] {
  const tasks = claimed.filter((f) =>
    routeOf(f).every((code) => code && !code.startsWith("*")),
  );
  const byTask = groupBy(tasks, (f) => {
    const route = routeOf(f);
    return [route.join("-"), [...route].reverse().join("-")].sort()[0];
  });
  const top = Object.values(byTask).map((taskFlights) => {
    const byDirection = groupBy(taskFlights, (f) => routeOf(f).join("-"));
    const [usual] = orderBy(
      Object.values(byDirection),
      [(fs) => fs.length, (fs) => routeOf(fs[0]).join("-")],
      ["desc", "asc"],
    );
    const completed = taskFlights.filter(isCompletedTask);
    return {
      route: routeOf(usual[0]),
      taskDistanceKm: usual[0].task.taskDistanceKm,
      ...taskCount(taskFlights),
      avgSpeedKph: avgSpeedKph(completed),
      flights: orderBy(
        taskFlights,
        [
          isCompletedTask,
          (f) => (isCompletedTask(f) ? f.task.handicappedSpeedKph : 0),
          (f) => f.task.scoringDistanceKm,
        ],
        ["desc", "desc", "desc"],
      ),
    };
  });
  return orderBy(
    top,
    ["total", (t) => t.route.join("-")],
    ["desc", "asc"],
  ).slice(0, limit);
}

export type Superlative = {
  key: string;
  title: string;
  /** The headline figure, e.g. "758.2 km". */
  value: string;
} & (
  | {
      pilot: string;
      flight?: Flight;
      /**
       * A pilot card's top pilots, the winner first, each with their figure
       * (without its unit, which the card's title gives), to show how close
       * it was.
       */
      leaders?: { pilot: string; value: string }[];
    }
  /** A card for a day: its flights, longest first. */
  | { dayFlights: Flight[] }
);

/** How many pilots a pilot card's leaderboard lists. */
const LEADERS = 5;

const fmtKm = (v: number) =>
  `${v.toLocaleString("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`;

/**
 * The season's award cards. Ties go to the earlier flight (or the pilot
 * first by name); a card is left out when nothing qualifies.
 */
function superlativesOf(seasonClaimed: Flight[]): Superlative[] {
  const claimed = sortBy(seasonClaimed, (f) => f.date.getTime());
  const pilots = pilotStatsOf(claimed);
  // orderBy is stable, so equal flights keep date order
  const top = (fs: Flight[], value: (f: Flight) => number) =>
    orderBy(fs, value, "desc")[0];
  const topPilots = (value: (p: PilotStats) => number) =>
    orderBy(pilots, [value, "pilot"], ["desc", "asc"]).slice(0, LEADERS);

  const cards: (Superlative | undefined)[] = [];
  const flightCard = (
    key: string,
    title: string,
    flight: Flight | undefined,
    value: (f: Flight) => string,
  ) =>
    cards.push(
      flight && {
        key,
        title,
        pilot: flight.pilot,
        value: value(flight),
        flight,
      },
    );
  const pilotCard = (
    key: string,
    title: string,
    leaders: PilotStats[],
    value: (p: PilotStats) => string,
    figure: (p: PilotStats) => string,
  ) => {
    const [stat] = leaders;
    cards.push(
      stat && {
        key,
        title,
        pilot: stat.pilot,
        value: value(stat),
        leaders: leaders.map((p) => ({ pilot: p.pilot, value: figure(p) })),
      },
    );
  };

  pilotCard(
    "mostFlights",
    "Most flights",
    topPilots((p) => p.flights),
    (p) => `${p.flights} ${p.flights === 1 ? "flight" : "flights"}`,
    (p) => String(p.flights),
  );
  pilotCard(
    "mostKm",
    "Most km",
    topPilots((p) => p.scoringKm),
    (p) => `${Math.round(p.scoringKm).toLocaleString("en-GB")} km`,
    (p) => Math.round(p.scoringKm).toLocaleString("en-GB"),
  );
  flightCard(
    "longest",
    "Longest flight",
    top(claimed, (f) => f.task.scoringDistanceKm),
    (f) => fmtKm(f.task.scoringDistanceKm),
  );
  flightCard(
    "fastest",
    "Fastest task",
    top(claimed.filter(isCompletedTask), (f) => f.task.handicappedSpeedKph),
    (f) => `${f.task.handicappedSpeedKph.toFixed(1)} kph`,
  );
  const dayMonth = (f: Flight) =>
    f.date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const dayCard = (key: string, title: string, day: Flight | undefined) =>
    cards.push(
      day && {
        key,
        title,
        value: dayMonth(day),
        dayFlights: orderBy(
          claimed.filter((f) => f.date.getTime() === day.date.getTime()),
          (f) => f.task.scoringDistanceKm,
          "desc",
        ),
      },
    );
  flightCard(
    "topScoring",
    "Top scoring flight",
    top(claimed, (f) => f.task.crossCountryPoints),
    (f) => `${f.task.crossCountryPoints.toLocaleString("en-GB")} pts`,
  );
  flightCard(
    "longestFai",
    "Longest FAI triangle",
    top(
      claimed.filter((f) => f.task.isFaiTriangle),
      (f) => f.task.scoringDistanceKm,
    ),
    (f) => fmtKm(f.task.scoringDistanceKm),
  );
  dayCard("earliest", "First flights", claimed[0]);
  dayCard("latest", "Last flights", claimed.at(-1));
  return cards.filter((c): c is Superlative => c !== undefined);
}

export interface ClubGliderStats {
  glider: ClubGlider;
  /** Its flights, most points first (then earliest) */
  flights: Flight[];
  /** Mean handicapped speed of completed tasks; null without any. */
  avgSpeedKph: number | null;
  scoringKm: number;
}

/** Whether a flight was in the club glider, by registration or comp number. */
const isClubGlider = (glider: ClubGlider) => {
  const type = new RegExp(glider.type, "i");
  const ids = [glider.registration, glider.compNo].map((id) =>
    id.toUpperCase(),
  );
  return (f: Flight) =>
    ids.includes(f.glider.registration.trim().toUpperCase()) &&
    type.test(f.glider.type);
};

/** Each club glider's season, in the order configured, unflown ones too. */
function clubGliderStatsOf(
  claimed: Flight[],
  gliders: ClubGlider[],
): ClubGliderStats[] {
  return gliders.map((glider) => {
    const gliderFlights = orderBy(
      claimed.filter(isClubGlider(glider)),
      [(f) => f.task.crossCountryPoints, (f) => f.date.getTime()],
      ["desc", "asc"],
    );
    const completed = gliderFlights.filter(isCompletedTask);
    return {
      glider,
      flights: gliderFlights,
      avgSpeedKph: avgSpeedKph(completed),
      scoringKm: sumBy(gliderFlights, (f) => f.task.scoringDistanceKm),
    };
  });
}

export interface PilotColumn {
  key: string;
  label: string;
  /** The column's tooltip, when the label needs explaining. */
  title?: string;
  /** The value sorted on; null sorts last. */
  value: (s: PilotStats) => number | string | null;
  format: (s: PilotStats) => string;
  /** Only in the spreadsheet copy, as it's too wide for the table. */
  copyOnly?: boolean;
}

const decimal = (digits: number) => (v: number) =>
  v.toLocaleString("en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const whole = decimal(0);

const column = (
  key: string,
  label: string,
  value: (s: PilotStats) => number,
  format: (v: number) => string = whole,
  title?: string,
): PilotColumn => ({
  key,
  label,
  title,
  value,
  format: (s) => format(value(s)),
});

/** The per-pilot table's columns, also used for the spreadsheet copy. */
const pilotColumns: PilotColumn[] = [
  {
    key: "pilot",
    label: "Pilot",
    value: (s) => formatPilotName(s.pilot),
    format: (s) => formatPilotName(s.pilot),
  },
  column("flights", "Flights", (s) => s.flights),
  column("scoringKm", "Km", (s) => s.scoringKm, whole, "Total scoring km"),
  column("points", "Points", (s) => s.points),
  column("bestKm", "Best km", (s) => s.bestKm, decimal(1)),
  column("bestPoints", "Best pts", (s) => s.bestPoints),
  column(
    "completionPct",
    "Completed",
    (s) => s.completionPct,
    (v) => `${whole(v)}%`,
    "Flights that were completed tasks",
  ),
  {
    key: "avgSpeedKph",
    label: "Avg kph",
    title: "Mean handicapped speed of completed tasks",
    value: (s) => s.avgSpeedKph,
    format: (s) => (s.avgSpeedKph === null ? "" : decimal(1)(s.avgSpeedKph)),
  },
  column(
    "completed300",
    "300+",
    (s) => s.completed300,
    whole,
    "Completed tasks of 300 km or more",
  ),
  column(
    "completed500",
    "500+",
    (s) => s.completed500,
    whole,
    "Completed tasks of 500 km or more",
  ),
  {
    key: "gliders",
    label: "Gliders",
    value: (s) => s.gliders.join(", "),
    format: (s) => s.gliders.join(", "),
    copyOnly: true,
  },
];

/** The table as tab-separatable rows, headed by the column labels. */
function pilotStatsCopyData(stats: PilotStats[]): string[][] {
  return [
    pilotColumns.map((c) => c.label),
    ...stats.map((s) => pilotColumns.map((c) => c.format(s))),
  ];
}

// The season's figures from all the flights: each filters the season's
// claimed flights, then works on those.
const seasonSummary = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): SeasonSummary =>
  seasonSummaryOf(claimedInSeason(flights, season, seasonConfig));

const pilotStats = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): PilotStats[] => pilotStatsOf(claimedInSeason(flights, season, seasonConfig));

const monthlyActivity = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): MonthActivity[] =>
  monthlyActivityOf(
    claimedInSeason(flights, season, seasonConfig),
    season,
    seasonConfig,
  );

const bestDays = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
  limit = 10,
): DayStats[] =>
  bestDaysOf(claimedInSeason(flights, season, seasonConfig), limit);

const taskBreakdown = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): TaskBreakdown =>
  taskBreakdownOf(claimedInSeason(flights, season, seasonConfig));

const topTasks = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
  limit = 10,
): TopTask[] =>
  topTasksOf(claimedInSeason(flights, season, seasonConfig), limit);

const superlatives = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
): Superlative[] =>
  superlativesOf(claimedInSeason(flights, season, seasonConfig));

const clubGliderStats = (
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
  gliders: ClubGlider[],
): ClubGliderStats[] =>
  clubGliderStatsOf(claimedInSeason(flights, season, seasonConfig), gliders);

// Non-breaking spaces keep each label on one line.
/** The stats page's distance bars, in order: every category but "open". */
const BAND_LABELS: Record<Exclude<CategoryKey, "open">, string> = {
  under300km: "<\u00a0300\u00a0km",
  "300km": "300\u00a0km",
  "400km": "400\u00a0km",
  "500km": "500\u00a0km",
  "600km": "600\u00a0km",
  "750km": "750+\u00a0km",
};

/** The stats page's shape bars, in order. */
const SHAPE_LABELS: Record<ShapeKey, string> = {
  "fai-triangle": "FAI triangle",
  triangle: "Triangle",
  "out-and-return": "Out & return",
  other: "Other",
};

/** A labelled bar: how many tasks were attempted, and how many completed. */
export interface CompletionBar extends TaskCount {
  label: string;
}

const bars = <K extends string>(
  labels: Record<K, string>,
  counts: Record<K, TaskCount>,
): CompletionBar[] =>
  (Object.keys(labels) as K[]).map((key) => ({
    label: labels[key],
    ...counts[key],
  }));

/** Everything the stats page shows for a season, from one set of flights. */
export interface SeasonStats {
  season: number;
  /** The season the changes are from. */
  previousSeason: number;
  current: SeasonSummary;
  previous: SeasonSummary;
  highlights: Superlative[];
  tasks: { bands: CompletionBar[]; shapes: CompletionBar[] };
  topTasks: TopTask[];
  days: DayStats[];
  pilots: PilotStats[];
  clubGliders: ClubGliderStats[];
  months: MonthActivity[];
  previousMonths: MonthActivity[];
}

/**
 * The stats page's model for a season: this season's figures and last
 * season's to compare with, the task bars labelled.
 */
function seasonStats(
  flights: Flight[],
  season: number,
  seasonConfig: SeasonConfig,
  clubGliders: ClubGlider[] = [],
): SeasonStats {
  const previousSeason = season - 1;
  // Each season's claimed flights, filtered once.
  const claimed = claimedInSeason(flights, season, seasonConfig);
  const previousClaimed = claimedInSeason(
    flights,
    previousSeason,
    seasonConfig,
  );
  const tasks = taskBreakdownOf(claimed);
  return {
    season,
    previousSeason,
    current: seasonSummaryOf(claimed),
    previous: seasonSummaryOf(previousClaimed),
    highlights: superlativesOf(claimed),
    tasks: {
      bands: bars(BAND_LABELS, tasks.bands),
      shapes: bars(SHAPE_LABELS, tasks.shapes),
    },
    topTasks: topTasksOf(claimed),
    days: bestDaysOf(claimed),
    pilots: pilotStatsOf(claimed),
    clubGliders: clubGliderStatsOf(claimed, clubGliders),
    months: monthlyActivityOf(claimed, season, seasonConfig),
    previousMonths: monthlyActivityOf(
      previousClaimed,
      previousSeason,
      seasonConfig,
    ),
  };
}

export {
  bestDays,
  calculateStats,
  categories,
  clubGliderStats,
  monthlyActivity,
  pilotColumns,
  pilotStats,
  pilotStatsCopyData,
  seasonStats,
  seasonSummary,
  superlatives,
  taskBreakdown,
  topTasks,
  updateCategory,
  updateStats,
};
