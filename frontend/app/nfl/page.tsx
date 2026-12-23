"use client";

/**
 * The NFL page.
 *
 * Calls the NFL service through `NEXT_PUBLIC_NFL_API_URL` and nothing else. The NBA half of this app
 * is untouched by anything here, which is the whole point of the boundary: the NBA model is frozen
 * for a trial that opens 2026-10-20, and NFL work must not be able to disturb it.
 *
 * The status strip is not decoration. The job that writes these predictions runs on demand, and its
 * failure mode is silence — an empty board looks exactly like a quiet week. So the page reads the
 * service's health and says which of those it is looking at.
 */

import { useState } from "react";

import { NflBoard } from "@/components/nfl/NflBoard";
import { SensitivityPanel } from "@/components/nfl/SensitivityPanel";
import { SportSwitcher } from "@/components/nfl/SportSwitcher";
import { useFetch } from "@/hooks/useFetch";
import {
  nflHealthUrl,
  nflModelUrl,
  nflTrackRecordUrl,
  nflWeekUrl,
  type NflHealthResponse,
  type NflModelResponse,
  type NflTrackRecordResponse,
  type NflWeekResponse,
} from "@/lib/api/nfl";

/** An NFL regular season is 18 weeks, and the model predicts all of them. */
const WEEKS = Array.from({ length: 18 }, (_, i) => i + 1);

export default function NflPage() {
  // `null` means "whatever week the service says is current", which is not the same as week 1 --
  // it is derived from which games have final scores, so it stays put while a Monday-night game is
  // still being played. The selector lets a reader move off it; landing on it is the default.
  const [week, setWeek] = useState<number | null>(null);

  const { data: board, loading, error } = useFetch<NflWeekResponse>(nflWeekUrl(week ?? undefined));
  const { data: model } = useFetch<NflModelResponse>(nflModelUrl());
  const { data: health } = useFetch<NflHealthResponse>(nflHealthUrl());
  const { data: record } = useFetch<NflTrackRecordResponse>(nflTrackRecordUrl());

  const [selected, setSelected] = useState<string | null>(null);
  const [feature, setFeature] = useState<string>("off_rating_diff");

  return (
    <main className="mx-auto w-full max-w-5xl p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">NFL win probability</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            A PyTorch network, frozen before the games it is predicting.
          </p>
        </div>
        <SportSwitcher active="nfl" />
      </header>

      {health && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            health.status === "ok"
              ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950"
              : "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950"
          }`}
        >
          {health.status === "ok" && (
            <>
              Job last ran {health.age_hours?.toFixed(1)}h ago, writing{" "}
              {health.predictions_written} predictions. Model{" "}
              <code className="text-xs">{health.model_version}</code>.
            </>
          )}
          {health.status === "stale" && (
            <>
              The job has not run in {health.age_hours?.toFixed(1)} hours. What is below may be out
              of date — this is a stale board, not a quiet week.
            </>
          )}
          {health.status === "never_run" && <>{health.detail}</>}
        </div>
      )}

      {model && (
        <details className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
          <summary className="cursor-pointer font-medium">How this model explains itself</summary>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{model.explanation}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
            <dt className="text-slate-500">Version</dt>
            <dd className="col-span-1 sm:col-span-2">
              <code>{model.version}</code>
            </dd>
            <dt className="text-slate-500">Architecture</dt>
            <dd className="col-span-1 sm:col-span-2">{model.config}</dd>
            <dt className="text-slate-500">Inputs</dt>
            <dd className="col-span-1 sm:col-span-2">{model.feature_names.join(", ")}</dd>
            <dt className="text-slate-500">Corpus</dt>
            <dd className="col-span-1 sm:col-span-2">
              <code>{model.corpus_fingerprint}</code>
            </dd>
          </dl>
        </details>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <div>
          <label
            htmlFor="week"
            className="block text-xs font-medium uppercase tracking-wide text-slate-500"
          >
            Week
          </label>
          <select
            id="week"
            value={week ?? ""}
            onChange={(event) => setWeek(event.target.value === "" ? null : Number(event.target.value))}
            className="mt-1 rounded border border-slate-400 px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="">Current{board?.week ? ` (week ${board.week})` : ""}</option>
            {WEEKS.map((n) => (
              <option key={n} value={n}>
                Week {n}
              </option>
            ))}
          </select>
        </div>

        {/*
          The live record, and the reason it can read "0 scored" next to sixteen finished games:
          every scored game so far is backfilled, and a backfilled prediction never counts toward
          the live trial. Saying that here is the difference between a reader thinking the number is
          broken and understanding what it is measuring.
        */}
        {record && (
          <p className="max-w-prose text-sm text-slate-600 dark:text-slate-400">
            {record.scored > 0 ? (
              <>
                Live record: <strong>{record.correct ?? 0}</strong> of{" "}
                <strong>{record.scored}</strong>
                {/*
                  The interval, never the bare percentage. One game in, the point estimate is 100%
                  and the interval runs from 21% -- printing only the first number would be the most
                  misleading thing on this page.
                */}
                {record.accuracy_95_low !== undefined && record.accuracy_95_high !== undefined && (
                  <>
                    {" "}
                    — somewhere between{" "}
                    <strong>{(record.accuracy_95_low * 100).toFixed(0)}%</strong> and{" "}
                    <strong>{(record.accuracy_95_high * 100).toFixed(0)}%</strong> with 95%
                    confidence
                  </>
                )}
                . Log loss {record.log_loss?.toFixed(4)}
                {record.constant_log_loss !== undefined
                  ? ` against ${record.constant_log_loss.toFixed(4)} for always predicting the base rate.`
                  : record.coin_flip_log_loss !== undefined
                    ? ` against ${record.coin_flip_log_loss.toFixed(4)} for a coin flip.`
                    : "."}{" "}
                {record.note}
              </>
            ) : (
              <>
                Live record: <strong>0</strong> games scored so far.{" "}
                {record.backfilled_predictions > 0 && (
                  <>
                    The {record.backfilled_predictions} finished games were backfilled and never
                    count toward it.
                  </>
                )}
              </>
            )}
          </p>
        )}
      </div>

      {loading && !board && <p>Loading predictions…</p>}
      {error && (
        <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm dark:border-red-800 dark:bg-red-950">
          Could not reach the NFL service: {error}
        </p>
      )}

      {board && (
        <div className="grid gap-6 lg:grid-cols-2">
          <NflBoard
            predictions={board.predictions}
            selectedGameId={selected}
            onSelect={setSelected}
          />
          <div className="lg:sticky lg:top-6 lg:self-start">
            <SensitivityPanel
              gameId={selected}
              feature={feature}
              onFeatureChange={setFeature}
            />
          </div>
        </div>
      )}
    </main>
  );
}
