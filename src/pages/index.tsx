import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import CONFIG from "trophies-config";
import { OwnClicks, useExpandableRow } from "../components/ExpandableRow";
import FlightLoadFailure from "../components/FlightLoadFailure";
import Loading from "../components/Loading";
import PageLayout from "../components/PageLayout";
import PageNav from "../components/PageNav";
import Season from "../components/Season";
import Stats from "../components/Stats";
import Th from "../components/Th";
import TrophySummary from "../components/TrophySummary";
import {
  contenders,
  seasonResults,
  type TrophyResults,
  winnerName,
  winnerScore,
} from "../lib/results";
import { rowKey } from "../lib/rowKeys";
import useFlights from "../lib/useFlights";
import type { Flight } from "../types";

type Evaluated = TrophyResults;

/** Where a trophy's page is, for the season. */
const trophyUrl = (evaluated: Evaluated, season: number) =>
  `/trophy/${evaluated.trophy.id}?season=${season}`;

const TrophyName = ({
  evaluated,
  season,
}: {
  evaluated: Evaluated;
  season: number;
}) => (
  <div className="min-w-0">
    {/* The name opens the trophy's page; the rest of the row folds out its
        contenders. */}
    <OwnClicks className="w-fit">
      <Link
        to={trophyUrl(evaluated, season)}
        className="font-medium text-cambridge hover:text-cambridge-dark transition-colors"
      >
        {evaluated.trophy.name}
      </Link>
    </OwnClicks>
    <div className="w-fit text-xs text-gray-400 mt-0.5">
      <TrophySummary
        summary={evaluated.trophy.summary}
        description={evaluated.trophy.description}
      />
    </div>
  </div>
);

const Winner = ({ evaluated }: { evaluated: Evaluated }) =>
  winnerName(evaluated) ?? (
    <span className="text-gray-400 italic">No qualifying flights</span>
  );

/** The link under a trophy's contenders to its full standings. */
const AllResults = ({
  evaluated,
  season,
}: {
  evaluated: Evaluated;
  season: number;
}) => (
  <Link
    to={trophyUrl(evaluated, season)}
    className="inline-flex items-center gap-1 text-sm text-cambridge hover:text-cambridge-dark transition-colors"
  >
    All results <ArrowRight size={14} aria-hidden />
  </Link>
);

/** A trophy's row state: folding out its runners-up, kept across Back. */
const useContenders = (evaluated: Evaluated, clickable?: string) => {
  const runnersUp = contenders(evaluated);
  return {
    runnersUp,
    ...useExpandableRow({
      rowKey: rowKey("contenders", evaluated.trophy.id),
      label: `Contenders for ${evaluated.trophy.name}`,
      canExpand: runnersUp.length > 0,
      chevronClassName: "mt-0.5",
      clickable,
    }),
  };
};

/** A trophy's winner, with its contenders folding out under it. */
const TrophyRows = ({
  evaluated,
  season,
}: {
  evaluated: Evaluated;
  season: number;
}) => {
  const { runnersUp, expanded, rowProps, chevron } = useContenders(evaluated);
  return (
    <>
      <tr
        onClick={rowProps.onClick}
        className={`border-b border-gray-100 align-top ${rowProps.className}`}
      >
        <td className="px-4 py-3">
          <div className="flex items-start gap-1.5">
            {chevron}
            <TrophyName evaluated={evaluated} season={season} />
          </div>
        </td>
        <td className="px-4 py-3 text-gray-700">
          <Winner evaluated={evaluated} />
        </td>
        <td className="px-4 py-3 text-right text-gray-500 whitespace-nowrap">
          {winnerScore(evaluated) ?? ""}
        </td>
      </tr>
      {expanded && (
        <>
          {runnersUp.map((c) => (
            <tr key={c.key} className="bg-gray-50 text-sm text-gray-500">
              <td />
              <td className="px-4 py-1.5 text-gray-700">
                {/* The place hangs left of the name, so the names line up
                    under the winner's. */}
                <span className="-ml-7 mr-2 inline-block w-5 text-right text-gray-400 tabular-nums">
                  {c.position}
                </span>
                {c.name}
              </td>
              <td className="px-4 py-1.5 text-right whitespace-nowrap">
                {c.score}
              </td>
            </tr>
          ))}
          <tr className="border-b border-gray-100 bg-gray-50">
            <td colSpan={3} className="px-4 pt-1 pb-2.5 text-right">
              <AllResults evaluated={evaluated} season={season} />
            </td>
          </tr>
        </>
      )}
    </>
  );
};

/** A trophy as a card, for phones, its contenders folding out in it. */
const TrophyCard = ({
  evaluated,
  season,
}: {
  evaluated: Evaluated;
  season: number;
}) => {
  // A card has no hover: a phone has no pointer to hover with.
  const { runnersUp, expanded, rowProps, chevron } = useContenders(
    evaluated,
    "cursor-pointer",
  );
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the chevron is the keyboard way in
    <li
      onClick={rowProps.onClick}
      className={`flex flex-col gap-0.5 border-t border-gray-100 px-3 py-2.5 first:border-t-0 ${rowProps.className}`}
    >
      <div className="flex items-start gap-1.5">
        {chevron}
        <TrophyName evaluated={evaluated} season={season} />
      </div>
      {/* Clear of the summary above: nearer, an iPhone's tap on the winner
          snaps to the summary's tooltip button (touch adjustment). */}
      <div className="mt-2 flex items-baseline justify-between gap-2 pl-5.5 text-sm">
        <span className="text-gray-700">
          <Winner evaluated={evaluated} />
        </span>
        <span className="text-gray-500 whitespace-nowrap">
          {winnerScore(evaluated) ?? ""}
        </span>
      </div>
      {expanded && (
        <div className="mt-1 flex flex-col gap-1 rounded bg-gray-50 px-2 py-1.5 text-sm text-gray-500">
          <ol className="flex flex-col gap-1">
            {runnersUp.map((c) => (
              <li key={c.key} className="flex items-baseline gap-2">
                <span className="w-5 shrink-0 text-right tabular-nums">
                  {c.position}
                </span>
                <span className="min-w-0 flex-1 truncate text-gray-700">
                  {c.name}
                </span>
                <span className="whitespace-nowrap">{c.score}</span>
              </li>
            ))}
          </ol>
          <OwnClicks className="self-end">
            <AllResults evaluated={evaluated} season={season} />
          </OwnClicks>
        </div>
      )}
    </li>
  );
};

const TrophyList = ({
  flights,
  allFlights,
  season,
}: {
  flights: Flight[];
  allFlights: Flight[];
  season: number;
}) => {
  const trophies = useMemo(
    () => seasonResults(season, { flights, allFlights }).trophies,
    [season, flights, allFlights],
  );

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <table className="hidden w-full table-auto border-collapse sm:table">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50">
            <Th>Trophy</Th>
            <Th>Winner</Th>
            <Th align="right">Score</Th>
          </tr>
        </thead>
        <tbody>
          {trophies.map((evaluated) => (
            <TrophyRows
              key={evaluated.trophy.id}
              evaluated={evaluated}
              season={season}
            />
          ))}
        </tbody>
      </table>
      <ul className="sm:hidden">
        {trophies.map((evaluated) => (
          <TrophyCard
            key={evaluated.trophy.id}
            evaluated={evaluated}
            season={season}
          />
        ))}
      </ul>
    </div>
  );
};

const TrophiesPage = () => {
  const state = useFlights();

  if (state.status === "error") return <FlightLoadFailure />;
  if (state.status === "loading") return <Loading />;
  const { season, flights, allFlights } = state;

  return (
    <PageLayout>
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">
            {CONFIG.club.shortName} {season} Trophies
          </h1>
          <div className="flex items-center gap-4">
            <Season season={season} />
            <PageNav current="home" season={season} />
          </div>
        </div>
        <Stats flights={flights} season={season} />
        <TrophyList flights={flights} allFlights={allFlights} season={season} />
      </div>
    </PageLayout>
  );
};

export default TrophiesPage;
