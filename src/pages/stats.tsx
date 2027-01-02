import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import CONFIG from "trophies-config";
import BestDays from "../components/BestDays";
import ClubGliders from "../components/ClubGliders";
import CompletionChart from "../components/CompletionChart";
import { FlightDetailsProvider } from "../components/FlightDetails";
import FlightLoadFailure from "../components/FlightLoadFailure";
import Loading from "../components/Loading";
import { PodiumsProvider } from "../components/Medal";
import MonthlyChart from "../components/MonthlyChart";
import PageLayout from "../components/PageLayout";
import PageNav from "../components/PageNav";
import PilotStatsTable from "../components/PilotStatsTable";
import Season from "../components/Season";
import Superlatives from "../components/Superlatives";
import Toggle from "../components/Toggle";
import TopTasks from "../components/TopTasks";
import { flightLists } from "../lib/flightLists";
import type { Podium } from "../lib/medals";
import { usePageHistory, withParams } from "../lib/pageHistory";
import { seasonResults } from "../lib/results";
import { type SeasonSummary, seasonStats } from "../lib/stats";
import useFlights from "../lib/useFlights";
import type { Flight } from "../types";

const percent = (v: number) => `${Math.round(v)}%`;

const TILES: {
  key: keyof SeasonSummary;
  label: string;
  format?: (value: number) => string;
}[] = [
  { key: "flights", label: "Flights" },
  { key: "pilots", label: "Pilots" },
  {
    key: "scoringKm",
    label: "km",
    format: (v) => Math.round(v).toLocaleString("en-GB"),
  },
  { key: "points", label: "Points" },
  { key: "declaredPct", label: "Declared", format: percent },
  { key: "completedPct", label: "Completed", format: percent },
];

const defaultFormat = (v: number) => v.toLocaleString("en-GB");

/** The change from last season, e.g. "+12"; nothing without data. */
const Change = ({
  current,
  previous,
  previousSeason,
  format,
}: {
  current: number;
  previous: number;
  previousSeason: number;
  format: (value: number) => string;
}) => {
  if (previous === 0 && current === 0) return null;
  const diff = current - previous;
  const colour =
    diff > 0 ? "text-green-700" : diff < 0 ? "text-red-700" : "text-gray-400";
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
  return (
    <div className={`text-xs ${colour}`}>
      {sign}
      {format(Math.abs(diff))}
      <span className="sr-only"> vs {previousSeason}</span>
    </div>
  );
};

const SummaryTiles = ({
  current,
  previous,
  previousSeason,
}: {
  current: SeasonSummary;
  previous: SeasonSummary;
  previousSeason: number;
}) => (
  <div className="flex flex-col gap-2">
    <ul
      aria-label="Season summary"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
    >
      {TILES.map(({ key, label, format = defaultFormat }) => (
        <li
          key={key}
          className="rounded-xl border border-gray-200 bg-white px-2 py-3 text-center"
        >
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            {label}
          </div>
          <div className="text-xl font-bold text-gray-900 mt-1 tabular-nums">
            {format(current[key])}
          </div>
          <Change
            current={current[key]}
            previous={previous[key]}
            previousSeason={previousSeason}
            format={format}
          />
        </li>
      ))}
    </ul>
    <p className="text-xs text-gray-400 text-right">
      Changes are from {previousSeason}
    </p>
  </div>
);

const StatsPage = () => {
  const state = useFlights();
  const [searchParams] = useSearchParams();
  const go = usePageHistory();
  // Home-site launches by default; ?site=all includes flights launched elsewhere.
  const homeOnly = searchParams.get("site") !== "all";

  // The same rows, just more or fewer flights.
  const toggleHomeOnly = () =>
    go(
      "keep-rows",
      withParams((p) => {
        if (homeOnly) p.set("site", "all");
        else p.delete("site");
      }),
    );

  const summaries = useMemo(() => {
    if (state.status !== "ready") return undefined;
    const flights = homeOnly ? state.flights : state.allFlights;
    return seasonStats(
      flights,
      state.season,
      CONFIG.season,
      CONFIG.clubGliders ?? [],
    );
  }, [state, homeOnly]);

  // The lists the flight pop-up steps through, as the tables show them.
  const lists = useMemo(
    () => (summaries ? flightLists(summaries) : new Map<string, Flight[]>()),
    [summaries],
  );

  // Trophy podiums come from the season's results, whichever launches the
  // tables show.
  const podiums = useMemo(
    () =>
      state.status === "ready"
        ? seasonResults(state.season, state).podiums
        : new Map<string, Podium[]>(),
    [state],
  );

  if (state.status === "error") return <FlightLoadFailure />;
  if (state.status !== "ready" || !summaries) return <Loading />;
  const { season } = state;

  return (
    <PageLayout>
      <PodiumsProvider podiums={podiums} season={season}>
        <FlightDetailsProvider flights={state.allFlights} lists={lists}>
          <div className="flex flex-col gap-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl font-bold text-gray-900">
                {CONFIG.club.shortName} {season} Stats
              </h1>
              <div className="flex items-center gap-4">
                <Season season={season} />
                <PageNav current="stats" season={season} />
              </div>
            </div>
            <Toggle
              id="home-only"
              label={`${CONFIG.club.launchSite} launches only`}
              checked={homeOnly}
              onChange={toggleHomeOnly}
            />
            <SummaryTiles
              current={summaries.current}
              previous={summaries.previous}
              previousSeason={summaries.previousSeason}
            />
            <Superlatives cards={summaries.highlights} />
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold text-gray-900">By month</h2>
              <div className="flex flex-col gap-3 sm:flex-row">
                <MonthlyChart
                  title="Flights"
                  season={season}
                  previousSeason={summaries.previousSeason}
                  months={summaries.months}
                  previous={summaries.previousMonths}
                  value={(m) => m.flights}
                  format={(v) => `${v} ${v === 1 ? "flight" : "flights"}`}
                />
                <MonthlyChart
                  title="km"
                  season={season}
                  previousSeason={summaries.previousSeason}
                  months={summaries.months}
                  previous={summaries.previousMonths}
                  value={(m) => m.scoringKm}
                  format={(v) => `${Math.round(v).toLocaleString("en-GB")} km`}
                />
              </div>
            </section>
            <BestDays days={summaries.days} />
            <section aria-labelledby="tasks" className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 id="tasks" className="text-lg font-semibold text-gray-900">
                  Tasks
                </h2>
                <p aria-hidden className="flex gap-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-cambridge-dark" />
                    Completed
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-gray-300" />
                    Not completed
                  </span>
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
                <CompletionChart
                  title="By distance"
                  bars={summaries.tasks.bands}
                />
                <CompletionChart
                  title="By shape"
                  bars={summaries.tasks.shapes}
                />
              </div>
            </section>
            <TopTasks tasks={summaries.topTasks} />
            {summaries.clubGliders.length > 0 && (
              <ClubGliders stats={summaries.clubGliders} />
            )}
            <PilotStatsTable stats={summaries.pilots} />
          </div>
        </FlightDetailsProvider>
      </PodiumsProvider>
    </PageLayout>
  );
};

export default StatsPage;
