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
  nflUpcomingUrl,
  type NflHealthResponse,
  type NflModelResponse,
  type NflUpcomingResponse,
} from "@/lib/api/nfl";

export default function NflPage() {
  const { data: upcoming, loading, error } = useFetch<NflUpcomingResponse>(nflUpcomingUrl(64));
  const { data: model } = useFetch<NflModelResponse>(nflModelUrl());
  const { data: health } = useFetch<NflHealthResponse>(nflHealthUrl());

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

      {loading && !upcoming && <p>Loading predictions…</p>}
      {error && (
        <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm dark:border-red-800 dark:bg-red-950">
          Could not reach the NFL service: {error}
        </p>
      )}

      {upcoming && (
        <div className="grid gap-6 lg:grid-cols-2">
          <NflBoard
            predictions={upcoming.predictions}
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
