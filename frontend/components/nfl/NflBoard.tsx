"use client";

/**
 * The NFL prediction board.
 *
 * ## The probability is always the home team's, and says so
 *
 * The same rule the NBA list follows. A column of bare percentages where some mean "home" and some
 * mean "away" reads fine right up until someone acts on it.
 *
 * ## Neutral-site games appear, flagged
 *
 * They are excluded from *training* -- roughly fifty rows across a decade cannot teach a flag, but
 * they can bias a home-field estimate that is already small. Dropping them from the board would make
 * an international game vanish rather than appear with a caveat, so they are shown with the home
 * advantage explicitly disclaimed.
 *
 * ## Backfilled rows are separated, not mixed in
 *
 * A prediction computed after kickoff has honest as-of features but was produced by a model built
 * while that outcome was known. Counting it toward a live record would inflate the one number the
 * trial exists to establish.
 */

import type { NflPrediction } from "@/lib/api/nfl";

const CARD =
  "rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4";

export function groupByWeek(
  predictions: readonly NflPrediction[],
): [number, NflPrediction[]][] {
  const groups = new Map<number, NflPrediction[]>();
  for (const p of [...predictions].sort((a, b) => a.kickoff.localeCompare(b.kickoff))) {
    const existing = groups.get(p.week);
    if (existing) existing.push(p);
    else groups.set(p.week, [p]);
  }
  return [...groups.entries()].sort((a, b) => a[0] - b[0]);
}

/** Which side the model favours, and how strongly, in words. */
export function favouredSide(p: NflPrediction): { team: string; probability: number } {
  return p.home_win_probability >= 0.5
    ? { team: p.home_team, probability: p.home_win_probability }
    : { team: p.away_team, probability: 1 - p.home_win_probability };
}

/**
 * A plain-language strength label.
 *
 * Deliberately coarse. The sealed evaluation put this model's accuracy ten points apart between two
 * seasons on the same frozen weights, so a surface implying finer resolution than that would be
 * claiming precision the measurement does not support.
 */
export function strength(probability: number): string {
  if (probability < 0.55) return "Toss-up";
  if (probability < 0.62) return "Lean";
  if (probability < 0.72) return "Clear";
  return "Strong";
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

const kickoffLabel = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });

export function NflBoard({
  predictions,
  selectedGameId,
  onSelect,
}: {
  readonly predictions: readonly NflPrediction[];
  readonly selectedGameId: string | null;
  readonly onSelect: (gameId: string) => void;
}) {
  const live = predictions.filter((p) => !p.backfilled);
  const backfilled = predictions.filter((p) => p.backfilled);

  if (predictions.length === 0) {
    return (
      <p className={CARD}>
        No predictions stored. That is either an empty schedule or a job that has stopped running —
        check the model status above, which is the difference.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {groupByWeek(live).map(([week, games]) => (
        <section key={week}>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Week {week}
          </h2>
          <ul className="space-y-2">
            {games.map((p) => {
              const fav = favouredSide(p);
              const selected = p.game_id === selectedGameId;
              return (
                <li key={p.game_id}>
                  <button
                    type="button"
                    onClick={() => onSelect(p.game_id)}
                    aria-pressed={selected}
                    className={`w-full text-left ${CARD} ${
                      selected ? "ring-2 ring-sky-500" : "hover:border-slate-400"
                    } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">
                        {p.away_team} @ {p.home_team}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {kickoffLabel(p.kickoff)}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">
                        {strength(fav.probability)}
                      </span>
                      <span>
                        {fav.team} {pct(fav.probability)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        home {pct(p.home_win_probability)}
                      </span>
                      {p.neutral_site && (
                        <span className="text-xs text-amber-700 dark:text-amber-400">
                          neutral site — home advantage does not apply
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {backfilled.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Backfilled ({backfilled.length})
          </h2>
          <p className={`${CARD} text-sm text-slate-600 dark:text-slate-300`}>
            These games had already kicked off when the model first predicted them. Their inputs are
            honestly as-of, but the model was built while the outcomes were known — so they belong to
            the backtest and are never counted toward the live record.
          </p>
        </section>
      )}
    </div>
  );
}
