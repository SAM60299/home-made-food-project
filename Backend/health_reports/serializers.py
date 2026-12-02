from functools import partial

from django.contrib.auth import password_validation
from django.contrib.auth.models import User
from django.db import transaction
from django.urls import reverse
from rest_framework import serializers

from .files import (
    AI_CONSENT_POLICY_VERSION,
    delete_stored_file,
    safe_original_filename,
    validate_report_file,
)
from .models import (
    REPORT_TYPE_CHOICES,
    ActivityLevel,
    CustomerHealthProfile,
    DietPreference,
    MedicalReport,
    MedicalReportAIInsight,
)


def _clean_string_list(items, field_label, max_items=30, max_item_length=80):
    if not isinstance(items, list):
        raise serializers.ValidationError(f"{field_label} must be a list of text values.")
    cleaned = []
    seen = set()
    for raw in items:
        if not isinstance(raw, str):
            raise serializers.ValidationError(f"Each item in {field_label.lower()} must be text.")
        value = raw.strip()
        if not value:
            continue
        if len(value) > max_item_length:
            raise serializers.ValidationError(
                f"Each item in {field_label.lower()} must be {max_item_length} characters or fewer."
            )
        key = value.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(value)
    if len(cleaned) > max_items:
        raise serializers.ValidationError(
            f"{field_label} may contain at most {max_items} items."
        )
    return cleaned


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name"]
        read_only_fields = fields


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(required=False)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    class Meta:
        model = User
        fields = ["email", "first_name", "last_name"]

    def validate_email(self, value):
        normalized = value.strip().lower()
        if not normalized:
            raise serializers.ValidationError("Enter a valid email address.")
        qs = User.objects.filter(email__iexact=normalized)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A user with this email address already exists.")
        return normalized

    def validate_first_name(self, value):
        return value.strip()

    def validate_last_name(self, value):
        return value.strip()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})
    email = serializers.EmailField(required=True)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    class Meta:
        model = User
        fields = ["username", "email", "password", "first_name", "last_name"]

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("A user with this email address already exists.")
        return normalized

    def validate(self, attrs):
        user = User(
            username=attrs.get("username", ""),
            email=attrs.get("email", ""),
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )
        password_validation.validate_password(attrs["password"], user)
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class CustomerHealthProfileSerializer(serializers.ModelSerializer):
    diet_preference = serializers.ChoiceField(
        choices=DietPreference.choices,
        required=False,
    )
    activity_level = serializers.ChoiceField(
        choices=ActivityLevel.choices,
        required=False,
    )
    allergies = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
    )
    ingredients_to_avoid = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
    )
    health_goals = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
    )
    clinician_instructions = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=2000,
    )
    daily_calorie_target = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=1000,
        max_value=5000,
    )
    allow_medical_personalization = serializers.BooleanField(required=False)

    class Meta:
        model = CustomerHealthProfile
        fields = [
            "diet_preference",
            "allergies",
            "ingredients_to_avoid",
            "health_goals",
            "clinician_instructions",
            "activity_level",
            "daily_calorie_target",
            "allow_medical_personalization",
            "personalization_consented_at",
            "personalization_revoked_at",
            "updated_at",
        ]
        read_only_fields = [
            "personalization_consented_at",
            "personalization_revoked_at",
            "updated_at",
        ]

    def validate_allergies(self, value):
        return _clean_string_list(value, "Allergies")

    def validate_ingredients_to_avoid(self, value):
        return _clean_string_list(value, "Ingredients to avoid")

    def validate_health_goals(self, value):
        return _clean_string_list(value, "Health goals")

    def validate_clinician_instructions(self, value):
        return value.strip()


class MedicalReportAIConsentSerializer(serializers.Serializer):
    exists = serializers.BooleanField(read_only=True)
    explicitly_consented = serializers.BooleanField(read_only=True)
    active = serializers.BooleanField(read_only=True)
    policy_version = serializers.CharField(read_only=True, allow_null=True)
    consented_at = serializers.DateTimeField(read_only=True, allow_null=True)
    revoked_at = serializers.DateTimeField(read_only=True, allow_null=True)

    def to_representation(self, instance):
        if instance is None:
            return {
                "exists": False,
                "explicitly_consented": False,
                "active": False,
                "policy_version": None,
                "consented_at": None,
                "revoked_at": None,
            }
        return {
            "exists": True,
            "explicitly_consented": instance.explicitly_consented,
            "active": instance.active,
            "policy_version": instance.policy_version,
            "consented_at": instance.consented_at,
            "revoked_at": instance.revoked_at,
        }


class MedicalReportAIInsightSerializer(serializers.ModelSerializer):
    class Meta:
        model = MedicalReportAIInsight
        fields = [
            "educational_summary",
            "biomarkers",
            "suggested_dietary_tags",
            "generated_at",
            "simulated",
        ]
        read_only_fields = fields


class MedicalReportSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    consent = serializers.SerializerMethodField()
    ai_insights = serializers.SerializerMethodField()

    class Meta:
        model = MedicalReport
        fields = [
            "id",
            "title",
            "report_type",
            "report_date",
            "private_notes",
            "original_filename",
            "file_size",
            "content_type",
            "file_url",
            "created_at",
            "consent",
            "ai_insights",
        ]
        read_only_fields = [
            "id",
            "original_filename",
            "file_size",
            "content_type",
            "created_at",
        ]

    def get_file_url(self, report):
        return reverse("medical-report-file", kwargs={"pk": report.pk})

    def get_consent(self, report):
        consent = getattr(report, "ai_consent", None)
        return MedicalReportAIConsentSerializer().to_representation(consent)

    def get_ai_insights(self, report):
        consent = getattr(report, "ai_consent", None)
        if consent is None or not consent.active:
            return None
        insight = getattr(report, "ai_insight", None)
        if insight is None:
            return None
        return MedicalReportAIInsightSerializer(insight).data


class MedicalReportWriteSerializer(serializers.ModelSerializer):
    customer = serializers.PrimaryKeyRelatedField(read_only=True)
    title = serializers.CharField(min_length=2, max_length=255)
    report_type = serializers.ChoiceField(choices=REPORT_TYPE_CHOICES)
    report_date = serializers.DateField(required=False, allow_null=True)
    private_notes = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=5000,
    )
    file = serializers.FileField(validators=[validate_report_file])

    class Meta:
        model = MedicalReport
        fields = [
            "customer",
            "title",
            "report_type",
            "report_date",
            "private_notes",
            "file",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance is not None:
            self.fields["file"].required = False
            self.fields["file"].allow_null = False

    def validate_title(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Enter a title with at least 2 characters.")
        return cleaned

    def to_representation(self, instance):
        return MedicalReportSerializer(instance, context=self.context).data

    def create(self, validated_data):
        customer = validated_data.pop("customer")
        uploaded_file = validated_data["file"]
        return MedicalReport.objects.create(
            customer=customer,
            original_filename=safe_original_filename(uploaded_file.name),
            file_size=uploaded_file.size,
            content_type=uploaded_file.validated_content_type,
            **validated_data,
        )

    def update(self, instance, validated_data):
        replacement = validated_data.get("file")
        if replacement is not None:
            validated_data.update(
                original_filename=safe_original_filename(replacement.name),
                file_size=replacement.size,
                content_type=replacement.validated_content_type,
            )

        old_name = instance.file.name if instance.file else None
        old_storage = instance.file.storage if old_name else None

        try:
            instance = super().update(instance, validated_data)
        except Exception:
            if (
                replacement is not None
                and instance.file
                and instance.file.name != old_name
            ):
                delete_stored_file(instance.file.storage, instance.file.name)
            raise

        if replacement is not None and old_name and old_name != instance.file.name:
            transaction.on_commit(
                partial(delete_stored_file, old_storage, old_name)
            )
        return instance


class AIConsentSerializer(serializers.Serializer):
    explicitly_consented = serializers.BooleanField(required=True)
    policy_version = serializers.ChoiceField(
        required=True,
        choices=[(AI_CONSENT_POLICY_VERSION, AI_CONSENT_POLICY_VERSION)],
    )

    def validate_explicitly_consented(self, value):
        raw_value = self.initial_data.get("explicitly_consented")
        if raw_value is not True or value is not True:
            raise serializers.ValidationError("Explicit consent must be the JSON boolean true.")
        return value
