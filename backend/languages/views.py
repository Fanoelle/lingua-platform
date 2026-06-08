"""Vues DRF de l'app `languages`."""

from rest_framework import viewsets

from accounts.models import User
from accounts.permissions import RoleBasedPermission

from .models import Language
from .serializers import LanguageSerializer


class LanguageViewSet(viewsets.ModelViewSet):
    """CRUD sur les langues, avec filtrage, recherche et tri."""

    queryset = Language.objects.all()
    serializer_class = LanguageSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = "all"
    write_roles = (User.Role.ADMIN, User.Role.STAFF)

    filterset_fields = ("is_active", "code")
    search_fields = ("name", "code")
    ordering_fields = ("name", "code", "id")
    ordering = ("name",)
