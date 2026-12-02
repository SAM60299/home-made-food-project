from django.db import transaction
from django.http import Http404
from django.http.response import FileResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CustomerHealthProfile, MedicalReport, MedicalReportAIConsent
from .serializers import (
    AIConsentSerializer,
    CustomerHealthProfileSerializer,
    MedicalReportSerializer,
    MedicalReportWriteSerializer,
)
from .services import generate_simulated_insight


class CustomerHealthProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_or_create_profile(self, user):
        profile, _ = CustomerHealthProfile.objects.get_or_create(customer=user)
        return profile

    def get(self, request):
        profile = self._get_or_create_profile(request.user)
        return Response(CustomerHealthProfileSerializer(profile).data, status=status.HTTP_200_OK)

    def patch(self, request):
        return self._update(request, partial=True)

    def put(self, request):
        return self._update(request, partial=False)

    def _update(self, request, partial):
        profile = self._get_or_create_profile(request.user)
        was_allowed = profile.allow_medical_personalization
        serializer = CustomerHealthProfileSerializer(profile, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        now = timezone.now()
        next_allowed = serializer.validated_data.get("allow_medical_personalization", was_allowed)
        extra_fields = {}
        if next_allowed and not was_allowed:
            extra_fields["personalization_consented_at"] = now
            extra_fields["personalization_revoked_at"] = None
        elif not next_allowed and was_allowed:
            extra_fields["personalization_revoked_at"] = now

        updated = serializer.save(**extra_fields)
        return Response(CustomerHealthProfileSerializer(updated).data, status=status.HTTP_200_OK)


class MedicalReportViewSet(viewsets.ModelViewSet):
    serializer_class = MedicalReportSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return MedicalReport.objects.none()
        return (
            MedicalReport.objects.filter(customer=user)
            .select_related("ai_consent", "ai_insight")
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return MedicalReportWriteSerializer
        return MedicalReportSerializer

    def perform_create(self, serializer):
        serializer.save(customer=self.request.user)

    def perform_update(self, serializer):
        previous_report_type = serializer.instance.report_type
        with transaction.atomic():
            serializer.save()
            if previous_report_type != serializer.instance.report_type:
                consent = getattr(serializer.instance, "ai_consent", None)
                if consent is not None and consent.active:
                    generate_simulated_insight(serializer.instance)
                    serializer.instance.refresh_from_db()

    @action(detail=True, methods=["get"], url_path="file")
    def file(self, request, pk=None):
        report = self.get_object()
        if not report.file:
            raise Http404("The report file is unavailable.")
        response = FileResponse(
            report.file.open("rb"),
            as_attachment=True,
            filename=report.original_filename,
            content_type=report.content_type,
        )
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        return response

    @action(detail=True, methods=["post"], url_path="consent-ai")
    def consent_ai(self, request, pk=None):
        report = self.get_object()
        serializer = AIConsentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            consent, _ = MedicalReportAIConsent.objects.update_or_create(
                report=report,
                defaults={
                    "explicitly_consented": True,
                    "policy_version": serializer.validated_data["policy_version"],
                    "consented_at": timezone.now(),
                    "revoked_at": None,
                },
            )
            generate_simulated_insight(report)
            report.refresh_from_db()
            return Response(
                MedicalReportSerializer(report, context=self.get_serializer_context()).data,
                status=status.HTTP_200_OK,
            )

    @action(detail=True, methods=["post"], url_path="revoke-ai-consent")
    def revoke_ai_consent(self, request, pk=None):
        report = self.get_object()
        consent = getattr(report, "ai_consent", None)
        if consent is not None:
            with transaction.atomic():
                if consent.revoked_at is None:
                    consent.revoked_at = timezone.now()
                consent.explicitly_consented = False
                consent.save(update_fields=["explicitly_consented", "revoked_at"])
                report.refresh_from_db()
        return Response(
            MedicalReportSerializer(report, context=self.get_serializer_context()).data,
            status=status.HTTP_200_OK,
        )
