import { useState } from "react";
import { isRowExpanded, setRowExpanded } from "./pageHistory";

/**
 * Whether a row is expanded, and a toggle for it. Saved in the history entry
 * as well as the row (see pageHistory), so Back and Forward bring back the
 * rows the reader had open (a reload keeps them too), while a fresh visit
 * starts collapsed. The row's own state shows a click at once. `key` must be
 * unique on the page, e.g. a table's name and the row's id.
 */
export const useExpanded = (key: string): [boolean, () => void] => {
  // From the live entry, not React Router's copy, which misses the toggles
  // written behind its back: a row remounted (say while flights reload)
  // would come back collapsed.
  const [expanded, setExpanded] = useState(() => isRowExpanded(key));
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    setRowExpanded(key, next);
  };
  return [expanded, toggle];
};
