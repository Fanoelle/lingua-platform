import { redirect } from "next/navigation";

/** La racine redirige vers le tableau de bord (protégé par le garde du portail). */
export default function RootPage() {
  redirect("/dashboard");
}
