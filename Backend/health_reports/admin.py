from django.contrib import admin

from .models import (
    CustomerHealthProfile,
    MedicalReport,
    MedicalReportAIConsent,
    MedicalReportAIInsight,
)


@admin.register(MedicalReport)
class MedicalReportAdmin(admin.ModelAdmin):
    list_display = ["title", "report_type", "customer", "created_at"]
    list_filter = ["report_type", "created_at"]
    search_fields = ["title", "customer__username"]
    readonly_fields = ["original_filename", "file_size", "content_type", "created_at"]


@admin.register(MedicalReportAIConsent)
class MedicalReportAIConsentAdmin(admin.ModelAdmin):
    list_display = ["report", "explicitly_consented", "policy_version", "consented_at", "revoked_at"]
    list_filter = ["explicitly_consented", "policy_version"]
    readonly_fields = ["consented_at"]


@admin.register(MedicalReportAIInsight)
class MedicalReportAIInsightAdmin(admin.ModelAdmin):
    list_display = ["report", "simulated", "generated_at"]
    list_filter = ["simulated"]
    readonly_fields = ["generated_at"]


@admin.register(CustomerHealthProfile)
class CustomerHealthProfileAdmin(admin.ModelAdmin):
    list_display = [
        "customer",
        "diet_preference",
        "activity_level",
        "allow_medical_personalization",
        "updated_at",
    ]
    list_filter = ["diet_preference", "activity_level", "allow_medical_personalization"]
    search_fields = ["customer__username", "customer__email"]
    readonly_fields = ["personalization_consented_at", "personalization_revoked_at", "updated_at"]
