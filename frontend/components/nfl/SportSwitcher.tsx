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
 */

import Link from "next/link";

const BASE =
  "px-4 py-2 text-sm font-medium rounded-md transition-colors focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-400";

const ACTIVE = "bg-sky-600 text-white";
const INACTIVE =
  "text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700";

export type Sport = "nba" | "nfl";

export function SportSwitcher({ active }: { readonly active: Sport }) {
  return (
    <nav aria-label="Sport" className="flex items-center gap-2">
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
