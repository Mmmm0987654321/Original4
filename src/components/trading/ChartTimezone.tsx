import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  formatZoneClock,
  formatZoneRow,
  zonesForPicker,
} from "../../lib/chartTimezone";

import {
  Check,
} from "lucide-react";

export function ChartTimezone({
  timezone,
  open,
  onToggle,
  onPick,
}: {
  timezone: string;
  open: boolean;
  onToggle: () => void;
  onPick: (id: string) => void;
}) {
  const [now, setNow] =
    useState(() => Date.now());

  const selectedRef =
    useRef<HTMLButtonElement | null>(
      null
    );

  useEffect(() => {
    const id =
      window.setInterval(
        () => setNow(Date.now()),
        1000
      );

    return () =>
      window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;

    const id =
      window.requestAnimationFrame(
        () => {
          const el =
            selectedRef.current;

          const wrap =
            el?.parentElement;

          if (!el || !wrap) {
            return;
          }

          wrap.scrollTop =
            Math.max(
              0,
              el.offsetTop -
                wrap.clientHeight / 2 +
                el.clientHeight / 2
            );
        }
      );

    return () =>
      window.cancelAnimationFrame(
        id
      );
  }, [
    open,
    timezone,
  ]);

  const zones =
    useMemo(
      () =>
        zonesForPicker(
          timezone
        ),
      [
        timezone,
      ]
    );

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        title="Chart timezone"
        aria-expanded={open}
        onClick={onToggle}
        className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[9px] font-mono tabular-nums transition-colors ${
          open
            ? "bg-brand-overlay-active text-success"
            : "text-gray-500 hover:bg-brand-overlay-normal hover:text-brand-text"
        }`}
      >
        {formatZoneClock(
          timezone,
          now
        )}
      </button>

      {open ? (
        <div className="absolute left-1/2 top-full z-50 mt-1 w-[15.5rem] max-w-[calc(100vw-1rem)] -translate-x-1/2 overflow-hidden rounded-xl border border-brand-border bg-brand-bg shadow-xl sm:left-auto sm:right-0 sm:translate-x-0">
          <div className="max-h-64 overflow-y-auto py-1">
            {zones.map(
              (zone) => {
                const selected =
                  zone.id ===
                  timezone;

                return (
                  <button
                    key={zone.id}
                    ref={
                      selected
                        ? selectedRef
                        : undefined
                    }
                    type="button"
                    onClick={() =>
                      onPick(zone.id)
                    }
                    className={`flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-[11px] ${
                      selected
                        ? "bg-brand-overlay-subtle text-brand-text"
                        : "text-gray-400 hover:bg-brand-overlay-normal hover:text-brand-text"
                    }`}
                  >
                    <span className="inline-flex w-3.5 shrink-0 justify-center text-success">
                      {selected ? (
                        <Check
                          size={11}
                        />
                      ) : null}
                    </span>

                    {formatZoneRow(
                      zone,
                      now
                    )}
                  </button>
                );
              }
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
