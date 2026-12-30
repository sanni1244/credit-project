"use client";

import dynamic from "next/dynamic";
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { GameProvider, useGame } from "@/lib/game";
import { useHeartbeat } from "@/lib/use-heartbeat";
import { BalanceBar } from "./BalanceBar";
import { CatalogueBrowser } from "./CatalogueBrowser";
import { EmpirePanel } from "./EmpirePanel";
import type { CompanySize } from "@/lib/conduct";
import { Providers } from "./Providers";
import { toast } from "sonner";

// Dialogs load only when first opened, keeping the first page light.
const AuthDialog = dynamic(() => import("./AuthDialog"), { ssr: false });
const Receipt = dynamic(() => import("./Receipt"), { ssr: false });
const SignupGate = dynamic(() => import("./SignupGate"), { ssr: false });
const TermsGate = dynamic(() => import("./TermsGate"), { ssr: false });
const CompanyDialog = dynamic(() => import("./CompanyDialog"), { ssr: false });
const CountryDialog = dynamic(() => import("./CountryDialog"), { ssr: false });
const EventCard = dynamic(() => import("./EventCard"), { ssr: false });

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
  const { syncError, user, state, readEvent } = useGame();
  const event = state.events[0];
  const [termsLater, setTermsLater] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState<CompanySize | null>(null);
  const [countryOpen, setCountryOpen] = useState(false);
  const [auth, setAuth] = useState<null | "signup" | "login">(null);
  const onBlocked = useCallback(() => setGateOpen(true), []);

  useEffect(() => {
    if (syncError) toast.error("That last change didn't save", { id: "sync", description: "Your balance was refreshed from your account." });
  }, [syncError]);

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
      <EmpirePanel onCompany={setCompanyOpen} onCountry={() => setCountryOpen(true)} onSignUp={() => setAuth("signup")} />
      <CatalogueBrowser onBlocked={onBlocked} />
      <AnimatePresence>
        {companyOpen && user && <CompanyDialog key={`company-${companyOpen}`} size={companyOpen} onClose={() => setCompanyOpen(null)} />}
        {event && !auth && !receiptOpen && !companyOpen && !countryOpen && !gateOpen && (
          <EventCard key={`event-${event.at}`} event={event} waiting={state.events.length} currency={state.currency} onDone={() => readEvent(event.at)} />
        )}
        {countryOpen && user && <CountryDialog key="country" onClose={() => setCountryOpen(false)} />}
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
        {user?.needsTerms && !termsLater && !auth && <TermsGate key="terms" onLater={() => setTermsLater(true)} />}
        {auth && <AuthDialog key={`auth-${auth}`} initialMode={auth} onClose={() => setAuth(null)} />}
      </AnimatePresence>
    </>
  );
}
