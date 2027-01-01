import { taskKey } from "../lib/flightLists";
import type { TopTask } from "../lib/stats";
import { useExpanded } from "../lib/useExpanded";
import type { Flight } from "../types";
import { pad, Th } from "./CompactTable";
import ExpandButton from "./ExpandButton";
import { InFlightList, useOpenFlight } from "./FlightDetails";
import { FlightSpeed, FlightSummary, flightCell, kph } from "./FlightRow";
import Route from "./Route";

const sub = "text-xs text-gray-400";

/**
 * One of a task's flights, under its row, opening its details: its date,
 * pilot and glider under the task, and the speed across the
 * completion and speed columns, which leaves room for "Not completed".
 */
const TaskFlightRow = ({ flight }: { flight: Flight }) => {
  const open = useOpenFlight();
  return (
    <tr
      className="cursor-pointer bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors"
      onClick={() => open(flight)}
    >
      <FlightSummary flight={flight} detail={flight.glider.type} />
      <td colSpan={2} className={flightCell}>
        <FlightSpeed flight={flight} />
      </td>
    </tr>
  );
};

const TaskRow = ({ task }: { task: TopTask }) => {
  const [expanded, toggle] = useExpanded(taskKey(task));
  const { route, taskDistanceKm, completed, total, avgSpeedKph, flights } =
    task;
  return (
    <>
      <tr
        className="cursor-pointer border-b border-gray-100 align-top hover:bg-gray-50 transition-colors"
        onClick={toggle}
      >
        <td className={pad}>
          <div className="flex items-start gap-1.5">
            <ExpandButton
              expanded={expanded}
              onToggle={toggle}
              label={`Flights of ${route.join("-")}`}
              className="mt-0.5"
            />
            <div className="min-w-0">
              {/* Long routes wrap on a phone rather than widen the table. */}
              <Route route={route} className="text-left text-gray-900" />
              <div className={`${sub} tabular-nums`}>
                {Math.round(taskDistanceKm)} km
              </div>
            </div>
          </div>
        </td>
        <td className={`${pad} text-right tabular-nums whitespace-nowrap`}>
          <div className="text-gray-700">
            {completed} / {total}
          </div>
          <div className={sub}>{Math.round((100 * completed) / total)}%</div>
        </td>
        <td
          className={`${pad} text-right tabular-nums whitespace-nowrap text-gray-700`}
        >
          {kph(avgSpeedKph)}
        </td>
      </tr>
      {expanded && (
        <InFlightList listKey={taskKey(task)}>
          {flights.map((flight) => (
            <TaskFlightRow key={flight.id} flight={flight} />
          ))}
        </InFlightList>
      )}
    </>
  );
};

/** The season's most flown tasks, either way round; a row expands to its flights. */
const TopTasks = ({ tasks }: { tasks: TopTask[] }) => (
  <section aria-labelledby="top-tasks" className="flex flex-col gap-2">
    <h2 id="top-tasks" className="text-lg font-semibold text-gray-900">
      Top tasks
    </h2>
    <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
      {tasks.length === 0 ? (
        <p className="px-4 py-3 text-gray-400 italic">No tasks</p>
      ) : (
        // Fixed widths, so expanding a task can't move the columns; the task
        // column takes the rest. It fits a phone; the card still scrolls if a
        // screen is too narrow even for that.
        <table className="w-full min-w-72 table-fixed border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <Th width="">Task</Th>
              <Th right width="w-[5.25rem] sm:w-32">
                Completed
              </Th>
              <Th right width="w-20 sm:w-28">
                Avg speed
              </Th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <TaskRow key={task.route.join("-")} task={task} />
            ))}
          </tbody>
        </table>
      )}
    </div>
  </section>
);

export default TopTasks;
