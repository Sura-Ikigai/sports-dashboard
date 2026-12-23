"use client";

/**
 * The NFL model's explanation surface.
 *
 * ## Why this is not a waterfall
 *
 * The NBA model is linear on purpose, and that is what makes its waterfall a *decomposition*: every
 * contribution is exact arithmetic and the parts sum to the total. The NFL model is a neural network
 * and has no such property. Shipping a SHAP chart in the same visual language would imply the same
 * guarantee while delivering an estimate of a local linear approximation, which is the most
 * misleading thing this page could do.
 *
 * So the explanation is the model's actual response: hold everything else at this game's real
 * values, move one input across the range the model was fitted on, and draw what comes back. That
 * shows the *shape* of the response including any curvature — which is the whole reason a network
 * was used instead of the linear model.
 *
 * ## The curve stops where the evidence stops
 *
 * A logistic model extrapolates monotonically and sanely no matter how absurd the input. A network
 * saturates to a confident number that means nothing: at an offence-rating gap of 5.0 — roughly
 * twenty times anything ever observed — this model returns a probability of 1.0000. So the sweep is
 * bounded by the 1st and 99th percentiles of what the model actually saw, and the bound is stated
 * rather than silently applied.
 */

import { useMemo } from "react";

import { useFetch } from "@/hooks/useFetch";
import {
  ADJUSTABLE_FEATURES,
  featureLabel,
  nflSensitivityUrl,
  type SensitivityCurve,
} from "@/lib/api/nfl";

const CARD =
  "rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4";

const W = 520;
const H = 200;
const PAD = { top: 12, right: 12, bottom: 28, left: 40 };

export function curvePath(
  curve: readonly { value: number; probability: number }[],
): string {
  if (curve.length === 0) return "";
  const xs = curve.map((p) => p.value);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const span = hi - lo || 1;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  return curve
    .map((p, i) => {
      const x = PAD.left + ((p.value - lo) / span) * innerW;
      // Probability runs 0 at the bottom to 1 at the top.
      const y = PAD.top + (1 - p.probability) * innerH;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

export function SensitivityPanel({
  gameId,
  feature,
  onFeatureChange,
}: {
  readonly gameId: string | null;
  readonly feature: string;
  readonly onFeatureChange: (feature: string) => void;
}) {
  const url = gameId ? nflSensitivityUrl(gameId, feature) : "";
  const { data, loading, error } = useFetch<SensitivityCurve>(url);

  const path = useMemo(() => (data ? curvePath(data.curve) : ""), [data]);

  if (!gameId) {
    return (
      <div className={`${CARD} text-sm text-slate-600 dark:text-slate-300`}>
        Pick a game to see how the model responds to each input.
      </div>
    );
  }
  if (loading && !data) return <div className={CARD}>Loading response curve…</div>;
  if (error) return <div className={CARD}>Could not load the curve: {error}</div>;
  if (!data) return null;

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const xs = data.curve.map((p) => p.value);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const span = hi - lo || 1;
  const currentX = PAD.left + ((data.current_value - lo) / span) * innerW;
  const currentY = PAD.top + (1 - data.baseline_probability) * innerH;

  return (
    <div className={CARD}>
      <h2 className="text-sm font-semibold">
        {data.away_team} @ {data.home_team} — response curve
      </h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Everything except one input is held at this game&rsquo;s real values. This is the model
        itself, queried — not an estimate of it.
      </p>

      <div
        role="group"
        aria-label="Input to vary"
        className="mt-3 flex flex-wrap gap-2"
      >
        {ADJUSTABLE_FEATURES.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onFeatureChange(name)}
            aria-pressed={name === feature}
            className={`rounded px-2 py-1 text-xs ${
              name === feature
                ? "bg-sky-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
            }`}
          >
            {featureLabel(name)}
          </button>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full"
        role="img"
        aria-label={`Home win probability against ${featureLabel(data.feature)}`}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((p) => {
          const y = PAD.top + (1 - p) * innerH;
          return (
            <g key={p}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-700"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[9px]"
              >
                {(p * 100).toFixed(0)}%
              </text>
            </g>
          );
        })}

        <path d={path} className="stroke-sky-600 dark:stroke-sky-400" strokeWidth={2} fill="none" />

        <circle cx={currentX} cy={currentY} r={4} className="fill-amber-500" />
        <text
          x={currentX}
          y={currentY - 8}
          textAnchor="middle"
          className="fill-amber-600 text-[9px] dark:fill-amber-400"
        >
          now
        </text>

        <text
          x={PAD.left}
          y={H - 8}
          className="fill-slate-500 text-[9px]"
        >
          {lo.toFixed(3)}
        </text>
        <text x={W - PAD.right} y={H - 8} textAnchor="end" className="fill-slate-500 text-[9px]">
          {hi.toFixed(3)}
        </text>
        <text x={W / 2} y={H - 8} textAnchor="middle" className="fill-slate-500 text-[9px]">
          {featureLabel(data.feature)}
        </text>
      </svg>

      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Swept between the 1st and 99th percentiles of what the model was fitted on
        ({data.bounds.low.toFixed(3)} to {data.bounds.high.toFixed(3)}). Beyond those the network
        saturates to a confident number with no evidence behind it, so the curve stops rather than
        extrapolating.
      </p>
    </div>
  );
}
