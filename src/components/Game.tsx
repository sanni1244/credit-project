"use client";

import dynamic from "next/dynamic";
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { GameProvider, useGame } from "@/lib/game";
import { useHeartbeat } from "@/lib/use-heartbeat";
import { BalanceBar } from "./BalanceBar";
import { CatalogueBrowser } from "./CatalogueBrowser";
import { Providers } from "./Providers";
import { Toast } from "./Toast";

// Dialogs load only when first opened, keeping the first page light.
const AuthDialog = dynamic(() => import("./AuthDialog"), { ssr: false });
const Receipt = dynamic(() => import("./Receipt"), { ssr: false });
const SignupGate = dynamic(() => import("./SignupGate"), { ssr: false });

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
  const [dismissed, setDismissed] = useState<string | null>(null);
  const onBlocked = useCallback(() => setGateOpen(true), []);
  const clearToast = useCallback(() => setDismissed(syncError), [syncError]);
  const toast = syncError && syncError !== dismissed ? "That last change didn't save, so your balance was refreshed." : null;

  // Warm up the dialog code when the browser is idle.
  useEffect(() => {
    const warm = () => {
      import("./AuthDialog");
      import("./Receipt");
      import("./SignupGate");
    };
    const id = setTimeout(warm, 1500);
    return () => clearTimeout(id);
  }, []);

  return (
    <>
      <BalanceBar onReceipt={() => setReceiptOpen(true)} onAccount={() => setAuth("login")} />
      <CatalogueBrowser onBlocked={onBlocked} />
      <AnimatePresence>
        {receiptOpen && <Receipt key="receipt" onClose={() => setReceiptOpen(false)} />}
        {gateOpen && (
          <SignupGate
            key="gate"
            onClose={() => setGateOpen(false)}
            onSignUp={() => {
              setGateOpen(false);
              setAuth("signup");
            }}
          />
        )}
        {auth && <AuthDialog key={`auth-${auth}`} initialMode={auth} onClose={() => setAuth(null)} />}
      </AnimatePresence>
      <Toast message={toast} onDone={clearToast} />
    </>
  );
}
