import { fmtPrice } from "../../lib/timeMachineDisplay";

/**
 * Historical results row is rendered in an isolated, testable component.
 * CI renders the real cells with React to catch missing functions BEFORE
 * publishing the Time Machine module.
 */
export function TimeMachineHistoryPriceCells({
  entry, exit,
}: { entry: number; exit: number | null }) {
  return <>
    <td className="px-3 py-2.5">{fmtPrice(entry)}</td>
    <td className="px-3 py-2.5">{exit===null ? "Unknown" : fmtPrice(exit)}</td>
  </>;
}
