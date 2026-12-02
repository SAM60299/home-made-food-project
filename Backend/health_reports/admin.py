from django.contrib import admin

from .models import MedicalReport, MedicalReportAIConsent, MedicalReportAIInsight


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
