"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "./AppProvider";
import { Field, Logo, Spinner, cn, inputClass } from "./ui";
import Icon from "./icons";

function GoogleLogo({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function LoginScreen() {
  const { signIn, signUp, signInWithGoogle, busy, mode } = useApp();
  const [tab, setTab] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);
    if (password.length < 6) {
      setLocalError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (tab === "up" && fullName.trim().length < 2) {
      setLocalError("Indiquez votre nom complet.");
      return;
    }
    if (tab === "in") await signIn(email, password);
    else await signUp(email, password, fullName);
  }

  async function handleGoogle() {
    setLocalError(null);
    const ok = await signInWithGoogle();
    if (!ok && mode === "demo") {
      setLocalError("La connexion Google nécessite le mode Supabase.");
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50">
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-fuchsia-600 px-6 pb-20 pt-14 text-white">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-emerald-300/20 blur-2xl" />
        <div className="relative mx-auto max-w-md">
          <Logo className="h-14 w-14" />
          <h1 className="mt-5 text-3xl font-black tracking-tight">Fruit</h1>
          <p className="mt-1 max-w-xs text-sm text-white/80">
            Suivez chaque fruit : rendez-vous, validations et alertes avant 11h00.
          </p>
          <div className="mt-5 flex items-center gap-2 text-xs text-white/75">
            <Icon name="shield" className="h-4 w-4" />
            {mode === "demo"
              ? "Mode démo — les données restent sur cet appareil"
              : "Connecté à Supabase"}
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-12 max-w-md px-4 pb-12">
        <div className="card-shadow rounded-3xl bg-white p-5 ring-1 ring-slate-200/60">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab("in");
                setLocalError(null);
              }}
              className={cn(
                "rounded-lg py-2 text-sm font-semibold transition",
                tab === "in" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
              )}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("up");
                setLocalError(null);
              }}
              className={cn(
                "rounded-lg py-2 text-sm font-semibold transition",
                tab === "up" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
              )}
            >
              Inscription
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {tab === "up" ? (
              <Field label="Nom complet">
                <input
                  className={inputClass}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex. Ruth Mensah"
                  autoComplete="name"
                  required
                />
              </Field>
            ) : null}

            <Field label="Email">
              <input
                className={inputClass}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                autoComplete="email"
                required
              />
            </Field>

            <Field
              label="Mot de passe"
              hint={tab === "up" ? "6 caractères minimum." : undefined}
            >
              <input
                className={inputClass}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={tab === "in" ? "current-password" : "new-password"}
                minLength={6}
                required
              />
            </Field>

            {localError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{localError}</p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? <Spinner className="h-4 w-4" /> : null}
              {tab === "in" ? "Se connecter" : "Créer mon compte"}
            </button>

            <div className="flex items-center gap-2 pt-1">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                ou
              </span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogle()}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {busy ? <Spinner className="h-4 w-4" /> : <GoogleLogo />}
              Continuer avec Google
            </button>
          </form>

          {mode === "demo" ? (
            <div className="mt-4 rounded-xl bg-brand-50 px-3.5 py-3 text-xs leading-relaxed text-brand-700">
              <p className="font-semibold">Mode démo local</p>
              <p className="mt-0.5 text-brand-700/80">
                Créez un compte : le <strong>premier compte est administrateur</strong> et des
                fruits d&apos;exemple sont ajoutés automatiquement.
              </p>
            </div>
          ) : (
            <p className="mt-4 text-center text-xs text-slate-400">
              Un problème de connexion ? Vérifiez la confirmation d&apos;email dans Supabase.
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400">
          Rôles : un utilisateur planifie les RDV et coche l&apos;avancement. L&apos;administrateur
          valide la fiche info et clôture les fruits.
        </p>
      </div>
    </div>
  );
}
