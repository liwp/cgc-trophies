import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { Details } from "../../src/components/FlightDetails";
import { makeFlight } from "../helpers/flight";

const render = (props: Partial<Parameters<typeof Details>[0]> = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <Details
        flight={makeFlight({ id: "F1" })}
        podiums={[]}
        season={2025}
        headingId="h"
        onClose={() => {}}
        {...props}
      />
    </MemoryRouter>,
  );

describe("Details", () => {
  it("shows the pilot and glider", () => {
    const html = render();
    expect(html).toContain("Jane Smith");
    expect(html).toContain("G-TEST");
  });

  it("has no trophies section for a flight on no podium", () => {
    expect(render()).not.toContain("Trophies");
  });

  it("lists podium places, linking each trophy's page for the season", () => {
    const html = render({
      podiums: [
        {
          place: 1,
          trophyId: "7",
          trophyName: "Jubilee Bowl",
          trophySummary: "Fastest 300",
        },
      ],
    });
    expect(html).toContain("Trophies");
    expect(html).toContain("Gold");
    expect(html).toContain('href="/trophy/7?season=2025"');
    expect(html).toContain("Fastest 300");
  });

  it("shows where the flight is in its list only when it has steps", () => {
    expect(render()).not.toContain("Next flight");
    const html = render({ steps: { index: 1, total: 3, next: () => {} } });
    expect(html).toContain("2 of 3");
    expect(html).toContain("Next flight");
  });
});
