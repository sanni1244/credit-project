"use client";

import { useCallback, useState } from "react";
import { useCatalogue } from "@/lib/catalogue";
import { GameProvider } from "@/lib/game";
import { BalanceBar } from "./BalanceBar";
import { CatalogueBrowser } from "./CatalogueBrowser";
import { Receipt } from "./Receipt";
import { SignupGate } from "./SignupGate";

export function Game() {
  const { data, error } = useCatalogue();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const onBlocked = useCallback(() => setGateOpen(true), []);

  if (error) return <p className="p-8 text-center text-rose-600">Couldn&apos;t load the catalogue ({error}).</p>;
  if (!data) return <p className="p-8 text-center text-zinc-500">Loading the shop…</p>;

  return (
    <GameProvider items={data.byId}>
      <BalanceBar onReceipt={() => setReceiptOpen(true)} />
      {data.file.builtFrom === "sample" && (
        <p className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
          Sample catalogue ({data.items.length} items). Add data/item-catalogue.csv for all 5,014.
        </p>
      )}
      <CatalogueBrowser catalogue={data} onBlocked={onBlocked} />
      <Receipt catalogue={data} open={receiptOpen} onClose={() => setReceiptOpen(false)} />
      <SignupGate open={gateOpen} onClose={() => setGateOpen(false)} />
    </GameProvider>
  );
}
