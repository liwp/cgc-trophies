import { useMemo, useState } from "react";
import CONFIG from "trophies-config";
import CopyButton from "../components/CopyButton";
import ExcludedFlights from "../components/ExcludedFlights";
import { OwnClicks, useExpandableRow } from "../components/ExpandableRow";
import FlightLinks from "../components/FlightLinks";
import FlightLoadFailure from "../components/FlightLoadFailure";
import HeightLossCheck from "../components/HeightLossCheck";
import HeightLossWarning from "../components/HeightLossWarning";
import Loading from "../components/Loading";
import MissingLadderFlights from "../components/MissingLadderFlights";
import PageLayout from "../components/PageLayout";
import PageNav from "../components/PageNav";
import Season from "../components/Season";
import Stats from "../components/Stats";
import Th from "../components/Th";
import TrophySummary from "../components/TrophySummary";
import { formatDate } from "../lib/formatDate";
import { missingLadderFlights } from "../lib/missingLadderFlights";
import {
  formatScore,
  seasonResults,
  type TrophyResults,
  winnerFlights,
  winnerName,
  winnerScore,
} from "../lib/results";
import { rowKey } from "../lib/rowKeys";
import {
  flightCopyData,
  formatPilotName,
  ladderCopyData,
} from "../lib/trophyCopyData";
import useFlights from "../lib/useFlights";
import type { Flight, LadderResult, ScoredFlight } from "../types";

const FlightResultEntry = ({
  result,
  rank,
}: {
  result: ScoredFlight;
  rank: number;
}) => {
  const { date, id, pilot, score, task } = result;
  const tps = [task.start, ...task.turnpoints, task.finish].join(" - ");
  const scoreDisplay = formatScore(score);

  return (
    <tr
      className={
        rank === 1 ? "bg-cambridge-light" : "hover:bg-gray-50 transition-colors"
      }
    >
      <td className="px-4 py-2 text-gray-500 text-sm">{rank}</td>
      <td className="px-4 py-2 text-gray-700">{formatPilotName(pilot)}</td>
      <td className="px-4 py-2 text-gray-700">{scoreDisplay}</td>
      <td className="px-4 py-2 text-gray-500 text-sm">{formatDate(date)}</td>
      <td className="px-4 py-2 text-gray-500 text-sm">{tps}</td>
      <td className="px-4 py-2">
        <div className="inline-flex items-center gap-1">
          <FlightLinks flightId={id} iconSize={14} />
          <HeightLossCheck
            flightId={id}
            reportedHeightLoss={task.heightLoss}
            auto={rank === 1}
          />
          <CopyButton data={flightCopyData(result)} />
        </div>
      </td>
    </tr>
  );
};

const LadderFlightRow = ({
  flight,
  isWinner,
}: {
  flight: Flight;
  isWinner: boolean;
}) => (
  <tr className="bg-gray-50">
    <td className="px-4 py-1.5" />
    <td className="px-4 py-1.5 text-gray-500 text-sm pl-10">
      {formatPilotName(flight.pilot)}
    </td>
    <td className="px-4 py-1.5 text-gray-500 text-sm">
      {formatScore({ value: flight.task.crossCountryPoints, unit: "pts" })}
    </td>
    <td className="px-4 py-1.5 text-gray-500 text-sm">
      {formatDate(flight.date)}
    </td>
    <td className="px-4 py-1.5" />
    <td className="px-4 py-1.5">
      <div className="inline-flex items-center gap-1">
        <FlightLinks flightId={flight.id} iconSize={14} inline />
        <HeightLossCheck
          flightId={flight.id}
          reportedHeightLoss={flight.task.heightLoss}
          auto={isWinner}
        />
      </div>
    </td>
  </tr>
);

const LadderResultEntry = ({
  trophyId,
  result,
  rank,
  isSyndicate,
}: {
  /** Every trophy is on this page, so a pilot's row is per trophy. */
  trophyId: string;
  result: LadderResult;
  rank: number;
  isSyndicate: boolean;
}) => {
  const { expanded, rowProps, chevron } = useExpandableRow({
    rowKey: rowKey("admin", `${trophyId}:${result.key}`),
    label: `Flights for ${isSyndicate ? result.key : formatPilotName(result.key)}`,
    // The winner's highlight stays put under the pointer.
    clickable: `cursor-pointer transition-colors ${rank === 1 ? "" : "hover:bg-gray-50"}`,
    iconSize: 14,
  });

  return (
    <>
      <tr
        onClick={rowProps.onClick}
        className={`${rowProps.className} ${rank === 1 ? "bg-cambridge-light" : ""}`}
      >
        <td className="px-4 py-2 text-gray-500 text-sm">
          <div className="flex items-center gap-1.5">
            {chevron}
            {rank}
          </div>
        </td>
        <td className="px-4 py-2 text-gray-700">
          <div className="inline-flex items-center gap-1">
            {isSyndicate
              ? `${result.key} (${result.pilots.map(formatPilotName).join(", ")})`
              : formatPilotName(result.key)}
            {rank === 1 && (
              <OwnClicks className="inline-flex items-center gap-1">
                {result.flights.map((f) => (
                  <HeightLossWarning
                    key={f.id}
                    flightId={f.id}
                    reportedHeightLoss={f.task.heightLoss}
                  />
                ))}
              </OwnClicks>
            )}
          </div>
        </td>
        <td className="px-4 py-2 text-gray-700">
          {formatScore({ value: result.totalScore, unit: "pts" })}
        </td>
        <td className="px-4 py-2 text-gray-500 text-sm">
          {result.flights.length} flights
        </td>
        <td className="px-4 py-2" />
        <td className="px-4 py-2">
          <div className="inline-flex items-center gap-1">
            <CopyButton
              data={ladderCopyData(
                result,
                isSyndicate ? "registration" : "pilot",
              )}
            />
          </div>
        </td>
      </tr>
      {expanded &&
        result.flights.map((flight) => (
          <LadderFlightRow
            key={flight.id}
            flight={flight}
            isWinner={rank === 1}
          />
        ))}
    </>
  );
};

const TrophySection = ({
  evaluated,
  allFlights,
  anyClubFlights,
  season,
}: {
  evaluated: TrophyResults;
  allFlights: Flight[];
  anyClubFlights: Flight[];
  season: number;
}) => {
  const [showAll, setShowAll] = useState(false);
  const { trophy } = evaluated;
  // Pilots on an eligibility-restricted club ladder (e.g. novices on
  // Fastrackers) sometimes forget to enter their flights on it.
  const missing = useMemo(
    () =>
      trophy.type === "ladder" &&
      trophy.excludePilotsWithMilestone &&
      trophy.ladderKey !== "open"
        ? missingLadderFlights(
            CONFIG.season,
            season,
            { allFlights, anyClubFlights },
            trophy,
            CONFIG.pilotMilestones,
            CONFIG.excludedFlights,
          )
        : [],
    [trophy, season, allFlights, anyClubFlights],
  );
  const isLadder = evaluated.type === "ladder";
  const isSyndicate =
    evaluated.type === "ladder" && evaluated.trophy.groupBy === "registration";
  const { results } = evaluated;

  const name = winnerName(evaluated);
  const winnerLabel = name
    ? `${name} — ${winnerScore(evaluated)}`
    : "No qualifying flights";

  return (
    <div id={`trophy-${trophy.id}`} className="scroll-mt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 mb-2">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold text-gray-900">{trophy.name}</h3>
          {winnerFlights(evaluated).map((f) => (
            <HeightLossWarning
              key={f.id}
              flightId={f.id}
              reportedHeightLoss={f.task.heightLoss}
            />
          ))}
        </div>
        <span className="text-sm text-gray-500">{winnerLabel}</span>
      </div>
      <div className="text-sm text-gray-400 mb-3">
        <TrophySummary
          summary={trophy.summary}
          description={trophy.description}
        />
      </div>

      {results.length > 0 && (
        <>
          <button
            type="button"
            className="text-sm text-cambridge hover:text-cambridge-dark transition-colors mb-2"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? "Hide results" : `Show all results (${results.length})`}
          </button>

          {showAll && (
            <div className="rounded-lg border border-gray-200 bg-white overflow-x-auto">
              <table className="w-full table-auto border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <Th compact>#</Th>
                    <Th compact>
                      {isLadder
                        ? isSyndicate
                          ? "Glider / Pilots"
                          : "Pilot"
                        : "Pilot"}
                    </Th>
                    <Th compact>Score</Th>
                    <Th compact>{isLadder ? "Flights" : "Date"}</Th>
                    {!isLadder && <Th compact>Task</Th>}
                    <Th compact />
                  </tr>
                </thead>
                <tbody>
                  {evaluated.type === "ladder"
                    ? evaluated.results.map((r, i) => (
                        <LadderResultEntry
                          key={r.key}
                          trophyId={evaluated.trophy.id}
                          result={r}
                          rank={i + 1}
                          isSyndicate={isSyndicate}
                        />
                      ))
                    : evaluated.results.map((r, i) => (
                        <FlightResultEntry key={r.id} result={r} rank={i + 1} />
                      ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {evaluated.excluded.length > 0 && (
        <div className="mt-3">
          <ExcludedFlights flights={evaluated.excluded} compact />
        </div>
      )}

      {missing.length > 0 && (
        <div className="mt-3">
          <MissingLadderFlights
            missing={missing}
            ladderName={trophy.name}
            clubName={CONFIG.club.name}
          />
        </div>
      )}
    </div>
  );
};

const AdminPage = () => {
  const state = useFlights();

  if (state.status === "error") return <FlightLoadFailure />;
  if (state.status === "loading") return <Loading />;
  const { season, flights, allFlights, anyClubFlights } = state;
  // Scored here, not in each section, so "Show all" toggles and row expands
  // don't re-score.
  const results = seasonResults(season, { flights, allFlights });

  return (
    <PageLayout>
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">
            {CONFIG.club.shortName} {season} Trophies — Admin
          </h1>
          <div className="flex items-center gap-4">
            <Season season={season} />
            <PageNav current="admin" season={season} />
          </div>
        </div>

        <Stats flights={flights} season={season} />

        <nav className="flex flex-wrap gap-2">
          {CONFIG.trophies.map((t) => (
            <a
              key={t.id}
              href={`#trophy-${t.id}`}
              className="text-xs px-2 py-1 rounded-full border border-gray-200 text-gray-500 hover:text-cambridge hover:border-cambridge transition-colors"
            >
              {t.name}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-10">
          {results.trophies.map((evaluated) => (
            <TrophySection
              key={evaluated.trophy.id}
              evaluated={evaluated}
              allFlights={allFlights}
              anyClubFlights={anyClubFlights}
              season={season}
            />
          ))}
        </div>
      </div>
    </PageLayout>
  );
};

export default AdminPage;
