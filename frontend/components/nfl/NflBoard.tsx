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

// A game is a ruled entry in a column, not a floating card.
const CARD = "border-t border-rule py-3 px-2";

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
  if (p.correct === null) return { label: "Tie — neither", tone: "text-muted" };
  return p.correct
    ? { label: "Model was right", tone: "text-hit" }
    : { label: "Model was wrong", tone: "text-miss" };
}

const STATUS_BADGE: Record<NflPrediction["status"], { label: string; className: string } | null> = {
  scheduled: null,
  in_progress: {
    label: "In progress",
    className: "text-accent",
  },
  final: {
    label: "Final",
    className: "text-ink",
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
        className={`agate ed-focus w-full text-left transition-colors ${CARD} ${
          selected
            ? "border-l-2 border-l-accent bg-paper-deep"
            : "border-l-2 border-l-transparent hover:bg-paper-deep"
        }`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-serif text-xl font-medium">
            {p.away_team} <span className="font-normal text-muted italic">at</span> {p.home_team}
          </span>
          <span className="flex items-baseline gap-3">
            {badge && <span className={`kicker ${badge.className}`}>{badge.label}</span>}
            <span className="text-xs text-muted">{kickoffLabel(p.kickoff)}</span>
          </span>
        </div>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <span className="kicker text-muted">{strength(fav.probability)}</span>
          <span className="font-semibold">
            {fav.team} {pct(fav.probability)}
          </span>
          <span className="text-xs text-muted">home {pct(p.home_win_probability)}</span>
          {p.neutral_site && (
            <span className="text-xs text-away">neutral site — home advantage does not apply</span>
          )}
        </div>

        {score && (
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-dotted border-rule pt-2 text-sm">
            <span className="font-semibold">{score}</span>
            {call && <span className={`kicker ${call.tone}`}>{call.label}</span>}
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
      <p className={`${CARD} font-serif text-base text-muted`}>
        No predictions stored. That is either an empty schedule or a job that has stopped running —
        check the model status above, which is the difference.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      {groupByWeek(live).map(([week, games]) => (
        <section key={week}>
          <h2 className="border-b border-ink pb-1 font-serif text-2xl font-medium">Week {week}</h2>
          <ul className="border-b border-rule">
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
          <h2 className="border-b border-ink pb-1 font-serif text-2xl font-medium text-muted">
            Backfilled ({backfilled.length})
          </h2>
          {/*
            Shown, not summarised away. These are real games with real predictions and a reader has
            every reason to look at them -- hiding them behind a paragraph was the earlier version's
            mistake. What matters is that they are visibly separate and labelled, so no one reads
            them as part of the live trial.
          */}
          <p className="my-3 max-w-prose font-serif text-base text-muted italic">
            These had already kicked off when the model first predicted them. Their inputs are
            honestly as-of, but the model was built while the outcomes were known — so they belong to
            the backtest and are never counted toward the live record.
          </p>
          <ul className="border-b border-rule opacity-75">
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
