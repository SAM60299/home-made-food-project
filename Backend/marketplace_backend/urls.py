from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from django.views.generic import RedirectView
from rest_framework.routers import DefaultRouter

from diet_planner.views import DietPlanViewSet
from health_reports.auth_views import LoginView, MeView, RefreshView, RegisterView
from health_reports.views import CustomerHealthProfileView, MedicalReportViewSet

router = DefaultRouter()
router.register(r"medical-reports", MedicalReportViewSet, basename="medical-report")
router.register(r"diet-plans", DietPlanViewSet, basename="diet-plan")

urlpatterns = [
    path("", RedirectView.as_view(url="/api/medical-reports/")),
    path("health", lambda request: JsonResponse({"status": "ok"}), name="health"),
    path("admin/", admin.site.urls),
    path("api/auth/register/", RegisterView.as_view(), name="register"),
    path("api/auth/login/", LoginView.as_view(), name="login"),
    path("api/auth/refresh/", RefreshView.as_view(), name="token-refresh"),
    path("api/auth/me/", MeView.as_view(), name="me"),
    path("api/health-profile/", CustomerHealthProfileView.as_view(), name="health-profile"),
    path("api/", include(router.urls)),
]
