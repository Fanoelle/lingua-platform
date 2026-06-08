"""Vues DRF de l'app `institute` : salles et réglages globaux."""

from rest_framework import viewsets
from rest_framework.generics import RetrieveUpdateAPIView

from accounts.models import User
from accounts.permissions import RoleBasedPermission

from .models import InstituteSettings, Room
from .serializers import InstituteSettingsSerializer, RoomSerializer


class RoomViewSet(viewsets.ModelViewSet):
    """CRUD sur les salles (lecture pour tous, écriture admin/secrétariat)."""

    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = "all"
    write_roles = (User.Role.ADMIN, User.Role.STAFF)

    filterset_fields = ("is_active",)
    search_fields = ("name", "location", "equipment")
    ordering_fields = ("name", "capacity", "id")
    ordering = ("name",)


class InstituteSettingsView(RetrieveUpdateAPIView):
    """Endpoint singleton `/api/institute/settings/` (GET + PUT/PATCH).

    Lecture pour tout utilisateur authentifié ; modification réservée à
    l'administrateur (paramétrage de la plateforme, § 2).
    """

    serializer_class = InstituteSettingsSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = "all"
    write_roles = (User.Role.ADMIN,)

    def get_object(self):
        return InstituteSettings.load()
