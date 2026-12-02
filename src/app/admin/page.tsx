import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Lock, ShieldAlert } from "lucide-react";
import { requireAdmin } from "@/lib/auth-admin";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

async function AdminGate() {
  await connection();
  const auth = await requireAdmin();

  if (!auth.ok) {
    const isUnauthenticated = auth.status === 401;
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-16">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
              {isUnauthenticated ? (
                <Lock className="h-6 w-6" />
              ) : (
                <ShieldAlert className="h-6 w-6" />
              )}
            </div>
            <CardTitle>
              {isUnauthenticated
                ? "Connexion requise"
                : "Accès administrateur requis"}
            </CardTitle>
            <CardDescription>{auth.error}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 text-center">
            <p className="text-sm text-slate-400">
              {isUnauthenticated
                ? "Connecte-toi d'abord sur la page d'accueil avec ton compte administrateur."
                : "Ton compte est bien connecté, mais ne dispose pas du rôle administrateur."}
            </p>
            <Button asChild variant="outline">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" />
                Retour à l&apos;accueil
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <AdminDashboard
      adminEmail={auth.session.email ?? ""}
      adminUsername={auth.session.username ?? "Admin"}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-400">
          Vérification des droits administrateur...
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
