"""
Permissions RBAC réutilisables (cahier des charges § 4 — « gestion fine des
droits par profil »).

Les ViewSets exposent deux attributs de classe optionnels :

* ``read_roles``  — rôles autorisés en lecture (méthodes sûres). ``None`` ou
  ``"all"`` = tout utilisateur authentifié.
* ``write_roles`` — rôles autorisés en écriture (POST/PUT/PATCH/DELETE).
  ``None`` = personne hormis l'admin Django (``is_superuser``).

Le rôle est lu sur ``request.user.role`` (cf. ``accounts.User.Role``). Le
super-utilisateur Django passe toujours (administration technique).
"""

from __future__ import annotations

from rest_framework.permissions import SAFE_METHODS, BasePermission


class RoleBasedPermission(BasePermission):
    """Autorise l'accès selon le rôle métier de l'utilisateur."""

    message = "Votre profil ne vous autorise pas cette action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_superuser:
            return True

        role = getattr(user, "role", None)

        if request.method in SAFE_METHODS:
            read_roles = getattr(view, "read_roles", "all")
            if read_roles in (None, "all"):
                return True
            return role in read_roles

        write_roles = getattr(view, "write_roles", None)
        if not write_roles:
            return False
        return role in write_roles
