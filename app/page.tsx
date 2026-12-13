"use client";

import { AppProvider, useApp } from "@/components/AppProvider";
import Dashboard from "@/components/Dashboard";
import LoginScreen from "@/components/LoginScreen";
import { Logo } from "@/components/ui";

function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-gradient-to-br from-brand-700 via-brand-600 to-fuchsia-600 text-white">
      <Logo className="h-16 w-16 animate-pulse" />
      <p className="text-sm font-semibold tracking-wide text-white/80">Chargement…</p>
    </div>
  );
}

function Gate() {
  const { ready, profile } = useApp();
  if (!ready) return <Splash />;
  return profile ? <Dashboard /> : <LoginScreen />;
}

export default function Home() {
  return (
    <AppProvider>
      <Gate />
    </AppProvider>
  );
}
