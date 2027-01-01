import { useParams } from "react-router-dom";
import CONFIG from "trophies-config";
import ExcludedFlights from "../../components/ExcludedFlights";
import FlightLoadFailure from "../../components/FlightLoadFailure";
import LadderResultsList from "../../components/LadderResultsList";
import Loading from "../../components/Loading";
import Markdown from "../../components/Markdown";
import PageLayout from "../../components/PageLayout";
import ResultsList from "../../components/ResultsList";
import Season from "../../components/Season";
import TrophyNavBar from "../../components/TrophyNavBar";
import UnknownTrophy from "../../components/UnknownTrophy";
import { seasonResults } from "../../lib/results";
import useFlights from "../../lib/useFlights";

const TrophyPage = () => {
  const { trophyId = "" } = useParams();
  const state = useFlights();

  if (state.status === "error") return <FlightLoadFailure />;
  if (state.status === "loading") return <Loading />;
  const { season, flights, allFlights } = state;

  const trophy = CONFIG.trophies.find((t) => t.id === trophyId);
  if (!trophy) return <UnknownTrophy trophyId={trophyId} />;

  const [evaluated] = seasonResults(season, { flights, allFlights }, [
    trophy,
  ]).trophies;
  const config = evaluated.trophy;

  return (
    // Wide for a flight trophy, so its table fits each task on one line; a
    // ladder's table has no tasks and looks sparse any wider.
    <PageLayout wide={evaluated.type === "flight"}>
      <div className="flex flex-col gap-6">
        <TrophyNavBar trophyId={trophyId} season={season} />

        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">{config.name}</h2>
          <Season season={season} />
        </div>

        <Markdown className="text-sm text-gray-500">
          {config.description}
        </Markdown>

        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          {evaluated.type === "ladder" ? (
            <LadderResultsList
              results={evaluated.results}
              isSyndicate={evaluated.trophy.groupBy === "registration"}
            />
          ) : (
            <ResultsList results={evaluated.results} />
          )}
        </div>

        <ExcludedFlights flights={evaluated.excluded} />
      </div>
    </PageLayout>
  );
};

export default TrophyPage;
