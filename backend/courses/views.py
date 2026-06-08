"""Vues DRF de l'app `courses`."""

from rest_framework import viewsets

from accounts.models import User
from accounts.permissions import RoleBasedPermission

from .models import Course
from .serializers import CourseSerializer


class CourseViewSet(viewsets.ModelViewSet):
    """CRUD sur les cours, avec filtrage, recherche et tri."""

    queryset = Course.objects.select_related("language").all()
    serializer_class = CourseSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = "all"
    write_roles = (User.Role.ADMIN, User.Role.STAFF)

    filterset_fields = ("language", "level", "course_type", "is_active")
    search_fields = ("title", "description")
    ordering_fields = ("title", "level", "capacity_max", "id")
    ordering = ("title",)
