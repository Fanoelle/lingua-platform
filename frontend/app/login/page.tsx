"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  GraduationCap,
  Loader2,
  LogIn,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";

/**
 * Page de connexion — écran « split ».
 * Panneau de marque à gauche (dégradé, arguments de valeur) masqué sur mobile,
 * carte de connexion à droite.
 *
 * Poste sur /auth/token/ via le client API, stocke les jetons puis redirige
 * vers le tableau de bord. Si l'utilisateur est déjà connecté, redirection
 * immédiate.
 */

const VALUE_PROPS = [
  {
    icon: Users,
    title: "Apprenants & cours centralisés",
    description: "Inscriptions, niveaux et parcours dans une seule vue claire.",
  },
  {
    icon: CalendarCheck,
    title: "Planning et présences",
    description: "Séances, émargement et alertes d'assiduité en temps réel.",
  },
  {
    icon: ShieldCheck,
    title: "Facturation maîtrisée",
    description: "Tarifs, factures et paiements suivis sans tableur.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { signIn, isAuthenticated, ready } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Déjà authentifié -> on évite d'afficher le formulaire.
  useEffect(() => {
    if (ready && isAuthenticated) router.replace("/dashboard");
  }, [ready, isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signIn(username, password);
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Identifiants invalides.");
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Impossible de joindre le serveur. Réessayez plus tard.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Panneau de marque (masqué sur mobile) */}
      <aside className="bg-brand-gradient relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        {/* Halos décoratifs discrets */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-black/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
            <GraduationCap className="size-6" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-xl font-bold tracking-tight">
              Campus
            </span>
            <span className="block text-sm text-white/70">
              Gestion de l&apos;institut de langues
            </span>
          </div>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Pilotez votre institut, du premier cours à la dernière facture.
          </h2>
          <ul className="mt-10 space-y-6">
            {VALUE_PROPS.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/20">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-white/70">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-white/60">
          © {new Date().getFullYear()} Campus. Tous droits réservés.
        </p>
      </aside>

      {/* Carte de connexion */}
      <div className="flex items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-sm">
          {/* Logo compact — visible uniquement sur mobile (le panneau est masqué). */}
          <div className="mb-6 flex items-center justify-center gap-2 lg:hidden">
            <span className="bg-brand-gradient flex size-10 items-center justify-center rounded-xl text-white shadow-lg shadow-primary/20">
              <GraduationCap className="size-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight">Campus</span>
          </div>

          <Card className="shadow-md">
            <CardHeader className="text-center">
              <CardTitle className="text-xl">Bon retour</CardTitle>
              <CardDescription>
                Connectez-vous pour accéder au portail de gestion.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="username" className="text-sm font-medium">
                    Identifiant
                  </label>
                  <Input
                    id="username"
                    name="username"
                    autoComplete="username"
                    placeholder="admin"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="password" className="text-sm font-medium">
                    Mot de passe
                  </label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
                  >
                    {error}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn aria-hidden="true" />
                  )}
                  {loading ? "Connexion…" : "Se connecter"}
                </Button>
              </form>

              {/* Rappel discret des identifiants de démonstration. */}
              <p className="mt-5 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-center text-xs text-muted-foreground">
                Démo —{" "}
                <span className="font-medium text-foreground">admin</span> /{" "}
                <span className="font-medium text-foreground">admin</span>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
