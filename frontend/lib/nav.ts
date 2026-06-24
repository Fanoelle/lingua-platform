import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Languages as LanguagesIcon,
  CalendarDays,
  Wallet,
  Settings,
  UserRound,
} from "lucide-react";
import type { Role } from "@/lib/roles";

/**
 * ─────────────────────────────────────────────────────────────────────────
 *  CONFIGURATION CENTRALE DE LA NAVIGATION DU PORTAIL
 * ─────────────────────────────────────────────────────────────────────────
 *
 *  Source unique de vérité pour la barre latérale. Chaque entrée est mappée
 *  à une route de `app/(portal)/...` et filtrée par rôle.
 *
 *  ➜ VAGUE 2 : pour brancher les pages Apprenants / Enseignants / Cours,
 *    il suffira de DÉCOMMENTER (ou ajuster les rôles de) les entrées ci-dessous
 *    et de créer le dossier de route correspondant sous `app/(portal)/`.
 *    Aucune autre modification de structure n'est nécessaire.
 */

export interface NavItem {
  /** Libellé affiché. */
  label: string;
  /** Route absolue (doit exister sous app/(portal)/...). */
  href: string;
  /** Icône lucide-react. */
  icon: LucideIcon;
  /**
   * Rôles autorisés à voir l'entrée. `"all"` = visible par tous les rôles.
   */
  roles: Role[] | "all";
}

export interface NavSection {
  /** Titre de section (optionnel) affiché au-dessus du groupe. */
  title?: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        label: "Tableau de bord",
        href: "/dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "staff", "direction"],
      },
      {
        label: "Mon espace",
        href: "/me",
        icon: UserRound,
        roles: ["teacher", "student"],
      },
    ],
  },
  {
    title: "Gestion",
    items: [
      {
        label: "Apprenants",
        href: "/students",
        icon: Users,
        roles: ["admin", "staff", "direction", "teacher"],
      },
      {
        label: "Enseignants",
        href: "/teachers",
        icon: GraduationCap,
        roles: ["admin", "staff", "direction"],
      },
      {
        label: "Cours",
        href: "/courses",
        icon: BookOpen,
        roles: "all",
      },
      {
        label: "Langues",
        href: "/languages",
        icon: LanguagesIcon,
        roles: ["admin", "staff", "direction"],
      },
      {
        label: "Planning",
        href: "/schedule",
        icon: CalendarDays,
        roles: "all",
      },
    ],
  },
  {
    title: "Finance",
    items: [
      {
        label: "Facturation",
        href: "/billing",
        icon: Wallet,
        roles: ["admin", "staff", "direction"],
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        label: "Paramètres",
        href: "/settings",
        icon: Settings,
        roles: ["admin", "staff", "direction"],
      },
    ],
  },
];

/**
 * Renvoie la navigation filtrée pour un rôle donné.
 * Les sections devenues vides sont retirées.
 */
export function getNavForRole(role: Role): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => item.roles === "all" || item.roles.includes(role),
    ),
  })).filter((section) => section.items.length > 0);
}
