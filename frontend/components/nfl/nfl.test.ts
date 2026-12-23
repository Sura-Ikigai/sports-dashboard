/**
 * Tests for the NFL surface's pure logic, plus the boundary rule.
 *
 * The boundary test mirrors the one the NBA prediction components carry: components must not name a
 * URL, because "every call goes through the api module" is only true if something checks. It is
 * paired with a control proving the scanner can see a violation when one is there.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { favouredSide, groupByWeek, scoreline, strength, verdict } from "./NflBoard";
import { curvePath } from "./SensitivityPanel";
import type { NflPrediction } from "@/lib/api/nfl";

const base: NflPrediction = {
  game_id: "2026_02_CAR_ATL",
  season: 2026,
  week: 2,
  kickoff: "2026-09-20T17:00:00+00:00",
  as_of: "2026-09-18T17:00:00+00:00",
  home_team: "ATL",
  away_team: "CAR",
  home_win_probability: 0.524,
  model_version: "a23cd456f184",
  backfilled: false,
  neutral_site: false,
  features: {},
  status: "scheduled",
  home_score: null,
  away_score: null,
  home_result: null,
  correct: null,
};

const make = (over: Partial<NflPrediction>): NflPrediction => ({ ...base, ...over });

describe("favouredSide", () => {
  it("names the home team when the home probability is above a coin flip", () => {
    expect(favouredSide(make({ home_win_probability: 0.66 }))).toEqual({
      team: "ATL",
      probability: 0.66,
    });
  });

  it("names the away team and flips the probability when the home side is the underdog", () => {
    // The bug this prevents: showing 0.34 next to the away team's name, which reads as the away
    // team having a 34% chance when it is in fact the favourite.
    const result = favouredSide(make({ home_win_probability: 0.34 }));
    expect(result.team).toBe("CAR");
    // `toBeCloseTo`, not `toEqual`: 1 - 0.34 is 0.6599999999999999 in binary floating point, and
    // pinning the exact bits would make this test about IEEE 754 rather than about direction.
    expect(result.probability).toBeCloseTo(0.66, 10);
  });

  it("treats an exact coin flip as the home side rather than crashing or picking arbitrarily", () => {
    expect(favouredSide(make({ home_win_probability: 0.5 })).team).toBe("ATL");
  });
});

describe("strength", () => {
  it("is coarse on purpose", () => {
    expect(strength(0.51)).toBe("Toss-up");
    expect(strength(0.58)).toBe("Lean");
    expect(strength(0.66)).toBe("Clear");
    expect(strength(0.8)).toBe("Strong");
  });

  it("does not claim more resolution than the sealed evaluation supports", () => {
    // Accuracy moved ten points between 2024 and 2025 on identical frozen weights, so two
    // probabilities a single point apart must not get different labels.
    expect(strength(0.6)).toBe(strength(0.61));
  });
});

describe("groupByWeek", () => {
  it("orders weeks ascending and games within a week by kickoff", () => {
    const rows = [
      make({ game_id: "c", week: 3, kickoff: "2026-09-27T17:00:00+00:00" }),
      make({ game_id: "b", week: 2, kickoff: "2026-09-20T20:00:00+00:00" }),
      make({ game_id: "a", week: 2, kickoff: "2026-09-20T17:00:00+00:00" }),
    ];
    const grouped = groupByWeek(rows);
    expect(grouped.map(([week]) => week)).toEqual([2, 3]);
    expect(grouped[0][1].map((p) => p.game_id)).toEqual(["a", "b"]);
  });

  it("returns nothing for an empty list rather than a phantom week", () => {
    expect(groupByWeek([])).toEqual([]);
  });
});

describe("curvePath", () => {
  it("emits one move and then line segments", () => {
    const path = curvePath([
      { value: -0.2, probability: 0.3 },
      { value: 0, probability: 0.5 },
      { value: 0.2, probability: 0.7 },
    ]);
    expect(path.startsWith("M")).toBe(true);
    expect(path.match(/L/g)).toHaveLength(2);
  });

  it("puts a higher probability higher on the page", () => {
    // SVG y grows downward, so a higher probability must produce a *smaller* y.
    const path = curvePath([
      { value: 0, probability: 0.1 },
      { value: 1, probability: 0.9 },
    ]);
    const ys = [...path.matchAll(/[ML][\d.]+,([\d.]+)/g)].map((m) => Number(m[1]));
    expect(ys[1]).toBeLessThan(ys[0]);
  });

  it("survives a flat curve without dividing by zero", () => {
    const path = curvePath([
      { value: 0.5, probability: 0.5 },
      { value: 0.5, probability: 0.5 },
    ]);
    expect(path).not.toContain("NaN");
  });

  it("returns an empty path for no points", () => {
    expect(curvePath([])).toBe("");
  });
});

describe("the URL boundary", () => {
  const dir = __dirname;
  const componentSources = readdirSync(dir)
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => [f, readFileSync(join(dir, f), "utf8")] as const);

  const ABSOLUTE = /https?:\/\/[^\s"'`]+/g;

  it("has components to scan", () => {
    // Without this, the check below would pass on an empty directory and prove nothing.
    expect(componentSources.length).toBeGreaterThan(0);
  });

  it("names no absolute URL in any NFL component", () => {
    const offenders = componentSources
      .map(([name, src]) => [name, src.match(ABSOLUTE) ?? []] as const)
      .filter(([, hits]) => hits.length > 0);
    expect(offenders).toEqual([]);
  });

  it("would notice one if it were there", () => {
    // The control. A scanner that silently matches nothing looks exactly like compliance.
    const planted = `const url = "http://localhost:8100/predictions/upcoming";`;
    expect(planted.match(ABSOLUTE)).not.toBeNull();
  });

  it("reads its base URL from the environment, never a literal host", () => {
    const api = readFileSync(join(dir, "..", "..", "lib", "api", "nfl.ts"), "utf8");
    expect(api).toContain("process.env.NEXT_PUBLIC_NFL_API_URL");
    expect(api).not.toMatch(/https?:\/\/localhost/);
  });
});

describe("scoreline", () => {
  it("is absent until there is a score, rather than showing a placeholder", () => {
    // A dash reads as a zero at a glance. Nothing is the honest rendering of "not yet".
    expect(scoreline(make({ status: "scheduled" }))).toBeNull();
    expect(scoreline(make({ status: "in_progress" }))).toBeNull();
  });

  it("reads away-at-home, matching the order of the matchup above it", () => {
    expect(
      scoreline(make({ status: "final", away_score: 30, home_score: 31 })),
    ).toBe("CAR 30 — ATL 31");
  });
});

describe("verdict", () => {
  it("says nothing about a game that has not finished", () => {
    expect(verdict(make({ status: "scheduled" }))).toBeNull();
    expect(verdict(make({ status: "in_progress" }))).toBeNull();
  });

  it("reports the service's call rather than recomputing it", () => {
    expect(verdict(make({ status: "final", correct: true }))?.label).toBe("Model was right");
    expect(verdict(make({ status: "final", correct: false }))?.label).toBe("Model was wrong");
  });

  it("calls a tie neither right nor wrong", () => {
    // `correct` is null for a tie as well as for an unfinished game. Rendering that as a miss is
    // the same silent bug the service refuses to commit -- roughly 0.7% of NFL games, always wrong
    // in the same direction, invisible in any aggregate.
    const tie = verdict(make({ status: "final", home_result: 0.5, correct: null }));
    expect(tie?.label).toBe("Tie — neither");
  });
});
