import type { ReactNode } from "react";
import { formatDate } from "../lib/formatDate";
import {
  type OtherFlight,
  pilotStandings,
  type Standing,
} from "../lib/positions";
import { formatScore } from "../lib/results";
import { flightCopyData, formatPilotName } from "../lib/trophyCopyData";
import TURNPOINTS from "../lib/turnpoints";
import { useExpanded } from "../lib/useExpanded";
import type { ScoredFlight } from "../types";
import CopyButton from "./CopyButton";
import ExpandButton from "./ExpandButton";
import FlightLinks from "./FlightLinks";
import HeightLossWarning from "./HeightLossWarning";
import Th from "./Th";
import Tooltip from "./Tooltip";

const Task = ({
  task,
}: {
  task: { start: string; turnpoints: string[]; finish: string };
}) => {
  const tps = [task.start, ...task.turnpoints, task.finish];
  const fullNames = tps.map((tp) => TURNPOINTS[tp]?.name || tp).join(" – ");

  return (
    <Tooltip text={fullNames}>
      <span>{tps.join(" – ")}</span>
    </Tooltip>
  );
};

/** 1st, 2nd, 3rd, 4th… 11th, 12th, 13th, 21st. */
const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
};

/**
 * Where a pilot's other flight would finish if it were their best: bracketed
 * and muted, as it's a what-if, not a standing.
 */
const WouldBe = ({ other }: { other: OtherFlight }) => (
  <span
    className="tabular-nums"
    title={`Would be ${ordinal(other.wouldBe)} as the pilot's best`}
  >
    <span aria-hidden>({other.wouldBe})</span>
    <span className="sr-only">
      would be {ordinal(other.wouldBe)} as the pilot's best
    </span>
  </span>
);

/** The flight's links, and for a winner its copy button and height check. */
const Links = ({
  flight,
  winner,
}: {
  flight: ScoredFlight;
  winner: boolean;
}) => (
  // A link or button here does its own thing, not fold the row too.
  // biome-ignore lint/a11y/useKeyWithClickEvents: only stops clicks reaching the row
  // biome-ignore lint/a11y/noStaticElementInteractions: as above
  <div
    className="inline-flex items-center gap-1"
    onClick={(e) => e.stopPropagation()}
  >
    <FlightLinks flightId={flight.id} />
    {winner && <CopyButton data={flightCopyData(flight)} />}
    {winner && (
      <HeightLossWarning
        flightId={flight.id}
        reportedHeightLoss={flight.task.heightLoss}
      />
    )}
  </div>
);

/** A pilot's count of other flights, beside their name. */
const More = ({ count }: { count: number }) =>
  count > 0 ? (
    <span className="ml-1.5 text-xs text-gray-400 tabular-nums">+{count}</span>
  ) : null;

/**
 * A row's place and, when the pilot has other flights, the chevron that
 * folds them out.
 */
const Rank = ({
  standing,
  expanded,
  toggle,
}: {
  standing: Standing;
  expanded: boolean;
  toggle: () => void;
}) => (
  <span className="flex items-center gap-1.5 tabular-nums">
    {standing.others.length > 0 ? (
      <ExpandButton
        expanded={expanded}
        onToggle={toggle}
        label={`Other flights by ${formatPilotName(standing.best.pilot)}`}
      />
    ) : (
      <span className="w-4 shrink-0" />
    )}
    {standing.position}
  </span>
);

// A little tighter than the ladder table, so tasks fit on one line.
const cell = "px-3 py-3";

/** A pilot's standing: their best flight, and their other flights folded under it. */
const StandingRows = ({ standing }: { standing: Standing }) => {
  const { best, position, others } = standing;
  const [expanded, toggle] = useExpanded(`result:${best.pilot}`);
  const winner = position === 1;
  const expandable = others.length > 0;
  return (
    <>
      <tr
        className={`${winner ? "bg-cambridge-light" : ""} ${
          expandable ? "cursor-pointer hover:bg-gray-50 transition-colors" : ""
        }`}
        onClick={expandable ? toggle : undefined}
      >
        <td className={`${cell} text-gray-500`}>
          <Rank standing={standing} expanded={expanded} toggle={toggle} />
        </td>
        <td className={`${cell} text-gray-700`}>
          {formatPilotName(best.pilot)}
          <More count={others.length} />
        </td>
        <td className={`${cell} whitespace-nowrap text-gray-500`}>
          {formatDate(best.date)}
        </td>
        <td className={`${cell} whitespace-nowrap text-gray-700`}>
          {formatScore(best.score)}
        </td>
        {/* One line, so rows stay one line; the table scrolls if it must. */}
        <td className={`${cell} whitespace-nowrap text-gray-500`}>
          <Task task={best.task} />
        </td>
        <td className={cell}>
          <Links flight={best} winner={winner} />
        </td>
      </tr>
      {expanded &&
        others.map((other) => (
          <tr key={other.flight.id} className="bg-gray-50 text-gray-400">
            {/* Under the numbers above: padding, chevron and gap. */}
            <td className={`${cell} pl-8.5`}>
              <WouldBe other={other} />
            </td>
            <td className={cell}>
              <span className="sr-only">
                {formatPilotName(other.flight.pilot)}
              </span>
            </td>
            <td className={`${cell} whitespace-nowrap`}>
              {formatDate(other.flight.date)}
            </td>
            <td className={`${cell} whitespace-nowrap`}>
              {formatScore(other.flight.score)}
            </td>
            <td className={`${cell} whitespace-nowrap`}>
              <Task task={other.flight.task} />
            </td>
            <td className={cell}>
              <Links flight={other.flight} winner={false} />
            </td>
          </tr>
        ))}
    </>
  );
};

/** A flight as a card's lines, for phones. */
const CardLines = ({
  flight,
  name,
  winner,
}: {
  flight: ScoredFlight;
  name: ReactNode;
  winner: boolean;
}) => (
  <>
    <div className="flex items-baseline justify-between gap-2">
      <span className="min-w-0">{name}</span>
      <span className="font-semibold whitespace-nowrap">
        {formatScore(flight.score)}
      </span>
    </div>
    <div className="text-xs">
      <Task task={flight.task} />
    </div>
    <div className="flex items-center justify-between gap-2 text-xs">
      {formatDate(flight.date)}
      <Links flight={flight} winner={winner} />
    </div>
  </>
);

/** A pilot's standing as cards, for phones. */
const StandingCards = ({ standing }: { standing: Standing }) => {
  const { best, position, others } = standing;
  const [expanded, toggle] = useExpanded(`result:${best.pilot}`);
  const winner = position === 1;
  const expandable = others.length > 0;
  return (
    <>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the chevron is the keyboard way in */}
      <li
        className={`flex flex-col gap-0.5 border-t border-gray-100 px-3 py-2.5 text-gray-500 ${
          winner ? "bg-cambridge-light" : ""
        } ${expandable ? "cursor-pointer" : ""}`}
        onClick={expandable ? toggle : undefined}
      >
        <CardLines
          flight={best}
          winner={winner}
          name={
            <span className="flex items-baseline gap-1.5 text-gray-900">
              <Rank standing={standing} expanded={expanded} toggle={toggle} />
              <span className="truncate">{formatPilotName(best.pilot)}</span>
              <More count={others.length} />
            </span>
          }
        />
      </li>
      {expanded &&
        others.map((other) => (
          <li
            key={other.flight.id}
            className="flex flex-col gap-0.5 border-t border-gray-100 bg-gray-50 py-2.5 pr-3 pl-9 text-gray-400"
          >
            <CardLines
              flight={other.flight}
              winner={false}
              name={
                <span className="flex items-baseline gap-1.5">
                  <WouldBe other={other} />
                  <span className="sr-only">
                    {formatPilotName(other.flight.pilot)}
                  </span>
                </span>
              }
            />
          </li>
        ))}
    </>
  );
};

/**
 * A flight trophy's results as pilot standings: each pilot's best flight,
 * numbered (ties share a place), with their other flights folding out under
 * it, each showing where it would finish as their best.
 */
const ResultsList = ({ results }: { results: ScoredFlight[] }) => {
  const standings = pilotStandings(results);

  if (standings.length === 0) {
    return (
      <div className="py-8 text-center text-gray-400 italic">
        No qualifying flights
      </div>
    );
  }

  return (
    <div>
      <div className="hidden overflow-x-auto sm:block">
        {/* Fixed columns, sized to the widest content in the data, so opening a
            pilot's flights never moves them; Pilot takes the rest. Below its
            minimum width the card scrolls rather than rows wrapping. */}
        <table className="w-full min-w-[59rem] table-fixed border-collapse">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              {/* Room for a folded-out "(123)". */}
              <Th tight width="w-24">
                Rank
              </Th>
              <Th tight>Pilot</Th>
              <Th tight width="w-28">
                Date
              </Th>
              <Th tight width="w-28">
                Score
              </Th>
              <Th tight width="w-84">
                Task
              </Th>
              <Th tight width="w-24">
                Links
              </Th>
            </tr>
          </thead>
          <tbody>
            {standings.map((standing) => (
              <StandingRows key={standing.best.id} standing={standing} />
            ))}
          </tbody>
        </table>
      </div>
      <ul className="sm:hidden">
        {standings.map((standing) => (
          <StandingCards key={standing.best.id} standing={standing} />
        ))}
      </ul>
    </div>
  );
};

export default ResultsList;
