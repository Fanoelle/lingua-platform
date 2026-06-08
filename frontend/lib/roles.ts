/**
 * Rôles applicatifs Campus.
 *
 * Aligné sur le RBAC du backend (cf. README : Administrateur, Secrétariat,
 * Enseignant, Apprenant, Parent, Direction). Pour la Phase 1 du portail on
 * expose les 4 profils navigables principaux ; les autres rôles backend
 * pourront être ajoutés ici sans impact sur le reste du code.
 */
export const ROLES = [
  "admin",
  "direction",
  "staff",
  "teacher",
  "learner",
] as const;

export type Role = (typeof ROLES)[number];

/** Libellés français affichés dans l'UI (sélecteur de profil, etc.). */
export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrateur",
  direction: "Direction",
  staff: "Secrétariat",
  teacher: "Enseignant",
  learner: "Apprenant",
};

/** Garde de type : vérifie qu'une chaîne arbitraire est un rôle connu. */
export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
