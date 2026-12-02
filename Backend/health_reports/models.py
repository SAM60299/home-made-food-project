import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from .files import AI_CONSENT_POLICY_VERSION, medical_report_upload_to


class ReportType(models.TextChoices):
    BLOOD_TEST = "Blood Test", "Blood Test"
    LIPID_PANEL = "Lipid Panel", "Lipid Panel"
    DIABETES_SCREENING = "Diabetes Screening", "Diabetes Screening"
    THYROID_PANEL = "Thyroid Panel", "Thyroid Panel"
    OTHER = "Other", "Other"


REPORT_TYPE_CHOICES = ReportType.choices


class MedicalReport(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="medical_reports",
    )
    title = models.CharField(max_length=255)
    report_type = models.CharField(max_length=32, choices=REPORT_TYPE_CHOICES)
    report_date = models.DateField(null=True, blank=True)
    private_notes = models.TextField(blank=True, default="")
    file = models.FileField(upload_to=medical_report_upload_to)
    original_filename = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField()
    content_type = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["customer", "-created_at"], name="report_owner_created_idx"),
        ]


class MedicalReportAIConsent(models.Model):
    report = models.OneToOneField(
        MedicalReport,
        on_delete=models.CASCADE,
        related_name="ai_consent",
    )
    explicitly_consented = models.BooleanField(default=False)
    policy_version = models.CharField(
        max_length=50,
        choices=[(AI_CONSENT_POLICY_VERSION, AI_CONSENT_POLICY_VERSION)],
        default=AI_CONSENT_POLICY_VERSION,
    )
    consented_at = models.DateTimeField(default=timezone.now)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(explicitly_consented=False)
                    | (
                        models.Q(explicitly_consented=True)
                        & models.Q(revoked_at__isnull=True)
                        & models.Q(policy_version=AI_CONSENT_POLICY_VERSION)
                    )
                ),
                name="active_ai_consent_is_current_and_unrevoked",
            )
        ]

    @property
    def active(self):
        return (
            self.explicitly_consented
            and self.revoked_at is None
            and self.policy_version == AI_CONSENT_POLICY_VERSION
        )


class MedicalReportAIInsight(models.Model):
    report = models.OneToOneField(
        MedicalReport,
        on_delete=models.CASCADE,
        related_name="ai_insight",
    )
    educational_summary = models.TextField()
    biomarkers = models.JSONField(default=list, blank=True)
    suggested_dietary_tags = models.JSONField(default=list, blank=True)
    generated_at = models.DateTimeField(default=timezone.now)
    simulated = models.BooleanField(default=True)


class DietPreference(models.TextChoices):
    BALANCED = "Balanced", "Balanced"
    VEGETARIAN = "Vegetarian", "Vegetarian"
    VEGAN = "Vegan", "Vegan"
    PESCATARIAN = "Pescatarian", "Pescatarian"
    HIGH_PROTEIN = "High Protein", "High Protein"
    MEDITERRANEAN = "Mediterranean", "Mediterranean"
    LOW_CARB = "Low Carb", "Low Carb"
    CUSTOM = "Custom", "Custom"


class ActivityLevel(models.TextChoices):
    SEDENTARY = "sedentary", "Sedentary"
    LIGHT = "light", "Lightly active"
    MODERATE = "moderate", "Moderately active"
    ACTIVE = "active", "Very active"
    ATHLETE = "athlete", "Athlete / High training"


class CustomerHealthProfile(models.Model):
    customer = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="health_profile",
    )
    diet_preference = models.CharField(
        max_length=32,
        choices=DietPreference.choices,
        default=DietPreference.BALANCED,
    )
    allergies = models.JSONField(default=list, blank=True)
    ingredients_to_avoid = models.JSONField(default=list, blank=True)
    health_goals = models.JSONField(default=list, blank=True)
    clinician_instructions = models.TextField(blank=True, default="")
    activity_level = models.CharField(
        max_length=24,
        choices=ActivityLevel.choices,
        default=ActivityLevel.MODERATE,
    )
    daily_calorie_target = models.PositiveIntegerField(null=True, blank=True)
    allow_medical_personalization = models.BooleanField(default=False)
    personalization_consented_at = models.DateTimeField(null=True, blank=True)
    personalization_revoked_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"HealthProfile({self.customer.username})"
