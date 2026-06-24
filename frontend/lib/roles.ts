/**
 * Rôles applicatifs Campus.
 *
 * Strictement aligné sur l'énumération `accounts.User.Role` du backend
 * (admin, staff, teacher, student, parent, direction). Le rôle n'est plus
 * choisi librement côté client : il est dérivé de `/api/auth/me/` après la
 * connexion JWT (cf. `hooks/use-auth.tsx`).
 */
export const ROLES = [
  "admin",
  "direction",
  "staff",
  "teacher",
  "student",
  "parent",
] as const;

export type Role = (typeof ROLES)[number];

/** Libellés français affichés dans l'UI (badge de profil, etc.). */
export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrateur",
  direction: "Direction",
  staff: "Secrétariat",
  teacher: "Enseignant",
  student: "Apprenant",
  parent: "Parent",
};

/**
 * Profils « gestion » (back-office) : ils accèdent à l'ensemble des données et
 * aux écrans d'administration. Les autres rôles (teacher, student, parent) ont
 * une vue personnelle et cloisonnée.
 */
export const MANAGEMENT_ROLES: readonly Role[] = [
  "admin",
  "staff",
  "direction",
];

/** Vrai si le rôle appartient au back-office (vue globale). */
export function isManagementRole(role: Role): boolean {
  return MANAGEMENT_ROLES.includes(role);
}

/** Garde de type : vérifie qu'une chaîne arbitraire est un rôle connu. */
export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
