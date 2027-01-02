import type { TrophiesConfig } from "./src/types";

// =============================================================================
// TROPHIES CONFIGURATION
// =============================================================================
//
// This file is the single source of truth for all club-specific configuration.
// To adapt this app for a different gliding club, edit the values below.
//
// STRUCTURE
// ---------
//
// club:
//   name        — Full club name, displayed in headers and metadata.
//   shortName   — Short abbreviation used in page titles (e.g. "CGC 2025 Trophies").
//   code        — The club's identifier on the BGA Ladder API. This is the code
//                  used in the URL: api.bgaladder.net/api/getlogfilescsv/{year}/{code}
//                  Find your club's code at https://bgaladder.net.
//   launchSite  — The launch site name as it appears in BGA Ladder flight data.
//                  Used to filter flights to only those launched from this site.
//
// season:
//   The default competition season date range. Most trophies use the calendar
//   year (Jan 1 – Dec 31). Individual trophies can override this with their own
//   season (e.g. the Kelman Clock runs from Oct 1 to the day before the clocks
//   go forward). A date is {month, day}, where day is a day of the month or
//   "lastSunday", optionally shifted by offsetDays (e.g. -1 for the day before).
//
// pilotMilestones:
//   Maps milestone names (e.g. "300km", "500km") to pilot → year records.
//   Year is the season the pilot achieved the milestone. Use 0 as a sentinel
//   for "always ineligible" (milestone achieved before tracking began).
//   Trophies reference milestones via excludePilotsWithMilestone: a pilot
//   is excluded if their milestone year < the current season (or year === 0).
//
// excludedFlights:
//   {flightId: "reason"} map of flights the committee has rejected that still
//   count on the BGA Ladder. They are excluded from every trophy, so the
//   next-best flight counts instead. No page lists them, but this file and the
//   site's JavaScript are public, so keep the reason fit for anyone to read.
//   Include the season in the reason.
//
// clubGliders:
//   The club's own gliders, for the stats page's club glider table. A flight
//   counts for a glider when its registration is the glider's registration or
//   competition number (ignoring case) and its glider type matches `type`, a
//   case-insensitive regex (pilots enter either; `type` keeps out a private
//   glider entered with the same competition number). Registrations checked on
//   G-INFO, owner Cambridge Gliding Club Ltd, 2026-10-29.
//
// trophies:
//   An array of trophy definitions. There are two types:
//
//   LADDER TROPHIES (type: "ladder")
//     Aggregate the best N flights by cross-country points from a specific BGA
//     ladder. Grouped by pilot or by glider registration (for syndicate trophies).
//     Fields:
//       id        — Unique trophy identifier, used in URLs.
//       name      — Display name of the trophy.
//       description — Explains the trophy's criteria.
//       ladderKey — Which BGA ladder to score from (e.g. "open", "weekend",
//                    "local1"–"local5"). These correspond to the ladder names
//                    in the BGA flight data.
//       groupBy   — "pilot" groups flights by pilot name.
//                    "registration" groups by glider registration and requires
//                    at least 2 different pilots to have flown that glider.
//       topN      — How many top flights to sum for the total score.
//       gliderFilter — Optional array of case-insensitive regex patterns tested
//                    against flight.glider.type. Only flights matching at least
//                    one pattern are included (e.g. ["asw\\s*19", "pegase"]).
//
//   FLIGHT TROPHIES (type: "flight" or omitted)
//     Score individual flights using a DSL of filter/score/sort expressions,
//     evaluated as a lodash chain. Each trophy's `expr` array is a pipeline.
//     Expressions are type-checked (TrophyExpr in src/types.ts): fields must
//     be real Flight paths and comparators/values/units must fit the field.
//
//       ["filter", field, comparator, value]
//         Keeps flights where field <comparator> value is true.
//         Comparators: "=" (equals), "<=" (less/equal), ">" (greater than),
//         "<=>" (array equality in either direction, for reversible routes
//         like BUG-MEN or MEN-BUG).
//         If comparator and value are omitted, filters where field is truthy.
//
//       ["score", field, unit]
//         Sets each flight's score to the value of field, labelled with unit
//         ("km", "kph" or "pts"), and ranks flights best-first (highest score
//         first).
//
//       ["sort", field, order]
//         Sorts by field in the given order ("asc" or "desc").
//
//     Additional fields:
//       season    — Optional override of the default season date range.
//       exclude   — {flightId: "reason"} map of flights to exclude (e.g.
//                    pilots who don't qualify for a novice trophy).
//       include   — {flightId: "reason"} map of flights to force-include
//                    (e.g. flights with an extra navigational turnpoint that
//                    would otherwise be filtered out).
//       img       — Optional array of image URLs for the trophy.
//
// =============================================================================

const config: TrophiesConfig = {
  club: {
    name: "Cambridge Gliding Centre",
    shortName: "CGC",
    code: "CAM",
    launchSite: "Gransden Lodge",
  },
  season: {
    start: {
      month: 1,
      day: 1,
    },
    end: {
      month: 12,
      day: 31,
    },
  },
  pilotMilestones: {
    // Each pilot's first season with a declared, completed task of at least
    // 300 / 500 km, from the club's BGA Ladder data (2007 onwards). Regenerate
    // with `bun run scripts/pilot-milestones.ts`. 0 means achieved before the
    // data starts or with another club.
    "300km": {
      "Alexander, James": 2022,
      "Atkin, Phil": 2015,
      "Baker, Iain": 2013,
      "Baker, Peter": 2007,
      "Baker, Richard": 2007,
      "Barrott, Chris": 2025,
      "Bayford, Julian": 2008,
      "Beatty, Andy": 2010,
      "Beatty, Markandy": 0,
      "Belcher, Peter": 2007,
      "Birch, Janet": 2007,
      "Birch, John": 2007,
      "Bonhomme, Paul": 2021,
      "Bosanko, Oliver": 0,
      "Brand, Tom": 2022,
      "Brickwood, Richard": 2018,
      "Bridge, John": 2007,
      "Brooker, Charlie": 2022,
      "Brown, Geoff": 2007,
      "Buchlovsky, Peter": 2008,
      "Cardillo-zallo, Giuseppe": 2020,
      "Cebo, Tomasz": 2016,
      "Clark, Aidan": 2025,
      "Coppin, Derek": 2008,
      "Cronshaw, Tony": 2011,
      "Cunnison, Peter": 2010,
      "Dalton, Mark": 2024,
      "David, Wendy": 2020,
      "Davies, Jem": 2011,
      "Davis, Chris": 2014,
      "Deane, Gavin": 2007,
      "Decloux, Ariane": 2007,
      "Derrett, Jay": 2025,
      "Dowell, Andrew": 2025,
      "Drury, Graham": 2017,
      "Gibson, Stephen": 2018,
      "Goss, Steve": 2026,
      "Goudie, Gavin": 2013,
      "Goudie, Neil": 2007,
      "Grosche, Luise": 2026,
      "Grosche, Malte": 2009,
      "Haigh, Stuart": 2026,
      "Handke, Matthew": 2007,
      "Harris, Will": 2008,
      "Head, Alan": 2007,
      "Head, Wendy": 2007,
      "Hodgson, David": 2023,
      "Holswilder, Alex": 2017,
      "Jeffery, Phil": 2007,
      "Jokinen, David": 2020,
      "Joslin, Pete": 2016,
      "Kellerman, James": 2009,
      "Knight, George": 2007,
      "Knowles, Colin": 2019,
      "Landen, George": 2026,
      "Lawrence-jones, Mark": 2014,
      "Lewis, Chris": 2009,
      "Longland, Steve": 2007,
      "Maisonpierre, Richard": 2017,
      "Manoiu, Bogdan": 2016,
      "Maskell, Richard": 2007,
      "Monaghan, Greg": 2010,
      "Murdoch, Shaun": 2017,
      "O'donald, Peter": 2010,
      "Pesonen, Lauri": 2020,
      "Porteous, Bruce": 2016,
      "Porteous, Miles": 2015,
      "Roch, Andrew": 2022,
      "Rowden, Paul": 2007,
      "Ruskin, Paul": 2010,
      "Samuels, Michael": 2020,
      "Scott, Philip": 2008,
      "Smith, Mike": 2007,
      "Smithers, Colin": 2009,
      "Tew, David": 2010,
      "Theil, Robert": 2009,
      "Turner, Rhod": 2009,
      "Twiss, Simon": 2018,
      "Verdier, Andy": 2009,
      "Verdkeller, Robjames": 2012,
      "Ward, Alexander": 2008,
      "Ward, Rod": 2007,
      "Warner, Peter": 2008,
      "Watson, Andrew": 2015,
      "Weeks, John": 2015,
      "Welford, Robert": 2007,
      "Wilson, David": 2017,
      "Woods, Kate": 2007,
      "Xu, Wenshu": 2022,
    },
    "500km": {
      "Alexander, James": 2024,
      "Atkin, Phil": 2015,
      "Baker, Iain": 2019,
      "Baker, Peter": 2008,
      "Baker, Richard": 2008,
      "Bayford, Julian": 2008,
      "Beatty, Andy": 2013,
      "Beatty, Markandy": 2024,
      "Belcher, Peter": 2022,
      "Birch, John": 2007,
      "Bonhomme, Paul": 2022,
      "Bridge, John": 2007,
      "Clark, Aidan": 2026,
      "David, Wendy": 2020,
      "Drury, Graham": 2019,
      "Gibson, Stephen": 0,
      "Grosche, Malte": 2013,
      "Handke, Matthew": 2009,
      "Head, Alan": 2007,
      "Head, Wendy": 2010,
      "Hodgson, David": 2024,
      "Holswilder, Alex": 2017,
      "Jeffery, Phil": 2007,
      "Knight, George": 2011,
      "Lawrence-jones, Mark": 2016,
      "Lewis, Chris": 2011,
      "Maisonpierre, Richard": 2017,
      "Manoiu, Bogdan": 2020,
      "Maskell, Richard": 2010,
      "Pesonen, Lauri": 2025,
      "Rowden, Paul": 2008,
      "Ruskin, Paul": 2016,
      "Smith, Mike": 2008,
      "Tew, David": 2015,
      "Theil, Robert": 2011,
      "Verdier, Andy": 2010,
      "Verdkeller, Robjames": 2013,
      "Ward, Alexander": 2010,
      "Watson, Andrew": 2020,
      "Welford, Robert": 2007,
      "Xu, Wenshu": 2025,
    },
  },
  excludedFlights: {
    131406:
      "Second declared task claimed from the same IGC file as 131403 (2026)",
    132070: "Entered Luton CTA 7 (class D), no clearance on record (2026)",
  },
  clubGliders: [
    { name: "K21", compNo: "HTV", registration: "G-CHTV", type: "ask\\s*21" },
    { name: "K21", compNo: "KFY", registration: "G-CKFY", type: "ask\\s*21" },
    { name: "Puchacz", compNo: "JEC", registration: "G-CJEC", type: "puchacz" },
    { name: "Perkoz", compNo: "PZ", registration: "G-PCGC", type: "perkoz" },
    { name: "Discus", compNo: "DM", registration: "G-CJXR", type: "discus" },
    { name: "Pegase", compNo: "FVV", registration: "G-CFVV", type: "pegase" },
    { name: "Junior", compNo: "HDU", registration: "G-CHDU", type: "junior" },
    { name: "Junior", compNo: "VB", registration: "G-CLYL", type: "junior" },
  ],
  trophies: [
    // --- Ladder trophies ---
    {
      id: "L1",
      type: "ladder",
      name: "Pot Pewter Pringle",
      summary: "Open ladder",
      description:
        "Aggregate of best 6 cross-country point scores on the BGA Open Ladder.",
      ladderKey: "open",
      groupBy: "pilot",
      topN: 6,
    },
    {
      id: "L2",
      type: "ladder",
      name: "Glass Jug",
      summary: "Weekend ladder",
      description:
        "Aggregate of best 6 cross-country point scores on the BGA Weekend Ladder.",
      ladderKey: "weekend",
      groupBy: "pilot",
      topN: 6,
    },
    {
      id: "L3",
      type: "ladder",
      name: "Presidents Trophy",
      summary: "Club Fleet ladder",
      description:
        "Aggregate of best 6 cross-country point scores flown in club fleet gliders.",
      ladderKey: "local1",
      groupBy: "pilot",
      topN: 6,
    },
    {
      id: "L4",
      type: "ladder",
      name: "Ted Warner Trophy",
      summary: "FASTrackers ladder",
      description:
        "Aggregate of best 6 cross-country point scores on the FASTrackers Ladder.\n\nFor pilots who have not flown a 300 km at the start of the ladder season.",
      ladderKey: "local5",
      groupBy: "pilot",
      topN: 6,
      excludePilotsWithMilestone: "300km",
    },
    {
      id: "L5",
      type: "ladder",
      name: "Complicity Cup",
      summary: "Syndicate ladder",
      description:
        "Aggregate of best 6 cross-country point scores per syndicate glider (by registration).\n\nRequires at least 2 different pilots.",
      ladderKey: "local2",
      groupBy: "registration",
      topN: 6,
    },
    {
      id: "L6",
      type: "ladder",
      name: "Bottle of Bolly Challenge",
      summary: "Pegase/ASW 19 ladder",
      description:
        "Aggregate of best 6 cross-country point scores flown in a Pegase or ASW 19 on the Bolly Ladder.",
      ladderKey: "local3",
      groupBy: "pilot",
      topN: 6,
      gliderFilter: ["asw\\s*19", "pegase"],
    },
    {
      id: "L7",
      type: "ladder",
      name: "Shark Challenge",
      summary: "Shark ladder",
      description:
        "Aggregate of best 6 cross-country point scores on the Shark Ladder.",
      ladderKey: "local4",
      groupBy: "pilot",
      topN: 6,
    },
    // --- Flight trophies ---
    {
      id: "8",
      name: "Mug Metal Machin Trophy",
      summary: "Longest flight (up to 3 TPs)",
      description:
        "For the longest handicapped, declared, completed flight round up to 3 turnpoints, launched from Gransden Lodge.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Mug-Metal-Machin-1.jpg",
      ],
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints.length", "<=", 3],
        ["score", "task.handicappedDistanceKm", "km"],
        ["sort", "score.value", "desc"],
      ],
      include: {
        78692: "Navigational TP - Malte Grosche (2019)",
      },
    },
    {
      id: "6",
      name: "Jubilee Bowl",
      summary: "Longest flight (up to 2 TPs), undeclared OK",
      description:
        "For the longest handicapped, completed flight round up to 2 turnpoints, not necessarily declared, launched from Gransden Lodge.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Jubilee-Bowl.jpg",
      ],
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints.length", "<=", 2],
        ["score", "task.handicappedDistanceKm", "km"],
        ["sort", "score.value", "desc"],
      ],
    },
    {
      id: "9",
      name: "Pons Pot",
      summary: "Longest uncompleted flight (up to 3 TPs)",
      description:
        "For the longest handicapped, declared, uncompleted flight round up to 3 turnpoints, launched from Gransden Lodge.",
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted", "=", false],
        ["filter", "task.turnpoints.length", "<=", 3],
        ["score", "task.handicappedDistanceKm", "km"],
        ["sort", "score.value", "desc"],
      ],
      include: { 85196: "Navigational TP - Malte Grosche (2020)" },
    },
    {
      id: "5",
      name: "Gransden Trophy",
      summary: "Fastest BUG–MEN (507.3 km)",
      description:
        "For the fastest handicapped, declared, completed flight round **Burley Gate (BUG) – Mendlesham Mast (MEN)**, 507.3 km, launched from Gransden Lodge.\n\nThe task can be done either way round.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Gransden-Trophy-e1515083987492.jpg",
      ],
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints", "<=>", ["BUG", "MEN"]],
        ["score", "task.handicappedSpeedKph", "kph"],
        ["sort", "score.value", "desc"],
      ],
    },
    {
      id: "2",
      name: "Boal Pot",
      summary: "Fastest SOH–EAW–CAL triangle (305.5 km)",
      description:
        "For the fastest handicapped, declared, completed flight round **Soham (SOH) – Eastwell (EAW) – Calvert (CAL)**, 305.5 km, launched from Gransden Lodge.\n\nThe task can be done either way round.",
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints", "<=>", ["SOH", "EAW", "CAL"]],
        ["score", "task.handicappedSpeedKph", "kph"],
        ["sort", "score.value", "desc"],
      ],
    },
    {
      id: "10",
      name: "Sanville Enigma",
      summary: "Fastest GRM O/R (305 km)",
      description:
        "For the fastest handicapped, declared, completed out-and-return flight to **Great Malvern (GRM)**, 305 km, launched from Gransden Lodge.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Sanville-Enigma-Trophy.jpg",
      ],
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints", "<=>", ["GRM"]],
        ["score", "task.handicappedSpeedKph", "kph"],
        ["sort", "score.value", "desc"],
      ],
    },
    {
      id: "3",
      name: "The Boomerang",
      summary: "Fastest SHP O/R (208.7 km), undeclared OK, pre-500 km pilots",
      description:
        "For the fastest handicapped, completed out-and-return flight to **Shipston-on-Stour (SHP)**, 208.7 km, not necessarily declared, launched from Gransden Lodge.\n\nFor pilots who have not flown a 500 km at the start of the ladder season.",
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints", "<=>", ["SHP"]],
        ["score", "task.handicappedSpeedKph", "kph"],
        ["sort", "score.value", "desc"],
      ],
      excludePilotsWithMilestone: "500km",
    },
    {
      id: "4",
      name: "Double Century",
      summary: "Fastest BNW–HUS (205.2 km), pre-300 km pilots",
      description:
        "For the fastest handicapped, declared, completed flight round **Bicester North West (BNW) – Husbands Bosworth (HUS)**, 205.2 km, launched from Gransden Lodge.\n\nThe task can be done either way round.\n\nFor pilots who have not flown a 300 km at the start of the ladder season.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Double-Century.jpg",
      ],
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints", "<=>", ["BNW", "HUS"]],
        ["score", "task.handicappedSpeedKph", "kph"],
        ["sort", "score.value", "desc"],
      ],
      excludePilotsWithMilestone: "300km",
      history: [
        {
          untilSeason: 2025,
          summary: "Fastest BIC–HUS (205.0 km), pre-300 km pilots",
          description:
            "For the fastest handicapped, declared, completed flight round **Bicester Control Tower (BIC) – Husbands Bosworth (HUS)**, 205.0 km, launched from Gransden Lodge.\n\nThe task can be done either way round.\n\nFor pilots who have not flown a 300 km at the start of the ladder season.",
          expr: [
            ["filter", "task.launchSite", "=", "Gransden Lodge"],
            ["filter", "task.isDeclared"],
            ["filter", "task.isCompleted"],
            ["filter", "task.turnpoints", "<=>", ["BIC", "HUS"]],
            ["score", "task.handicappedSpeedKph", "kph"],
            ["sort", "score.value", "desc"],
          ],
        },
      ],
    },
    {
      id: "11",
      name: "Slazenger Trophy",
      summary: "Fastest NPT–RUS (110.4 km), pre-300 km pilots",
      description:
        "For the fastest handicapped, declared, completed flight round the Slazenger triangle, **Newport Pagnell (NPT) – Rushden (RUS)**, 110.4 km, launched from Gransden Lodge.\n\nThe task can be done either way round.\n\nFor pilots who have not flown a 300 km at the start of the ladder season.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Slazenger-Trophy-1.jpg",
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Slazenger-Trophy-2.jpg",
      ],
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.isDeclared"],
        ["filter", "task.isCompleted"],
        ["filter", "task.turnpoints", "<=>", ["NPT", "RUS"]],
        ["score", "task.handicappedSpeedKph", "kph"],
        ["sort", "score.value", "desc"],
      ],
      excludePilotsWithMilestone: "300km",
    },
    {
      id: "7",
      name: "The Kelman Clock",
      summary: "Longest winter flight (up to 3 TPs)",
      description:
        "For the longest handicapped flight round up to 3 turnpoints, launched from Gransden Lodge during the winter season, from 1 October until the day before the clocks go forward in March.\n\nLand-outs and goal flights count, for the distance scored on the BGA Ladder.",
      img: [
        "https://www.camgliding.uk/wp-content/uploads/2018/01/Kelman-Clock.jpg",
      ],
      // Land-outs and goal flights count from 2026, for the distance the ladder
      // gives them. Height-only claims have no distance, so they're left out.
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "task.handicappedDistanceKm", ">", 0],
        ["filter", "task.turnpoints.length", "<=", 3],
        ["score", "task.handicappedDistanceKm", "km"],
        ["sort", "score.value", "desc"],
      ],
      // From 2026 the winter season ends the day before the clocks go forward
      // (the last Sunday of March); flights on that Sunday don't count.
      // The 2025 season ended on the clock-change Sunday itself, 29 March 2026.
      season: {
        start: { month: 10, day: 1 },
        end: { month: 3, day: "lastSunday", offsetDays: -1 },
      },
      history: [
        {
          untilSeason: 2025,
          description:
            "For the longest handicapped, completed flight round up to 3 turnpoints, launched from Gransden Lodge during the winter season, from 1 October until 29 March.",
          expr: [
            ["filter", "task.launchSite", "=", "Gransden Lodge"],
            ["filter", "task.isCompleted"],
            ["filter", "task.turnpoints.length", "<=", 3],
            ["score", "task.handicappedDistanceKm", "km"],
            ["sort", "score.value", "desc"],
          ],
          season: {
            start: { month: 10, day: 1 },
            end: { month: 3, day: 29 },
          },
        },
        {
          untilSeason: 2024,
          description:
            "For the longest handicapped, completed flight round up to 3 turnpoints, launched from Gransden Lodge during the winter season, from 1 October until 31 March.",
          expr: [
            ["filter", "task.launchSite", "=", "Gransden Lodge"],
            ["filter", "task.isCompleted"],
            ["filter", "task.turnpoints.length", "<=", 3],
            ["score", "task.handicappedDistanceKm", "km"],
            ["sort", "score.value", "desc"],
          ],
          season: {
            start: { month: 10, day: 1 },
            end: { month: 3, day: 31 },
          },
        },
      ],
      exclude: {
        105786: "whoops (2022)",
        121723:
          "Awarded to Andy Beatty while a bug hid last-day flights; award stands (2024)",
        121729:
          "Awarded to Andy Beatty while a bug hid last-day flights; award stands (2024)",
      },
    },
    {
      id: "1",
      name: "The A.L.L. Alexander Trophy",
      summary: "Best ladder flight, handicap 95 or less",
      description:
        "For the highest-scoring flight on the BGA ladder in a glider with a handicap of 95 or less, launched from Gransden Lodge.",
      expr: [
        ["filter", "task.launchSite", "=", "Gransden Lodge"],
        ["filter", "glider.handicap", "<=", 95],
        ["score", "task.crossCountryPoints", "pts"],
        ["sort", "score.value", "desc"],
      ],
    },
  ],
};

export default config;
