import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { Fragment, type MouseEvent, useState } from "react";

import CONFIG from "trophies-config";
import records from "../../records.config";
import HeightLossWarning from "../components/HeightLossWarning";
import PageLayout from "../components/PageLayout";
import PageNav from "../components/PageNav";
import Th from "../components/Th";
import Tip from "../components/Tip";
import { flightDetailsUrl } from "../lib/links";
import {
  formatClubRecordValue,
  groupCategories,
  NO_CLAIM,
  recordHistory,
  routeTooltip,
  turnpointLabel,
  turnpointText,
  ukRecordTooltip,
} from "../lib/recordDisplay";
import { MAX_HEIGHT_LOSS_M } from "../lib/records";
import { currentSeason } from "../lib/season";
import type { ClubRecord, RecordCategory } from "../types";

/** ISO date (yyyy-mm-dd) as dd/mm/yyyy, without any timezone conversion. */
const formatDate = (iso: string) => iso.split("-").reverse().join("/");

const UkBadge = ({ category }: { category: RecordCategory }) => {
  const tip = ukRecordTooltip(category);
  if (!tip) return null;
  const colour =
    category.ukRecord?.status === "current" ? "bg-blue-800" : "bg-gray-400";
  return (
    <Tip
      tip={tip}
      className={`rounded px-1 text-[10px] leading-4 font-bold text-white ${colour}`}
    >
      UK
    </Tip>
  );
};

/** The task code with its UK badge, centred on the code's text. */
/**
 * A category's short code with its full name in a tooltip, or with `full`, the
 * full name as plain text. The phone cards use `full`: iOS Safari moves a tap
 * near a small button onto it, so a code button would catch taps meant for
 * the card.
 */
const TaskCode = ({
  category,
  full = false,
}: {
  category: RecordCategory;
  full?: boolean;
}) => (
  <span className="inline-flex items-center gap-1.5">
    {/* A code that spells out its full name needs no tooltip */}
    {full || category.code === category.label ? (
      <span className="font-semibold text-gray-900">
        {full ? category.label : category.code}
      </span>
    ) : (
      <Tip tip={category.label} className="font-semibold text-gray-900">
        {category.code}
      </Tip>
    )}
    <UkBadge category={category} />
  </span>
);

/** A route's turnpoint codes, with their names in one tooltip. */
const Route = ({ record }: { record: ClubRecord }) => (
  <Tip tip={routeTooltip(record.turnpoints)}>
    {record.turnpoints.map((tp, i) => {
      const label = turnpointLabel(tp);
      return (
        <Fragment key={label.code}>
          {i > 0 && " – "}
          <span className={label.removed === undefined ? "" : "text-gray-400"}>
            {turnpointText(label)}
          </span>
        </Fragment>
      );
    })}
  </Tip>
);

const RecordValue = ({
  category,
  record,
}: {
  category: RecordCategory;
  record: ClubRecord;
}) => {
  const value = formatClubRecordValue(category.rule, record);
  if (!record.flightId) return <span>{value}</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <a
        href={flightDetailsUrl(record.flightId)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-cambridge hover:text-cambridge-dark transition-colors"
      >
        {value} <ExternalLink size={12} />
      </a>
      {/* Speed records must stay within the height-loss limit, which the
          ladder's reported figure can understate */}
      {category.rule.kind === "speed" && (
        <HeightLossWarning
          flightId={record.flightId}
          reportedHeightLoss={MAX_HEIGHT_LOSS_M}
          comparedTo="limit"
        />
      )}
    </span>
  );
};

/**
 * Click handling for a record with history: a click anywhere on it toggles
 * the history, except on a link or button, which do their own thing.
 * Keyboard users have the HistoryToggle button.
 */
const toggleOnClick = (hasHistory: boolean, toggle: () => void) =>
  hasHistory
    ? {
        onClick: (e: MouseEvent) => {
          if ((e.target as Element).closest("a, button")) return;
          toggle();
        },
        className: "cursor-pointer",
      }
    : { onClick: undefined, className: "" };

const HistoryToggle = ({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) => (
  <button
    type="button"
    aria-expanded={open}
    aria-label={open ? "Hide earlier records" : "Show earlier records"}
    onClick={onToggle}
    className="cursor-pointer text-gray-400 hover:text-gray-600"
  >
    {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
  </button>
);

const History = ({ category }: { category: RecordCategory }) => (
  <ul
    aria-label={`Earlier ${category.code} records`}
    className="flex flex-col gap-1 text-xs text-gray-500 sm:text-sm"
  >
    {recordHistory(category).map((r) => (
      <li key={r.date}>
        {formatDate(r.date)} · {r.pilot} ·{" "}
        <RecordValue category={category} record={r} />
        {/* Left out on a phone, where it would wrap the line */}
        <span className="hidden sm:inline"> · {r.glider}</span>
      </li>
    ))}
  </ul>
);

const RecordRow = ({ category }: { category: RecordCategory }) => {
  const [open, setOpen] = useState(false);
  const { record } = category;
  const hasHistory = category.superseded.length > 0;
  const click = toggleOnClick(hasHistory, () => setOpen((o) => !o));
  return (
    <>
      <tr
        onClick={click.onClick}
        className={`border-t border-gray-100 align-top ${click.className}`}
      >
        <td className="py-3 pl-3">
          {hasHistory && (
            <HistoryToggle open={open} onToggle={() => setOpen((o) => !o)} />
          )}
        </td>
        <td className="px-4 py-3">
          <TaskCode category={category} />
          {record && record.turnpoints.length > 0 && (
            <div className="text-xs text-gray-500 whitespace-nowrap">
              <Route record={record} />
            </div>
          )}
        </td>
        <td className="px-4 py-3">
          {record && (
            <>
              <div className="font-medium text-gray-900">{record.pilot}</div>
              <div className="text-xs text-gray-500">{record.glider}</div>
            </>
          )}
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          {record ? (
            <>
              <div className="font-semibold">
                <RecordValue category={category} record={record} />
              </div>
              <div className="text-xs text-gray-500">
                {formatDate(record.date)}
              </div>
            </>
          ) : (
            <span className="text-gray-500">{NO_CLAIM}</span>
          )}
        </td>
      </tr>
      {open && (
        <tr>
          <td />
          <td colSpan={3} className="px-4 pb-3">
            <History category={category} />
          </td>
        </tr>
      )}
    </>
  );
};

const RecordCard = ({ category }: { category: RecordCategory }) => {
  const [open, setOpen] = useState(false);
  const { record } = category;
  const hasHistory = category.superseded.length > 0;
  const click = toggleOnClick(hasHistory, () => setOpen((o) => !o));
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: HistoryToggle is the keyboard control
    <li
      onClick={click.onClick}
      className={`flex flex-col gap-0.5 border-t border-gray-100 px-3 py-2.5 first:border-t-0 ${click.className}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <TaskCode category={category} full />
        {record ? (
          <span className="font-semibold whitespace-nowrap">
            <RecordValue category={category} record={record} />
          </span>
        ) : (
          <span className="text-sm text-gray-500">{NO_CLAIM}</span>
        )}
      </div>
      {record && (
        <>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-gray-900">{record.pilot}</span>
            <span className="text-xs text-gray-500">
              {formatDate(record.date)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
            <span>
              {record.turnpoints.length > 0 && (
                <>
                  <Route record={record} /> ·{" "}
                </>
              )}
              {record.glider}
            </span>
            {hasHistory && (
              <HistoryToggle open={open} onToggle={() => setOpen((o) => !o)} />
            )}
          </div>
        </>
      )}
      {open && (
        <div className="pt-1">
          <History category={category} />
        </div>
      )}
    </li>
  );
};

const RecordGroup = ({
  heading,
  categories,
}: {
  heading: string;
  categories: RecordCategory[];
}) => (
  <section className="flex flex-col gap-2">
    <h2 className="text-lg font-semibold text-gray-800">{heading}</h2>
    <div className="rounded-xl border border-gray-200 bg-white">
      <table className="hidden w-full table-fixed border-collapse sm:table">
        <thead>
          <tr className="bg-gray-50">
            <th className="w-8 rounded-tl-xl" />
            <Th compact width="w-[38%]">
              Task
            </Th>
            <Th compact width="w-[30%]">
              Pilot
            </Th>
            <Th compact>Record</Th>
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <RecordRow key={category.id} category={category} />
          ))}
        </tbody>
      </table>
      <ul className="sm:hidden">
        {categories.map((category) => (
          <RecordCard key={category.id} category={category} />
        ))}
      </ul>
    </div>
  </section>
);

const RecordsPage = () => (
  <PageLayout>
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">
          {CONFIG.club.shortName} Club Records
        </h1>
        <div className="flex items-center gap-4">
          <PageNav current="records" season={currentSeason()} />
        </div>
      </div>
      {groupCategories(records).map(({ heading, categories }) => (
        <RecordGroup key={heading} heading={heading} categories={categories} />
      ))}
      <p className="text-sm text-gray-500">
        Records are for flights launched from Gransden Lodge and flown under BGA
        Ladder rules. Speeds are actual (not handicapped).
      </p>
      <p className="text-sm text-gray-500">
        <span className="font-semibold">Note:</span> Earlier records, shown when
        you expand a record, are for information only and may not be accurate.
        Those before 2007 come from the club's 2023 records document. Later ones
        were worked out from BGA Ladder flights using the record rules, and
        weren't necessarily claimed or approved as club records at the time.
      </p>
    </div>
  </PageLayout>
);

export default RecordsPage;
