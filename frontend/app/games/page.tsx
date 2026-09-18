import { redirect } from "next/navigation";

/**
 * `/games` was the predictions index until 2026-09-17, when it became the home page.
 *
 * Kept as a redirect rather than deleted. It was the only route anyone had reason to bookmark, it is
 * what `GameDetail`'s back link pointed at for a month, and a 404 here would be indistinguishable
 * from the app being broken. The sibling `/games/[gameId]` route is untouched, so every link into a
 * single game still resolves directly.
 */
export default function GamesIndexRedirect() {
  redirect("/");
}
