"""Vues DRF de l'app `students`."""

from rest_framework import viewsets

from accounts.models import User
from accounts.permissions import RoleBasedPermission
from accounts.scoping import scope_students

from .models import Student
from .serializers import StudentSerializer


class StudentViewSet(viewsets.ModelViewSet):
    """CRUD sur les apprenants, avec filtrage, recherche et tri."""

    queryset = Student.objects.all()
    serializer_class = StudentSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = (
        User.Role.ADMIN,
        User.Role.STAFF,
        User.Role.DIRECTION,
        User.Role.TEACHER,
        User.Role.STUDENT,
    )
    write_roles = (User.Role.ADMIN, User.Role.STAFF)

    filterset_fields = ("status", "current_level", "native_language", "user")
    search_fields = ("first_name", "last_name", "email", "phone")
    ordering_fields = ("last_name", "first_name", "created_at", "id")
    ordering = ("last_name", "first_name")

    def get_queryset(self):
        """Cloisonne par utilisateur : enseignant → apprenants de ses cours,
        apprenant → son propre profil (§ 3.1/4)."""
        return scope_students(super().get_queryset(), self.request.user)
