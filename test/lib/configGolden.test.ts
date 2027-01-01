// Golden test: scores the real trophy config against the committed e2e CSV
// fixtures and snapshots the top results per trophy per season. Any change to
// trophies.config.ts, trophy history resolution, CSV parsing or the scoring
// DSL that moves a podium shows up as a snapshot diff. Review such diffs
// deliberately; update with `bun run test -u` only when the change is intended.
import { readFileSync } from "node:fs";
import CONFIG from "trophies-config";
import { parseCsv } from "../../src/lib/csv";
import { SPEC } from "../../src/lib/flightCsvSpec";
import { seasonResults, selectSeasonFlights } from "../../src/lib/results";
import type { Flight, LadderResult, ScoredFlight } from "../../src/types";

const FIXTURE_SEASONS = [2022, 2023, 2024, 2025];
const PODIUM = 3;

function flightsForYear(year: number): Flight[] {
  try {
    const csv = readFileSync(
      new URL(`../../e2e/fixtures/${year}.csv`, import.meta.url),
      "utf8",
    );
    return parseCsv(SPEC, csv);
  } catch {
    // No fixture for this year (e.g. season + 1 of the latest season).
    return [];
  }
}

// Mirrors useFlights: fetch season-1..season+1, then split into the club's
// flights (ladders) and its home-site launches (flight trophies).
function flightsForSeason(season: number) {
  const fetched = [season - 1, season, season + 1].flatMap(flightsForYear);
  return selectSeasonFlights(fetched, CONFIG.club);
}

const day = (date: Date) => new Date(date).toISOString().slice(0, 10);

function summariseFlight(f: ScoredFlight): string {
  const flags = [
    f.exclude && `reason: ${f.exclude}`,
    f.include && `included: ${f.include}`,
  ].filter(Boolean);
  return [
    `${f.pilot} — ${f.score.value} ${f.score.unit}`,
    `(${f.id}, ${day(f.date)}, ${f.glider.registration})`,
    ...flags.map((flag) => `[${flag}]`),
  ].join(" ");
}

function summariseLadder(r: LadderResult): string {
  const ids = r.flights.map((f) => f.id).join(", ");
  return `${r.key} — ${r.totalScore} pts [${r.pilots.join("; ")}] (${ids})`;
}

// Scores trophies the way the pages do, via seasonResults.
function podiums(season: number): Record<string, string[]> {
  const seasonFlights = flightsForSeason(season);
  return Object.fromEntries(
    seasonResults(season, seasonFlights).trophies.map((evaluated) => {
      const { trophy } = evaluated;
      const top =
        evaluated.type === "ladder"
          ? evaluated.results.slice(0, PODIUM).map(summariseLadder)
          : evaluated.results.slice(0, PODIUM).map(summariseFlight);
      const excluded = evaluated.excluded.map(
        (f) => `excluded: ${summariseFlight(f)}`,
      );
      return [`${trophy.id}: ${trophy.name}`, [...top, ...excluded]];
    }),
  );
}

describe("trophy config golden results", () => {
  beforeEach(() => {
    // trophyEval logs every excluded/included flight; keep the output readable.
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(FIXTURE_SEASONS)("season %i", (season) => {
    const result = podiums(season);

    // Guard against a silently empty snapshot (e.g. fixtures failing to load).
    const withWinners = Object.values(result).filter((top) => top.length > 0);
    expect(withWinners.length).toBeGreaterThan(0);

    expect(result).toMatchSnapshot();
  });

  // The stats page's medals and the trophy pages read the same results, so
  // every podium result's flights carry that trophy's place and no other
  // flight (excluded ones included) carries a place for it. A flight
  // trophy's places go to each pilot's best flight; on either kind, a tie
  // shares a place and the next is skipped (1, 2, 2, 4).
  it.each(FIXTURE_SEASONS)("season %i podiums match results", (season) => {
    const { trophies, podiums } = seasonResults(
      season,
      flightsForSeason(season),
    );
    const expected = new Map<string, string[]>();
    for (const e of trophies) {
      // Each result's score and the flights its place goes to.
      const ranked =
        e.type === "ladder"
          ? e.results.map((r) => ({ score: r.totalScore, flights: r.flights }))
          : e.results
              .filter(
                (f, i, all) => all.findIndex((g) => g.pilot === f.pilot) === i,
              )
              .map((f) => ({ score: f.score.value, flights: [f] }));
      ranked.forEach(({ score, flights }, i) => {
        // One more than the results scoring differently ahead of it.
        const place =
          1 + ranked.slice(0, i).filter((r) => r.score !== score).length;
        if (place > PODIUM) return;
        for (const f of flights)
          expected.set(f.id, [
            ...(expected.get(f.id) ?? []),
            `${e.trophy.id}:${place}`,
          ]);
      });
    }
    const actual = new Map(
      [...podiums].map(([id, places]) => [
        id,
        places.map((p) => `${p.trophyId}:${p.place}`),
      ]),
    );
    const sorted = (m: Map<string, string[]>) =>
      Object.fromEntries(
        [...m].map(([id, v]) => [id, [...v].sort()] as const).sort(),
      );
    expect(sorted(actual)).toEqual(sorted(expected));
    expect(actual.size).toBeGreaterThan(0);
    // Ladders are part of what must agree (excluded flights: see below).
    expect(trophies.some((e) => e.type === "ladder" && e.results.length)).toBe(
      true,
    );
    for (const e of trophies)
      for (const f of e.excluded)
        expect(
          (podiums.get(f.id) ?? []).some((p) => p.trophyId === e.trophy.id),
        ).toBe(false);
  });

  it("some fixture season has excluded flights, so the podium test covers them", () => {
    expect(
      FIXTURE_SEASONS.some((season) =>
        seasonResults(season, flightsForSeason(season)).trophies.some(
          (e) => e.excluded.length > 0,
        ),
      ),
    ).toBe(true);
  });
});
