import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "Visitor dashboard",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <main id="main" tabIndex={-1} className="min-h-screen bg-zinc-50 px-4 py-8 text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100">
      <Providers>
        <AdminDashboard />
      </Providers>
    </main>
  );
}
