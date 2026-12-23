/**
 * The page masthead: a kicker, a headline set large in the serif, an optional dek, and a heavy
 * double rule beneath -- the one loud element on each page, so everything under it can stay quiet.
 *
 * `aside` sits opposite the kicker (the sport switcher, usually). `headingId` exists because the
 * game page's headline also names its region (`aria-labelledby`), and a test finds the region by it.
 */

import type { ReactNode } from "react";

export function Masthead({
  kicker,
  title,
  dek,
  aside,
  headingId,
  children,
}: {
  readonly kicker: ReactNode;
  readonly title: ReactNode;
  readonly dek?: ReactNode;
  readonly aside?: ReactNode;
  readonly headingId?: string;
  readonly children?: ReactNode;
}) {
  return (
    <header className="space-y-4 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink pb-2">
        <p className="kicker text-accent">{kicker}</p>
        {aside}
      </div>
      <h1
        id={headingId}
        className="font-serif text-4xl leading-[1.02] font-medium tracking-tight text-balance sm:text-6xl"
      >
        {title}
      </h1>
      {dek && (
        <div className="max-w-2xl font-serif text-lg leading-snug text-muted italic sm:text-xl">
          {dek}
        </div>
      )}
      {children}
      <div className="double-rule pt-2" aria-hidden="true" />
    </header>
  );
}
