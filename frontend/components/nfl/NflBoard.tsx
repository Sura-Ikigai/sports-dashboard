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
 *
 * ## A game does not disappear when it starts
 *
 * The board shows a whole week, so a game in progress or already played stays on it with its
 * prediction and, once there is one, its score. The earlier version read `/predictions/upcoming`,
 * which filters to future kickoffs -- so a game vanished at the exact moment someone watching it
 * would want to see what the model had said. Status comes from the service; nothing here infers it
 * from the current time.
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

/**
 * The scoreline, always away-at-home so it reads in the same order as the matchup above it.
 *
 * Returns null rather than a placeholder when there is no score — an empty space is honest about
 * "not yet", where a dash invites being read as zero.
 */
export function scoreline(p: NflPrediction): string | null {
  if (p.home_score === null || p.away_score === null) return null;
  return `${p.away_team} ${p.away_score} — ${p.home_team} ${p.home_score}`;
}

/**
 * How a finished game's verdict reads.
 *
 * Three states, not two. `correct` is null for a tie as well as for an unfinished game, and a tie
 * genuinely is neither right nor wrong — calling it a miss is the same silent bug the service
 * refuses to commit, so the surface does not commit it either.
 */
export function verdict(p: NflPrediction): { label: string; tone: string } | null {
  if (p.status !== "final") return null;
  if (p.correct === null) return { label: "Tie — neither", tone: "text-slate-600 dark:text-slate-400" };
  return p.correct
    ? { label: "Model was right", tone: "text-emerald-700 dark:text-emerald-400" }
    : { label: "Model was wrong", tone: "text-rose-700 dark:text-rose-400" };
}

const STATUS_BADGE: Record<NflPrediction["status"], { label: string; className: string } | null> = {
  scheduled: null,
  in_progress: {
    label: "In progress",
    className: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  },
  final: {
    label: "Final",
    className: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  },
};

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

function GameRow({
  p,
  selected,
  onSelect,
}: {
  readonly p: NflPrediction;
  readonly selected: boolean;
  readonly onSelect: (gameId: string) => void;
}) {
  const fav = favouredSide(p);
  const badge = STATUS_BADGE[p.status];
  const score = scoreline(p);
  const call = verdict(p);

  return (
    <li>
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
          <span className="flex items-baseline gap-2">
            {badge && (
              <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.className}`}>
                {badge.label}
              </span>
            )}
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {kickoffLabel(p.kickoff)}
            </span>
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

        {score && (
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-slate-200 pt-2 text-sm dark:border-slate-700">
            <span className="font-medium tabular-nums">{score}</span>
            {call && <span className={`text-xs font-medium ${call.tone}`}>{call.label}</span>}
          </div>
        )}
      </button>
    </li>
  );
}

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
            {games.map((p) => (
              <GameRow
                key={p.game_id}
                p={p}
                selected={p.game_id === selectedGameId}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </section>
      ))}

      {backfilled.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Backfilled ({backfilled.length})
          </h2>
          {/*
            Shown, not summarised away. These are real games with real predictions and a reader has
            every reason to look at them -- hiding them behind a paragraph was the earlier version's
            mistake. What matters is that they are visibly separate and labelled, so no one reads
            them as part of the live trial.
          */}
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
            These had already kicked off when the model first predicted them. Their inputs are
            honestly as-of, but the model was built while the outcomes were known — so they belong to
            the backtest and are never counted toward the live record.
          </p>
          <ul className="space-y-2 opacity-80">
            {backfilled.map((p) => (
              <GameRow
                key={p.game_id}
                p={p}
                selected={p.game_id === selectedGameId}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
