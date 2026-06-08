"""Vues DRF de l'app `teachers`."""

from rest_framework import viewsets

from accounts.models import User
from accounts.permissions import RoleBasedPermission

from .models import Teacher
from .serializers import TeacherSerializer


class TeacherViewSet(viewsets.ModelViewSet):
    """CRUD sur les enseignants, avec filtrage, recherche et tri."""

    queryset = Teacher.objects.prefetch_related("languages").all()
    serializer_class = TeacherSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)
    write_roles = (User.Role.ADMIN, User.Role.STAFF)

    filterset_fields = ("is_active", "languages", "user")
    search_fields = ("first_name", "last_name", "email", "phone", "qualifications")
    ordering_fields = ("last_name", "first_name", "hourly_rate", "id")
    ordering = ("last_name", "first_name")
