"use client";

/**
 * The fenced what-if panel (T-034, D-040, stories 25-27).
 *
 * ## The fence has to survive a screenshot with no surrounding text
 *
 * That is the requirement, and it rules out the obvious design. The obvious design is to let the
 * visitor move a control and watch the *main* waterfall respond -- which is lovely, and which
 * produces a screenshot of what looks exactly like the model's real prediction. So the real
 * prediction on this page never moves. Everything hypothetical is computed and shown **inside this
 * panel**, and the panel is marked in four ways that all survive being cropped out of context:
 *
 *   1. a diagonal-stripe background, which no real panel on this surface has;
 *   2. a dashed border, likewise;
 *   3. a badge reading "HYPOTHETICAL — not recorded, not scored", adjacent to the numbers rather
 *      than in a heading far above them;
 *   4. the actual probability shown right beside the hypothetical one, so the pair is legible as a
 *      comparison rather than as a reading.
 *
 * ## Never persisted, never counted -- and that is structural, not a promise
 *
 * Hypothetical state lives in `useState` and nowhere else. This module contains no `fetch`, no
 * `localStorage`, no `sessionStorage`, and no router write, and `WhatIfPanel.test.tsx` asserts both
 * *behaviourally* -- it drives every control and fails if a single network request is made -- and by
 * scanning this file's source. The behavioural test is the one that would catch a persistence path
 * added three components deep, which a source scan would not.
 *
 * ## Why the scoring happens here at all
 *
 * `lib/scoring/score.ts` is a second implementation of the model's arithmetic, which D-011 forbids
 * and D-041 permits on the condition that T-033's contract gate holds it to the Python one. This
 * panel is the reason that exception was taken: a round trip per slider drag would be slow, and
 * would put a scoring request into a service whose whole security property is that it has no write
 * path. What is recomputed here is the arithmetic over changed **values** -- never the features
 * themselves, which stay a single implementation behind their property test.
 */

import { useMemo, useState } from "react";

import type { Factor, LinearModelResponse } from "./types";
import { decompose, withValues, type LinearModel } from "@/lib/scoring/score";
import { presentationFor, rangeFor } from "@/lib/scoring/presentation";
import { ContributionWaterfall } from "./ContributionWaterfall";

function baseValues(factors: readonly Factor[]): Record<string, number> {
  return Object.fromEntries(factors.map((f) => [f.name, f.value]));
}

function formatPercent(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`;
}

export function WhatIfPanel({
  model,
  factors,
  actualProbability,
}: {
  model: LinearModelResponse;
  factors: readonly Factor[];
  actualProbability: number;
}) {
  const actual = useMemo(() => baseValues(factors), [factors]);
  const [values, setValues] = useState<Record<string, number>>(actual);

  const changed = useMemo(
    () => Object.keys(actual).filter((name) => values[name] !== actual[name]),
    [actual, values],
  );

  const scored = useMemo(() => {
    try {
      return decompose(model as LinearModel, values);
    } catch {
      // A model the API returned in a shape the scorer refuses. The page still renders the real
      // prediction; only the hypothetical half is unavailable, and saying so beats a blank panel.
      return null;
    }
  }, [model, values]);

  const set = (name: string, value: number) =>
    setValues((current) => withValues(current, { [name]: value }));

  const delta = scored ? scored.homeWinProbability - actualProbability : 0;

  return (
    <section
      aria-labelledby="what-if-heading"
      className="border-2 border-dashed border-proof p-5 sm:p-6"
      style={{
        // A repeating gradient rather than an image: it survives a screenshot, needs no asset, and
        // renders in both themes because the stripe is mixed from the theme's own proof colour.
        backgroundImage:
          "repeating-linear-gradient(45deg, color-mix(in srgb, var(--proof) 8%, transparent) 0 10px, transparent 10px 20px)",
      }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 id="what-if-heading" className="font-serif text-3xl font-medium italic">
          What if…
        </h2>
        <span className="kicker bg-proof px-2 py-1 text-paper">
          HYPOTHETICAL — NOT RECORDED, NOT SCORED
        </span>
      </div>

      <p className="mb-5 max-w-prose font-serif text-base text-muted">
        Change a factor and watch the probability respond. Nothing here is saved, sent anywhere, or
        counted in the model&rsquo;s accuracy record — the prediction above is unaffected.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {factors.map((factor) => {
          const presentation = presentationFor(factor.name, factor.value);
          const id = `what-if-${factor.name}`;
          const value = values[factor.name];
          const isChanged = value !== factor.value;

          return (
            <div key={factor.name} className="agate border-t border-ink bg-paper/80 p-3">
              <label htmlFor={id} className="block text-sm font-semibold">
                {presentation.label}
                {isChanged && (
                  <span className="kicker ml-2 border border-proof px-1.5 py-0.5 text-proof">
                    changed
                  </span>
                )}
              </label>
              <p className="mt-1 font-serif text-sm text-muted">{presentation.description}</p>

              {presentation.control === "binary" ? (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id={id}
                    type="checkbox"
                    className="ed-focus h-4 w-4 accent-[var(--proof)]"
                    checked={value >= 0.5}
                    onChange={(event) => set(factor.name, event.target.checked ? 1 : 0)}
                  />
                  <span className="text-sm">{presentation.format(value)}</span>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-3">
                  <input
                    id={id}
                    type="range"
                    className="ed-focus w-full accent-[var(--proof)]"
                    {...rangeFor(factor.name, factor.value)}
                    value={value}
                    onChange={(event) => set(factor.name, Number(event.target.value))}
                  />
                  <output htmlFor={id} className="w-20 shrink-0 text-right text-sm">
                    {presentation.format(value)}
                  </output>
                </div>
              )}
              <p className="mt-1 text-xs text-muted">
                actually <span className="tabular-nums">{presentation.format(factor.value)}</span>
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setValues(actual)}
          disabled={changed.length === 0}
          className="kicker ed-focus border border-ink px-3 py-1.5 text-ink transition-colors hover:bg-ink hover:text-paper disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink"
        >
          Reset to the actual values
        </button>
        <span className="font-serif text-sm text-muted italic">
          {changed.length === 0
            ? "Nothing changed yet — this matches the real prediction."
            : `${changed.length} factor${changed.length === 1 ? "" : "s"} changed.`}
        </span>
      </div>

      <div
        aria-live="polite"
        className="mt-5 border-2 border-dashed border-proof bg-paper p-4 sm:p-5"
      >
        {scored === null ? (
          <p className="text-sm">
            The model parameters could not be used to score a hypothetical. The real prediction above
            is unaffected.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <div>
                <div className="kicker text-muted">Actual</div>
                <div className="font-serif text-3xl font-medium tabular-nums">
                  {formatPercent(actualProbability)}
                </div>
              </div>
              <div>
                <div className="kicker text-proof">Hypothetical</div>
                <div className="font-serif text-5xl font-medium tabular-nums text-proof italic">
                  {formatPercent(scored.homeWinProbability)}
                </div>
              </div>
              <div>
                <div className="kicker text-muted">Difference</div>
                <div className="font-serif text-3xl font-medium tabular-nums">
                  {delta > 0 ? "+" : delta < 0 ? "−" : ""}
                  {Math.abs(delta * 100).toFixed(1)} pts
                </div>
              </div>
            </div>
            <p className="mt-2 font-serif text-sm text-muted italic">
              Home win probability under the changed factors. The model never made this prediction.
            </p>

            {changed.length > 0 && (
              <div className="mt-4">
                <ContributionWaterfall
                  baselineLogit={scored.baselineLogit}
                  logit={scored.logit}
                  factors={factors.map((factor) => ({
                    name: factor.name,
                    value: values[factor.name],
                    contribution: scored.contributions[factor.name],
                  }))}
                  caption="How each factor would move a hypothetical prediction"
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
