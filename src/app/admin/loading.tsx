import { Skeleton, StatTilesSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-8 dark:bg-zinc-950">
      <div className="mx-auto max-w-3xl">
        <Skeleton className="h-7 w-56" />
        <StatTilesSkeleton />
      </div>
    </main>
  );
}
