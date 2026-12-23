"use client";

/**
 * The prediction itself: who the model favours, by how much, and how often it has been right saying
 * that (T-034, stories 19-21, 28).
 *
 * ## The hit rate is the part that is easy to render dishonestly
 *
 * D-049 makes `hit_rate` **null** rather than 0 when a band has nothing scored, precisely because
 * `0%` and "no track record" render identically once a formatter gets hold of them. So this branches
 * on null and says the true thing, and where there *is* a record it shows the Wilson interval beside
 * the point estimate -- one-from-one is 100% and means nothing, and a reader shown only the point
 * estimate has no way to know that.
 */

import { Masthead } from "@/components/editorial/Masthead";

import type { BandRecord, Prediction, ScheduledGame } from "./types";

const percent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`;

export function BandRecordLine({ record }: { record: BandRecord }) {
  if (record.hit_rate === null || record.games === 0) {
    return (
      <p className="max-w-prose font-serif text-base text-muted">
        No games have been scored at this confidence yet, so there is no track record to judge this
        against.
      </p>
    );
  }
  const interval =
    record.hit_rate_low !== null && record.hit_rate_high !== null
      ? ` (95% interval ${percent(record.hit_rate_low, 0)}–${percent(record.hit_rate_high, 0)})`
      : "";
  return (
    <p className="max-w-prose font-serif text-base text-muted">
      At this confidence the model has been right{" "}
      <strong className="font-semibold text-ink">{percent(record.hit_rate, 0)}</strong>{" "}
      of the time — {record.correct} of {record.games} games{interval}.
    </p>
  );
}

export function ProbabilityHeadline({
  game,
  prediction,
  record,
  teamName,
}: {
  game: ScheduledGame;
  prediction: Prediction;
  record: BandRecord;
  teamName: (id: string) => string;
}) {
  const favouredId = prediction.favoured === "home" ? game.home_id : game.away_id;
  const asOf = new Date(prediction.as_of);
  const tipOff = new Date(game.tip_off);

  return (
    <section aria-labelledby="prediction-heading" className="space-y-6">
      <Masthead
        headingId="prediction-heading"
        kicker="NBA · Game preview"
        aside={
          <p className="agate text-sm text-muted">
            <time dateTime={game.tip_off}>{tipOff.toUTCString()}</time>
            {game.neutral_site && " · neutral site"}
            {" · "}
            {game.status.replace("STATUS_", "").toLowerCase()}
            {game.home_score !== null && game.away_score !== null && (
              <> · final {game.away_score}–{game.home_score}</>
            )}
          </p>
        }
        title={
          <>
            {teamName(game.away_id)} at {teamName(game.home_id)}
          </>
        }
      />

      {/* The figure is the page's one loud element: the number, set like a front-page headline. */}
      <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-end sm:gap-10">
        <div>
          <div className="kicker text-muted">{teamName(game.home_id)} win probability</div>
          <div className="font-serif text-7xl leading-none font-medium tracking-tight tabular-nums sm:text-8xl">
            {percent(prediction.home_win_probability)}
          </div>
        </div>
        <div className="border-t border-rule pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8">
          <div className="kicker text-muted">Confidence</div>
          <div className="font-serif text-3xl font-medium">
            {prediction.band.label}
            <span className="ml-3 text-lg font-normal text-muted italic">
              {percent(prediction.confidence, 0)} on {teamName(favouredId)}
            </span>
          </div>
        </div>
      </div>

      <BandRecordLine record={record} />

      <p className="agate text-xs text-muted">
        Model <code className="font-mono">{prediction.model_version}</code> · predicted{" "}
        <time dateTime={prediction.as_of}>{asOf.toUTCString()}</time>
      </p>
    </section>
  );
}
