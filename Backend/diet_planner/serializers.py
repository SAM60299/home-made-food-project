from rest_framework import serializers

from health_reports.models import ActivityLevel, DietPreference, MedicalReport

from .models import DietDayPlan, DietPlan, PlannedMeal, PlanningMode

ALLOWED_COMBINATION_TAGS = [
    "Vegetarian",
    "Vegan",
    "Food allergy",
    "Gym timing",
]


def _clean_text_list(items, field_label, max_items=25, max_len=80):
    if not isinstance(items, list):
        raise serializers.ValidationError(f"{field_label} must be a list of strings.")
    cleaned = []
    seen = set()
    for raw in items:
        if not isinstance(raw, str):
            raise serializers.ValidationError(f"Each entry in {field_label.lower()} must be text.")
        val = raw.strip()
        if not val:
            continue
        if len(val) > max_len:
            raise serializers.ValidationError(
                f"Each entry in {field_label.lower()} must be {max_len} characters or fewer."
            )
        key = val.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(val)
    if len(cleaned) > max_items:
        raise serializers.ValidationError(f"{field_label} cannot exceed {max_items} items.")
    return cleaned


class PlannedMealSerializer(serializers.ModelSerializer):
    slot_label = serializers.CharField(source="get_slot_display", read_only=True)
    calories = serializers.FloatField(read_only=True)
    protein_g = serializers.FloatField(read_only=True)
    carbs_g = serializers.FloatField(read_only=True)
    fat_g = serializers.FloatField(read_only=True)
    fiber_g = serializers.FloatField(read_only=True)
    sodium_mg = serializers.FloatField(read_only=True)
    sugar_g = serializers.FloatField(read_only=True)

    class Meta:
        model = PlannedMeal
        fields = [
            "id",
            "slot",
            "slot_label",
            "slot_order",
            "meal_code",
            "name",
            "description",
            "serving_size",
            "serving_label",
            "prep_time_minutes",
            "ingredients",
            "dietary_tags",
            "rationale",
            "calories",
            "protein_g",
            "carbs_g",
            "fat_g",
            "fiber_g",
            "sodium_mg",
            "sugar_g",
        ]
        read_only_fields = fields


class DietDayPlanSerializer(serializers.ModelSerializer):
    meals = PlannedMealSerializer(many=True, read_only=True)
    nutrition_summary = serializers.SerializerMethodField()

    class Meta:
        model = DietDayPlan
        fields = [
            "id",
            "day_index",
            "day_name",
            "day_short",
            "nutrition_summary",
            "meals",
        ]
        read_only_fields = fields

    def get_nutrition_summary(self, obj):
        return {
            "calories": round(obj.total_calories, 1),
            "protein_g": round(obj.total_protein_g, 1),
            "carbs_g": round(obj.total_carbs_g, 1),
            "fat_g": round(obj.total_fat_g, 1),
            "fiber_g": round(obj.total_fiber_g, 1),
            "sodium_mg": round(obj.total_sodium_mg, 1),
            "sugar_g": round(obj.total_sugar_g, 1),
        }


class DietPlanSummarySerializer(serializers.ModelSerializer):
    planning_mode_label = serializers.CharField(source="get_planning_mode_display", read_only=True)
    source_report_title = serializers.SerializerMethodField()
    days_count = serializers.SerializerMethodField()

    class Meta:
        model = DietPlan
        fields = [
            "id",
            "title",
            "status",
            "planning_mode",
            "planning_mode_label",
            "combination_tags",
            "source_report",
            "source_report_title",
            "used_medical_personalization",
            "diet_preference",
            "daily_calorie_target",
            "data_completeness_score",
            "days_count",
            "created_at",
            "updated_at",
            "saved_at",
        ]
        read_only_fields = fields

    def get_source_report_title(self, obj):
        return obj.source_report.title if obj.source_report else None

    def get_days_count(self, obj):
        return obj.days.count()


class DietPlanDetailSerializer(serializers.ModelSerializer):
    planning_mode_label = serializers.CharField(source="get_planning_mode_display", read_only=True)
    source_report_title = serializers.SerializerMethodField()
    days = DietDayPlanSerializer(many=True, read_only=True)

    class Meta:
        model = DietPlan
        fields = [
            "id",
            "title",
            "status",
            "planning_mode",
            "planning_mode_label",
            "combination_tags",
            "source_report",
            "source_report_title",
            "used_medical_personalization",
            "medical_tags_applied",
            "clinician_instructions",
            "diet_preference",
            "allergies",
            "ingredients_to_avoid",
            "fitness_goals",
            "activity_level",
            "workout_timing",
            "daily_calorie_target",
            "meals_per_day",
            "disclaimer_text",
            "data_completeness_score",
            "data_completeness_notes",
            "generation_source",
            "created_at",
            "updated_at",
            "saved_at",
            "days",
        ]
        read_only_fields = fields

    def get_source_report_title(self, obj):
        return obj.source_report.title if obj.source_report else None


class DietPlanCreateSerializer(serializers.Serializer):
    title = serializers.CharField(required=False, allow_blank=True, max_length=255)
    planning_mode = serializers.ChoiceField(
        choices=PlanningMode.choices,
        default=PlanningMode.GENERAL_HEALTH,
    )
    combination_tags = serializers.ListField(
        child=serializers.CharField(max_length=40),
        required=False,
        default=list,
    )
    source_report_id = serializers.UUIDField(required=False, allow_null=True)
    use_medical_personalization = serializers.BooleanField(required=False, default=False)
    clinician_instructions = serializers.CharField(required=False, allow_blank=True, max_length=2000, default="")
    diet_preference = serializers.ChoiceField(
        choices=DietPreference.choices,
        required=False,
        default=DietPreference.BALANCED,
    )
    allergies = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
        default=list,
    )
    ingredients_to_avoid = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
        default=list,
    )
    fitness_goals = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
        default=list,
    )
    activity_level = serializers.ChoiceField(
        choices=ActivityLevel.choices,
        required=False,
        default=ActivityLevel.MODERATE,
    )
    workout_timing = serializers.CharField(required=False, allow_blank=True, max_length=64, default="")
    daily_calorie_target = serializers.IntegerField(
        required=False,
        min_value=1200,
        max_value=4500,
        default=2000,
    )

    def validate_combination_tags(self, value):
        cleaned = _clean_text_list(value, "Combination tags", max_items=10, max_len=40)
        return cleaned

    def validate_allergies(self, value):
        return _clean_text_list(value, "Allergies")

    def validate_ingredients_to_avoid(self, value):
        return _clean_text_list(value, "Ingredients to avoid")

    def validate_fitness_goals(self, value):
        return _clean_text_list(value, "Fitness goals")

    def validate_clinician_instructions(self, value):
        return value.strip()

    def validate_source_report_id(self, value):
        if value is None:
            return None
        request = self.context.get("request")
        if request is None or not request.user.is_authenticated:
            raise serializers.ValidationError("Authentication is required.")
        try:
            return MedicalReport.objects.select_related("ai_consent", "ai_insight").get(
                id=value,
                customer=request.user,
            )
        except MedicalReport.DoesNotExist:
            raise serializers.ValidationError("Selected medical report was not found in your account.")


class DietPlanUpdateSerializer(DietPlanCreateSerializer):
    regenerate = serializers.BooleanField(required=False, default=True)


class UpdateServingSizeSerializer(serializers.Serializer):
    serving_size = serializers.FloatField(min_value=0.25, max_value=4.0)

    def validate_serving_size(self, value):
        return round(float(value), 2)


class ReplaceMealSerializer(serializers.Serializer):
    meal_code = serializers.CharField(required=False, allow_blank=True, max_length=64)
