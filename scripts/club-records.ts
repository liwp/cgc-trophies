#!/usr/bin/env bun
/**
 * List ladder flights that would beat the club records in records.config.ts.
 *
 * Only eligible flights count (club's own, launched at its site, declared and
 * completed, and not in excludedRecordFlights) and speeds are actual speeds. Flights are walked in date order
 * under the FAI SC3 rules: a new record must beat the standing one by 1 km or
 * 1 km/h, triangles need FAI geometry, and speed flights must stay within the
 * 1000 m height-loss limit. Height records are never derived from ladder data.
 * The ladder's reported height loss can understate the real one, so each speed
 * candidate's is also computed from its IGC file and flagged if over the limit.
 * Prints each candidate (later ones supersede earlier ones in a category), for
 * a human to approve; it never edits records.config.ts. Excluded flights that
 * would have been candidates are listed first, with why.
 *
 * Seasons from `checkedThroughSeason` in records.config.ts onwards are
 * fetched; earlier ones were reviewed when the records were last updated.
 *
 * Usage: bun run scripts/club-records.ts [lastSeason]
 */
import CONFIG from "trophies-config";
import records, {
  checkedThroughSeason,
  excludedRecordFlights,
} from "../records.config";
import { parseCsv } from "../src/lib/csv";
import { SPEC } from "../src/lib/flightCsvSpec";
import { shouldWarnHeightLoss } from "../src/lib/heightLoss";
import { computeHeightLoss, parseIgc } from "../src/lib/igc";
import { flightDetailsUrl, igcFileUrl } from "../src/lib/links";
import {
  excludedCandidates,
  findCandidates,
  MAX_HEIGHT_LOSS_M,
} from "../src/lib/records";
import type { Flight } from "../src/types";

const URL = "https://api.bgaladder.net/api/getlogfilescsv";

const lastSeason = Number(process.argv[2] ?? new Date().getFullYear());

async function flightsFor(year: number): Promise<Flight[]> {
  const res = await fetch(`${URL}/${year}/${CONFIG.club.code}`);
  if (!res.ok) throw new Error(`Failed to fetch ${year}: ${res.status}`);
  return parseCsv(SPEC, await res.text());
}

/** The height loss computed from a flight's IGC file, as a line to print. */
async function heightLossLine(flight: Flight): Promise<string> {
  const res = await fetch(igcFileUrl(flight.id));
  const result = res.ok ? computeHeightLoss(parseIgc(await res.text())) : null;
  if (!result) return "  Height loss: could not compute from the IGC file";
  const computed = Math.round(result.heightLoss);
  const flag = shouldWarnHeightLoss(result.heightLoss, MAX_HEIGHT_LOSS_M)
    ? ` — OVER THE ${MAX_HEIGHT_LOSS_M} m LIMIT, check in the IGC viewer`
    : "";
  return `  Height loss: ${computed} m computed (reported: ${flight.task.heightLoss} m)${flag}`;
}

async function main() {
  const flights: Flight[] = [];
  for (let year = checkedThroughSeason; year <= lastSeason; year++) {
    flights.push(...(await flightsFor(year)));
  }

  const skipped = excludedCandidates(records, flights, excludedRecordFlights);
  if (skipped.length > 0) {
    console.log("Excluded (excludedRecordFlights in records.config.ts):");
    for (const { category, flight, value, reason } of skipped)
      console.log(
        `  ${category.label}: ${value.toFixed(1)}, ${flight.pilot}, ${flight.date.toISOString().slice(0, 10)} — ${reason}\n    ${flightDetailsUrl(flight.id)}`,
      );
    console.log("");
  }

  const candidates = findCandidates(records, flights, excludedRecordFlights);
  if (candidates.length === 0) {
    console.log("No candidate records.");
    return;
  }
  const blocks = await Promise.all(
    candidates.map(async ({ category, flight, value, beats }) => {
      return [
        `${category.label}: ${value.toFixed(1)} (${beats === undefined ? "no record yet" : `beats: ${beats.toFixed(1)}`})`,
        `  ${flight.pilot}, ${flight.date.toISOString().slice(0, 10)}, ${flight.glider.type}, ${flight.task.scoringDistanceKm.toFixed(1)} km`,
        ...(category.rule.kind === "speed"
          ? [await heightLossLine(flight)]
          : []),
        `  ${flightDetailsUrl(flight.id)}`,
      ].join("\n");
    }),
  );
  console.log(blocks.join("\n\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
