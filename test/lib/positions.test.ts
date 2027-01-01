import { pilotStandings, sharedPositions } from "../../src/lib/positions";
import type { ScoredFlight } from "../../src/types";
import { makeFlight } from "../helpers/flight";

const scored = (id: string, pilot: string, value: number): ScoredFlight => ({
  ...makeFlight({ id, pilot }),
  score: { value, unit: "km" },
});

describe("sharedPositions", () => {
  it("numbers a list in order", () => {
    expect(sharedPositions([9, 8, 7])).toEqual([1, 2, 3]);
  });

  it("shares a tied position and skips the next", () => {
    expect(sharedPositions([9, 7, 7, 5])).toEqual([1, 2, 2, 4]);
    expect(sharedPositions([5, 5, 5])).toEqual([1, 1, 1]);
  });

  it("is empty for no scores", () => {
    expect(sharedPositions([])).toEqual([]);
  });
});

describe("pilotStandings", () => {
  // Ranked best first, as a trophy's results are.
  const results = [
    scored("a1", "Alex", 512),
    scored("a2", "Alex", 498),
    scored("p1", "Peter", 487),
    scored("r1", "Rob", 487),
    scored("m1", "Malte", 455),
    scored("p2", "Peter", 430),
    scored("p3", "Peter", 401),
  ];
  const standings = pilotStandings(results);

  it("lists each pilot's best flight, with shared positions", () => {
    expect(standings.map((s) => [s.best.id, s.position])).toEqual([
      ["a1", 1],
      ["p1", 2],
      ["r1", 2],
      ["m1", 4],
    ]);
  });

  it("puts a pilot's other flights under their best, in order", () => {
    expect(standings[1].others.map((o) => o.flight.id)).toEqual(["p2", "p3"]);
    expect(standings[2].others).toEqual([]);
  });

  it("gives each other flight where it would finish as the pilot's best", () => {
    // Against Alex 512, Rob 487 and Malte 455: 430 and 401 would both be 4th.
    expect(standings[1].others.map((o) => o.wouldBe)).toEqual([4, 4]);
    // Alex's 498 would still beat everyone else's best.
    expect(standings[0].others[0].wouldBe).toBe(1);
  });

  it("shares a would-be position on a tie", () => {
    const tied = pilotStandings([
      scored("x1", "X", 600),
      scored("y1", "Y", 500),
      scored("x2", "X", 500),
    ]);
    // X's 500 would tie with Y's best for first.
    expect(tied[0].others[0].wouldBe).toBe(1);
  });
});
