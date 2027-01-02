# Architecture

How the app gets from the BGA Ladder's CSV to trophy results. `AGENTS.md` keeps the rules agents must follow; this is the background.

## Data Flow

1. **External API**: `api.bgaladder.net/api/getlogfilescsv/{year}/{club}` returns CSV flight data (CORS-enabled)
2. **Client fetch** (`src/lib/fetchFlights.ts`): `fetchFlights(start, end)` fetches the CSV for the year range directly from the BGA API (no backend proxy) and parses it via `parseCsv()` (`src/lib/csv.ts`) with a field spec (`src/lib/flightCsvSpec.ts`)
3. **Client**: `useFlights()` hook (SWR) calls `fetchFlights()`, filters to Gransden Lodge flights, resolves season from URL query. The app has no API routes — it's purely client-side.
4. **Evaluation**: `seasonResults()` (`src/lib/results.ts`) scores every trophy for a season via `trophyEval()` for flight trophies and `ladderEval()` for ladder trophies (`src/lib/eval.ts`), and derives podium places (`src/lib/medals.ts`)
5. **Config**: All club-specific config (club info, season, trophies) in `trophies.config.ts` at project root

## Trophy Types

- **FlightTrophy** (`type?: "flight"`): Uses a DSL of `[op, ...args]` expressions evaluated as a lodash chain. Operations: `filter`, `score`, `sort`. Each trophy's `expr` array defines its scoring pipeline. Expressions are typed (`TrophyExpr` in `src/types.ts`, with field paths derived from `Flight`), so a misspelt field, wrong comparator/value type, unit or sort order in `trophies.config.ts` is a compile error; `test/lib/trophyExpr.test.ts` pins down what is rejected.
- **LadderTrophy** (`type: "ladder"`): Groups flights by pilot or glider registration, takes top N by `crossCountryPoints`, sums scores. The Complicity Cup uses `groupBy: "registration"`, which requires at least 2 distinct pilots.
- **Summary and description**: every trophy has a one-line plain-text `summary` (home and admin pages) and a Markdown `description` (trophy page, rendered by `src/components/Markdown.tsx`). A ladder trophy's summary is its ladder's name.
- **Excluded flights**: `excludedFlights` in `trophies.config.ts` (club-wide) and a flight trophy's `exclude` map flights to a reason. Excluded flights are scored but kept out of the results, so the next-best flight counts; `evaluateTrophy` returns them as `excluded`, which the golden test records. Don't show them on any page: the whole site is public, `/admin` included.

## Season-scoped trophy history

A trophy's headline `summary`/`description`/`expr` describe the CURRENT task definition. When a trophy's task changes (e.g. its turnpoints), the OLD `summary`/`description`/`expr`/`season` are preserved as an entry in `history: TrophyVersion[]` (fields an entry leaves out come from the headline trophy), each tagged with an inclusive `untilSeason` (the last season that version applied to). `resolveTrophy` (`src/lib/results.ts`) picks the right version for a given season — the smallest `untilSeason` that is `>= season`, falling back to the headline fields if none match. Pages get a season's results from `seasonResults(season, flights)`, which scores every trophy (resolving its history) and returns each trophy's results, resolved trophy included, plus each flight's podium places; read `summary`, `description` and `expr` from those results' `trophy`, not the config object. Anything else reading them for a specific season MUST call `resolveTrophy` first. `AGENTS.md` has an example entry.
