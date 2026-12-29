import { ShopSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <ShopSkeleton />
    </main>
  );
}
