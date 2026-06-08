"""
URLs racine du projet LinguaCampus.

- `/admin/` : interface d'administration Django.
- `/api/`   : API REST (voir `config/api_urls.py`).
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("config.api_urls")),
]

# Sert les fichiers médias en développement uniquement.
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
