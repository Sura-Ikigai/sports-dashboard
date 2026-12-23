"use client";

/**
 * The sport selector.
 *
 * Two models, two services, one surface. This is the only component that knows both exist, which is
 * the point: everything below it is sport-specific and does not have to branch.
 *
 * The NBA and NFL entries are deliberately not styled as equivalent products. They are at different
 * stages -- the NBA model is frozen and entering a full-season trial, the NFL one is an experiment
 * mid-season -- and a switcher that implied parity would be the first small lie on the page.
 *
 * Set as a newspaper's section index: condensed capitals, the current section underscored in the
 * accent rather than filled like a button.
 */

import Link from "next/link";

const BASE = "kicker ed-focus border-b-2 pb-0.5 transition-colors";

const ACTIVE = "border-accent text-ink";
const INACTIVE = "border-transparent text-muted hover:text-ink";

export type Sport = "nba" | "nfl";

export function SportSwitcher({ active }: { readonly active: Sport }) {
  return (
    <nav aria-label="Sport" className="flex items-center gap-5">
      <Link
        href="/"
        aria-current={active === "nba" ? "page" : undefined}
        className={`${BASE} ${active === "nba" ? ACTIVE : INACTIVE}`}
      >
        NBA
      </Link>
      <Link
        href="/nfl"
        aria-current={active === "nfl" ? "page" : undefined}
        className={`${BASE} ${active === "nfl" ? ACTIVE : INACTIVE}`}
      >
        NFL
      </Link>
    </nav>
  );
}
