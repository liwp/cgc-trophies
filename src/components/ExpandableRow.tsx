import type { ReactNode } from "react";
import { useExpanded } from "../lib/useExpanded";
import ExpandButton, { ExpandSpacer } from "./ExpandButton";

/** The pointer and hover of a row that a click opens or closes. */
const CLICKABLE = "cursor-pointer hover:bg-gray-50 transition-colors";

/**
 * A row that folds more rows out under it, as every table in the app does:
 * a chevron at its start (a real button, for the keyboard and screen
 * readers) and a click anywhere else on the row toggling it too, kept open
 * across Back. Each table keeps its own markup and cells; spread
 * `rowProps` on the row, put `chevron` in its first cell, and render what
 * folds out while `expanded`. Controls in the row that do their own thing
 * (links, pop-up buttons) go in OwnClicks, so they don't toggle it too.
 */
export function useExpandableRow({
  rowKey: key,
  label,
  canExpand = true,
  onlyWhileCollapsed = false,
  clickable = CLICKABLE,
  chevronClassName = "",
  iconSize,
}: {
  rowKey: string;
  /** The chevron's name: what expanding reveals, e.g. "Flights of GRL-CAL". */
  label: string;
  /** False for a row with nothing to fold out: no chevron, no click. */
  canExpand?: boolean;
  /**
   * The row's own click only opens it; once open, its lines do their own
   * thing (a day's flights open their pop-ups) and the chevron closes it.
   */
  onlyWhileCollapsed?: boolean;
  /** The clickable row's classes, e.g. clickable on a phone only. */
  clickable?: string;
  /** E.g. a nudge to line the chevron up with the row's first line. */
  chevronClassName?: string;
  /** The chevron's size, for a denser table. */
  iconSize?: number;
}): {
  expanded: boolean;
  toggle: () => void;
  /** For the row element: its click and, while clickable, pointer and hover. */
  rowProps: { onClick?: () => void; className: string };
  /** The chevron, or a spacer holding its place when there's nothing to open. */
  chevron: ReactNode;
} {
  const [open, toggle] = useExpanded(key);
  const expanded = canExpand && open;
  const clicks = canExpand && !(onlyWhileCollapsed && expanded);
  return {
    expanded,
    toggle,
    rowProps: clicks
      ? { onClick: toggle, className: clickable }
      : { className: "" },
    chevron: canExpand ? (
      <ExpandButton
        expanded={expanded}
        onToggle={toggle}
        label={label}
        className={chevronClassName}
        iconSize={iconSize}
      />
    ) : (
      <ExpandSpacer iconSize={iconSize} />
    ),
  };
}

/**
 * Holds controls that do their own thing inside an expandable row (links,
 * copy buttons), so a click on them doesn't also open or close the row.
 */
export const OwnClicks = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  // biome-ignore lint/a11y/useKeyWithClickEvents: only stops clicks reaching the row
  // biome-ignore lint/a11y/noStaticElementInteractions: as above
  <div className={className} onClick={(e) => e.stopPropagation()}>
    {children}
  </div>
);
