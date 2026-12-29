"use client";

import { useCallback, useState } from "react";
import { useCatalogue } from "@/lib/catalogue";
import { GameProvider, useGame } from "@/lib/game";
import { useHeartbeat } from "@/lib/use-heartbeat";
import type { Catalogue } from "@/lib/catalogue";
import { AuthDialog } from "./AuthDialog";
import { BalanceBar } from "./BalanceBar";
import { CatalogueBrowser } from "./CatalogueBrowser";
import { Receipt } from "./Receipt";
import { SignupGate } from "./SignupGate";

export function Game() {
  const { data, error } = useCatalogue();
  useHeartbeat(true);

  if (error) return <p className="p-8 text-center text-rose-600">Couldn&apos;t load the catalogue ({error}).</p>;
  if (!data) return <p className="p-8 text-center text-zinc-500">Loading the shop…</p>;

  return (
    <GameProvider items={data.byId}>
      <GameScreen data={data} />
    </GameProvider>
  );
}

function GameScreen({ data }: { data: Catalogue }) {
  const { syncError } = useGame();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [auth, setAuth] = useState<null | "signup" | "login">(null);
  const onBlocked = useCallback(() => setGateOpen(true), []);

  return (
    <>
      <BalanceBar onReceipt={() => setReceiptOpen(true)} onAccount={() => setAuth("login")} />
      {data.file.builtFrom === "sample" && (
        <p className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
          Sample catalogue ({data.items.length} items). Add data/item-catalogue.csv for all 5,014.
        </p>
      )}
      {syncError && (
        <p role="status" className="bg-rose-100 px-4 py-1 text-center text-xs text-rose-900">
          {syncError} Your balance was refreshed from the server.
        </p>
      )}
      <CatalogueBrowser catalogue={data} onBlocked={onBlocked} />
      <Receipt catalogue={data} open={receiptOpen} onClose={() => setReceiptOpen(false)} />
      <SignupGate
        open={gateOpen}
        onClose={() => setGateOpen(false)}
        onSignUp={() => {
          setGateOpen(false);
          setAuth("signup");
        }}
      />
      {auth && <AuthDialog key={auth} open initialMode={auth} onClose={() => setAuth(null)} />}
    </>
  );
}
