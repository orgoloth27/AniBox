"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Database, Loader2, Lock, Mail, User, X } from "lucide-react";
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
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#1c2228] p-6 shadow-2xl">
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
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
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
                      className="w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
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
                    className="w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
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
                      className="w-full rounded-lg border border-slate-700 bg-[#14181c] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#00e054] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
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
