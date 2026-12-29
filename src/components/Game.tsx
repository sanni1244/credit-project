"use client";

import { useCallback, useState } from "react";
import { GameProvider, useGame } from "@/lib/game";
import { useHeartbeat } from "@/lib/use-heartbeat";
import { AuthDialog } from "./AuthDialog";
import { BalanceBar } from "./BalanceBar";
import { CatalogueBrowser } from "./CatalogueBrowser";
import { Providers } from "./Providers";
import { Receipt } from "./Receipt";
import { SignupGate } from "./SignupGate";

export function Game() {
  useHeartbeat(true);
  return (
    <Providers>
      <GameProvider>
        <GameScreen />
      </GameProvider>
    </Providers>
  );
}

function GameScreen() {
  const { syncError } = useGame();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [auth, setAuth] = useState<null | "signup" | "login">(null);
  const onBlocked = useCallback(() => setGateOpen(true), []);

  return (
    <>
      <BalanceBar onReceipt={() => setReceiptOpen(true)} onAccount={() => setAuth("login")} />
      {syncError && (
        <p role="status" className="bg-rose-100 px-4 py-1 text-center text-xs text-rose-900">
          {syncError} Your balance was refreshed from the server.
        </p>
      )}
      <CatalogueBrowser onBlocked={onBlocked} />
      <Receipt open={receiptOpen} onClose={() => setReceiptOpen(false)} />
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
