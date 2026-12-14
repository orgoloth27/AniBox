"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Database, Loader2, Lock, Mail, User, X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

interface AuthModalProps {
  onClose: () => void;
  onAuthSuccess: () => void;
}

export function AuthModal({ onClose, onAuthSuccess }: AuthModalProps) {
  const configured = isSupabaseConfigured();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalA11y(true, onClose, dialogRef);

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase n'est pas encore configuré.");
      return;
    }
    setOauthLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de lancer la connexion Google."
      );
      setOauthLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || oauthLoading) return;
    setError(null);
    setInfo(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase n'est pas encore configuré dans .env.local.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
          }
        );
        if (resetError) throw resetError;
        setInfo(
          "Si un compte correspond à cet email, un lien de réinitialisation vient d'être envoyé."
        );
      } else if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        onAuthSuccess();
        onClose();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              username: username.trim() || email.trim().split("@")[0],
            },
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          void fetch("/api/auth/welcome", { method: "POST" }).catch(() => {});
          onAuthSuccess();
          onClose();
        } else {
          setInfo(
            "Compte créé ! Vérifie ta boîte mail pour confirmer ton inscription."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur d'authentification."
      );
    } finally {
      setLoading(false);
    }
  };

  const title = !configured
    ? "Activer la synchro Supabase"
    : mode === "signin"
      ? "Connexion à AniBox"
      : mode === "signup"
        ? "Créer un compte AniBox"
        : "Réinitialiser le mot de passe";

  const subtitle = !configured
    ? "Ton app fonctionne déjà en mode local. Ajoute tes clés pour activer le cloud."
    : mode === "forgot"
      ? "Entre ton adresse email pour recevoir un lien de réinitialisation."
      : "Synchronise tes animés, mangas et notes sur tous tes appareils.";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#1c2228] p-6 shadow-2xl focus:outline-none"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-white">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!configured ? (
          <div className="space-y-4">
            <div className="space-y-2.5 rounded-xl border border-slate-700/80 bg-[#14181c] p-4 text-xs text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-[#00e054]">
                <Database className="h-4 w-4" />
                Configuration en 3 étapes
              </div>
              <ol className="list-decimal space-y-1.5 pl-4 text-slate-400">
                <li>
                  Copie <code className="text-slate-200">.env.example</code> en{" "}
                  <code className="text-slate-200">.env.local</code> et colle tes
                  clés <code className="text-slate-200">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
                  <code className="text-slate-200">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
                </li>
                <li>
                  Exécute les migrations dans{" "}
                  <code className="text-slate-200">supabase/migrations/</code> dans
                  le SQL Editor de Supabase.
                </li>
                <li>
                  Redémarre <code className="text-slate-200">npm run dev</code> :
                  le formulaire de connexion s&apos;active automatiquement.
                </li>
              </ol>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-[#00e054] py-2.5 text-xs font-bold text-[#14181c] hover:bg-[#19f06a]"
            >
              Continuer en mode local
            </button>
          </div>
        ) : (
          <>
            {mode !== "forgot" ? (
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#14181c] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                    setInfo(null);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    mode === "signin"
                      ? "bg-[#2c3440] text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                    setInfo(null);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    mode === "signup"
                      ? "bg-[#2c3440] text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Inscription
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setInfo(null);
                }}
                className="mb-4 inline-flex items-center gap-1.5 text-xs text-slate-400 transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Retour à la connexion
              </button>
            )}

            {error && (
              <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            {info && (
              <div className="mb-4 rounded-lg border border-[#00e054]/40 bg-[#00e054]/10 p-3 text-xs text-[#00e054]">
                {info}
              </div>
            )}

            {mode !== "forgot" && (
              <div className="mb-4">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading || oauthLoading}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-700 bg-[#14181c] py-2.5 text-xs font-semibold text-white transition hover:border-slate-500 hover:bg-[#1f262e] disabled:opacity-60"
                >
                  {oauthLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-300" />
                  ) : (
                    <svg
                      className="h-4 w-4 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  Continuer avec Google
                </button>
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-800" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    ou par email
                  </span>
                  <div className="h-px flex-1 bg-slate-800" />
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label
                    htmlFor="auth-username"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Pseudo
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="auth-username"
                      type="text"
                      maxLength={40}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Ex. LuffyDev"
                      className="min-h-11 sm:min-h-9 w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-base sm:text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="toi@exemple.fr"
                    className="min-h-11 sm:min-h-9 w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-base sm:text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
                  />
                </div>
              </div>

              {mode !== "forgot" && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Mot de passe
                    </label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setError(null);
                          setInfo(null);
                        }}
                        className="text-[11px] text-slate-400 transition hover:text-[#00e054]"
                      >
                        Mot de passe oublié ?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="6 caractères minimum"
                      className="min-h-11 sm:min-h-9 w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-base sm:text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || oauthLoading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00e054] py-2.5 text-xs font-bold text-[#14181c] transition hover:bg-[#19f06a] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "signin"
                  ? "Se connecter"
                  : mode === "signup"
                    ? "Créer mon compte"
                    : "Envoyer le lien de réinitialisation"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
