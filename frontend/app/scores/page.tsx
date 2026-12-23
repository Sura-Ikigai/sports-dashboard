"use client";

import Link from "next/link";

import { useFetch } from "@/hooks/useFetch";
import { usePolling } from "@/hooks/usePolling";
import { GameCard } from "@/components/GameCard";
import { TeamSearch } from "@/components/TeamSearch";
import { SportSwitcher } from "@/components/nfl/SportSwitcher";

interface Team {
  id: number;
  name: string;
  logo_url: string | null;
}

interface Game {
  id: number;
  external_id: string;
  home_team: Team;
  away_team: Team;
  home_score: number | null;
  away_score: number | null;
  status: string;
}

interface Favorite {
  team_id: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function Dashboard() {
  const { data: games, loading: gamesLoading, error, refetch } = useFetch<Game[]>(`${API_URL}/nba/games`);
  const { data: favorites, loading: favoritesLoading } = useFetch<Favorite[]>(`${API_URL}/nba/favorites`);

  usePolling(refetch, 30000);

  if ((gamesLoading && !games) || (favoritesLoading && !favorites)) return <div className="p-8">Loading games...</div>;
  if (error) return <div className="p-8">Error: {error}</div>;

  const favoritedTeamIds = new Set(favorites?.map((f) => f.team_id) ?? []);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 px-8 pt-8">
        <div>
          <h1 className="text-2xl font-semibold">NBA live scores</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Synced from ESPN. For what the model expects,{" "}
            <Link
              href="/"
              className="text-sky-700 underline underline-offset-4 hover:text-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:text-sky-400 dark:hover:text-sky-300"
            >
              see the predictions
            </Link>
            .
          </p>
        </div>
        <SportSwitcher active="nba" />
      </header>
      <main className="p-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        <TeamSearch />
        {games?.map((game) => (
          <GameCard key={game.id} game={game} favoritedTeamIds={favoritedTeamIds} />
        ))}
      </main>
    </>
  );
}
