/**
 * Types and URLs for the **NFL** model's API.
 *
 * ## Why this is a second base URL and not a second path on the first one
 *
 * The NFL model is a separate service, in a separate repo, with its own database. The NBA model is
 * frozen for a live trial opening 2026-10-20, and the boundary exists so NFL work cannot disturb it.
 * The frontend is the one shared surface, so it is the one place that knows about both.
 *
 * `NEXT_PUBLIC_NFL_API_URL` is the only base for NFL calls, exactly as `NEXT_PUBLIC_API_URL` is for
 * NBA. Nothing here hardcodes a host -- that is the project invariant, and it is what made adding a
 * second service a config change rather than a rewrite.
 *
 * ## The shapes are deliberately not the NBA's
 *
 * There is no `Factor`, no `intercept`, no `coefficients`. The NBA model is linear, which is what
 * lets its waterfall be exact arithmetic that sums to the total. The NFL model is a neural network
 * and has no such decomposition. Pretending otherwise -- shipping a SHAP estimate in a shape that
 * looks like the NBA's exact one -- would be the most misleading thing this surface could do.
 * Its explanation is the response curve instead: see `SensitivityCurve`.
 */

const NFL_API_URL = process.env.NEXT_PUBLIC_NFL_API_URL;

export interface NflPrediction {
  readonly game_id: string;
  readonly season: number;
  readonly week: number;
  readonly kickoff: string;
  readonly as_of: string;
  readonly home_team: string;
  readonly away_team: string;
  readonly home_win_probability: number;
  readonly model_version: string;
  /**
   * True when the prediction was computed after the game had already kicked off.
   *
   * Its features are honestly as-of, but the model was built while the outcome was known, so it is
   * a backtest row and never a track-record row. The surface must say so rather than mixing them.
   */
  readonly backfilled: boolean;
  readonly neutral_site: boolean;
  readonly features: Readonly<Record<string, number>>;

  /**
   * Where the game is, derived by the service from stored results rather than from a clock read.
   *
   * A game with a final score is `final`; one past its kickoff without a score is `in_progress`.
   * That ordering is deliberate -- "past kickoff means played" would call a game final an hour
   * after it started, which is when a reader is most likely to be looking at it.
   */
  readonly status: "scheduled" | "in_progress" | "final";
  readonly home_score: number | null;
  readonly away_score: number | null;
  /** 1 home win, 0 away win, **0.5 a tie**. Never derive this from the two scores. */
  readonly home_result: number | null;
  /**
   * Whether the model's favourite won. Computed by the service, and `null` for both an unfinished
   * game and a tie.
   *
   * It is not computed here on purpose. The obvious client-side version is
   * `home_score > away_score`, which scores every tie as an away win -- the one silent bug this
   * project names explicitly. Moving it into TypeScript would not make it safe, so the browser is
   * told the answer rather than trusted to work it out.
   */
  readonly correct: boolean | null;
}

export interface NflUpcomingResponse {
  readonly model_version: string;
  readonly count: number;
  readonly predictions: readonly NflPrediction[];
}

export interface NflWeekResponse {
  readonly season: number;
  readonly week: number | null;
  readonly requested_week: number | null;
  readonly count: number;
  readonly predictions: readonly NflPrediction[];
  readonly detail?: string;
}

export interface NflTrackRecordResponse {
  readonly season: number;
  readonly model_version: string;
  readonly live_predictions: number;
  readonly backfilled_predictions: number;
  readonly scored: number;
  readonly note?: string;
  readonly log_loss?: number;
  readonly accuracy?: number;
  /** Wilson bounds. Always present when `accuracy` is, and the half of the pair worth reading. */
  readonly accuracy_95_low?: number;
  readonly accuracy_95_high?: number;
  readonly correct?: number;
  readonly coin_flip_log_loss?: number;
  /**
   * Optional on purpose: the diagnostics below are **withheld** until there are enough games, and
   * `diagnostics_withheld` carries the reason.
   *
   * The fitted constant is the one that matters. It is measured on the same games it is scored
   * against, which is right at scale and degenerate at the start of a trial — on one game it
   * predicts that outcome with certainty and scores 0.0, reading as though the model were being
   * crushed by a baseline that is really just the result already in hand.
   */
  readonly auc?: number | null;
  readonly expected_calibration_error?: number;
  readonly base_rate_bias?: number;
  readonly constant_log_loss?: number;
  readonly diagnostics_withheld?: string;
}

/** The bounds a feature was actually observed within, used to clamp the sliders. */
export interface FeatureRange {
  readonly low: number;
  readonly high: number;
  readonly min: number;
  readonly max: number;
  readonly median: number;
}

export interface NflModelResponse {
  readonly version: string;
  readonly arm: string;
  readonly config: string;
  readonly feature_names: readonly string[];
  readonly feature_ranges: Readonly<Record<string, FeatureRange>>;
  readonly corpus_fingerprint: string;
  readonly trained_on: Readonly<Record<string, unknown>>;
  readonly frozen_at: string;
  readonly trial_season: number;
  readonly explanation: string;
}

export interface NflHealthResponse {
  readonly status: "ok" | "stale" | "never_run";
  readonly last_run?: string;
  readonly age_hours?: number;
  readonly stale_after_hours?: number;
  readonly predictions_written?: number;
  readonly model_version: string;
  readonly detail?: string;
}

export interface SensitivityPoint {
  readonly value: number;
  readonly probability: number;
}

export interface SensitivityCurve {
  readonly game_id: string;
  readonly home_team: string;
  readonly away_team: string;
  readonly feature: string;
  readonly current_value: number;
  readonly baseline_probability: number;
  readonly bounds: FeatureRange;
  readonly curve: readonly SensitivityPoint[];
}

export const nflUpcomingUrl = (limit = 32) =>
  `${NFL_API_URL}/predictions/upcoming?limit=${limit}`;

/**
 * One week of games, played or not.
 *
 * The board's primary call. `nflUpcomingUrl` filters to future kickoffs, so a game leaves it the
 * moment it starts -- exactly when someone watching wants to see what the model said. Omitting
 * `week` asks the service for the current one, which it derives from which games have final scores
 * rather than from today's date, so a week stays current while its last game is still being played.
 */
export const nflWeekUrl = (week?: number, season?: number) => {
  const params = new URLSearchParams();
  if (week !== undefined) params.set("week", String(week));
  if (season !== undefined) params.set("season", String(season));
  const query = params.toString();
  return `${NFL_API_URL}/predictions/week${query ? `?${query}` : ""}`;
};

export const nflTrackRecordUrl = () => `${NFL_API_URL}/track-record`;

export const nflModelUrl = () => `${NFL_API_URL}/model`;

export const nflHealthUrl = () => `${NFL_API_URL}/health`;

export const nflSensitivityUrl = (gameId: string, feature: string, steps = 41) =>
  `${NFL_API_URL}/sensitivity?game_id=${encodeURIComponent(gameId)}` +
  `&feature=${encodeURIComponent(feature)}&steps=${steps}`;

/**
 * Human labels for the model's inputs.
 *
 * The raw names are honest but unreadable on a page. Anything not listed falls back to its raw name
 * rather than being hidden, so adding a feature to the model cannot silently drop it from the UI.
 */
export const FEATURE_LABELS: Readonly<Record<string, string>> = {
  off_rating_diff: "Offence rating gap",
  def_rating_diff: "Defence rating gap",
  rest_diff: "Rest days gap",
  div_game: "Divisional game",
  home_games_used: "Home games of form",
  away_games_used: "Away games of form",
};

export const featureLabel = (name: string) => FEATURE_LABELS[name] ?? name;

/**
 * The features worth putting a slider on.
 *
 * `home_games_used` and `away_games_used` are how much evidence is behind the rolling estimate, not
 * a property of the matchup -- moving them asks "what if this team had played a different number of
 * games", which is not a question anyone means to ask.
 */
export const ADJUSTABLE_FEATURES = ["off_rating_diff", "def_rating_diff", "rest_diff"] as const;
