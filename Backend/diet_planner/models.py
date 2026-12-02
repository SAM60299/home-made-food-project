import uuid

from django.conf import settings
from django.db import models

from health_reports.models import ActivityLevel, DietPreference, MedicalReport


class PlanningMode(models.TextChoices):
    MEDICAL_REPORT = "medical_report", "Medical Report-Based Plan"
    GENERAL_HEALTH = "general_health", "General Health & Balanced Eating"
    VEGETARIAN = "vegetarian", "Vegetarian Diet Plan"
    GYM_FITNESS = "gym_fitness", "Gym & Fitness Diet Plan"
    CUSTOM = "custom", "Custom Diet Plan"


class PlanStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SAVED = "saved", "Saved"


class MealSlot(models.TextChoices):
    BREAKFAST = "breakfast", "Breakfast"
    LUNCH = "lunch", "Lunch"
    DINNER = "dinner", "Dinner"
    SNACK = "snack", "Optional snack"


SLOT_ORDER_MAP = {
    MealSlot.BREAKFAST: 0,
    MealSlot.LUNCH: 1,
    MealSlot.DINNER: 2,
    MealSlot.SNACK: 3,
}

DEFAULT_DISCLAIMER = (
    "Educational meal planning preview using sample nutritional estimates. "
    "This plan is not medical advice, diagnosis, or clinical nutrition therapy. "
    "Consult a qualified healthcare professional or registered dietitian for medical dietary needs."
)


class DietPlan(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="diet_plans",
    )
    title = models.CharField(max_length=255, default="Balanced weekly diet plan")
    status = models.CharField(
        max_length=16,
        choices=PlanStatus.choices,
        default=PlanStatus.DRAFT,
    )
    planning_mode = models.CharField(
        max_length=32,
        choices=PlanningMode.choices,
        default=PlanningMode.GENERAL_HEALTH,
    )
    combination_tags = models.JSONField(default=list, blank=True)
    source_report = models.ForeignKey(
        MedicalReport,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="diet_plans",
    )
    used_medical_personalization = models.BooleanField(default=False)
    medical_tags_applied = models.JSONField(default=list, blank=True)
    clinician_instructions = models.TextField(blank=True, default="")
    diet_preference = models.CharField(
        max_length=32,
        choices=DietPreference.choices,
        default=DietPreference.BALANCED,
    )
    allergies = models.JSONField(default=list, blank=True)
    ingredients_to_avoid = models.JSONField(default=list, blank=True)
    fitness_goals = models.JSONField(default=list, blank=True)
    activity_level = models.CharField(
        max_length=24,
        choices=ActivityLevel.choices,
        default=ActivityLevel.MODERATE,
    )
    workout_timing = models.CharField(max_length=64, blank=True, default="")
    daily_calorie_target = models.PositiveIntegerField(default=2000)
    meals_per_day = models.PositiveSmallIntegerField(default=4)
    disclaimer_text = models.TextField(default=DEFAULT_DISCLAIMER)
    data_completeness_score = models.PositiveSmallIntegerField(default=70)
    data_completeness_notes = models.JSONField(default=list, blank=True)
    generation_source = models.CharField(max_length=32, default="template_deterministic")
    generation_seed = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    saved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-updated_at", "-created_at"]
        indexes = [
            models.Index(fields=["customer", "-updated_at"], name="dietplan_owner_updated_idx"),
        ]

    def __str__(self):
        return f"{self.title} ({self.customer.username}, {self.status})"


class DietDayPlan(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    diet_plan = models.ForeignKey(
        DietPlan,
        on_delete=models.CASCADE,
        related_name="days",
    )
    day_index = models.PositiveSmallIntegerField()
    day_name = models.CharField(max_length=16)
    day_short = models.CharField(max_length=8)
    total_calories = models.FloatField(default=0.0)
    total_protein_g = models.FloatField(default=0.0)
    total_carbs_g = models.FloatField(default=0.0)
    total_fat_g = models.FloatField(default=0.0)
    total_fiber_g = models.FloatField(default=0.0)
    total_sodium_mg = models.FloatField(default=0.0)
    total_sugar_g = models.FloatField(default=0.0)

    class Meta:
        ordering = ["day_index"]
        constraints = [
            models.UniqueConstraint(
                fields=["diet_plan", "day_index"],
                name="unique_diet_day_per_plan",
            )
        ]

    def recalculate_nutrition(self, save=True):
        meals = list(self.meals.all())
        self.total_calories = round(sum(m.calories for m in meals), 1)
        self.total_protein_g = round(sum(m.protein_g for m in meals), 1)
        self.total_carbs_g = round(sum(m.carbs_g for m in meals), 1)
        self.total_fat_g = round(sum(m.fat_g for m in meals), 1)
        self.total_fiber_g = round(sum(m.fiber_g for m in meals), 1)
        self.total_sodium_mg = round(sum(m.sodium_mg for m in meals), 1)
        self.total_sugar_g = round(sum(m.sugar_g for m in meals), 1)
        if save:
            self.save(
                update_fields=[
                    "total_calories",
                    "total_protein_g",
                    "total_carbs_g",
                    "total_fat_g",
                    "total_fiber_g",
                    "total_sodium_mg",
                    "total_sugar_g",
                ]
            )
        return self

    def __str__(self):
        return f"{self.day_name} — {self.diet_plan.title}"


class PlannedMeal(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    day_plan = models.ForeignKey(
        DietDayPlan,
        on_delete=models.CASCADE,
        related_name="meals",
    )
    slot = models.CharField(max_length=24, choices=MealSlot.choices)
    slot_order = models.PositiveSmallIntegerField(default=0)
    meal_code = models.CharField(max_length=64)
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    serving_size = models.FloatField(default=1.0)
    serving_label = models.CharField(max_length=64, default="1 serving")
    prep_time_minutes = models.PositiveSmallIntegerField(default=15)
    ingredients = models.JSONField(default=list, blank=True)
    dietary_tags = models.JSONField(default=list, blank=True)
    rationale = models.TextField(blank=True, default="")

    base_calories = models.FloatField(default=0.0)
    base_protein_g = models.FloatField(default=0.0)
    base_carbs_g = models.FloatField(default=0.0)
    base_fat_g = models.FloatField(default=0.0)
    base_fiber_g = models.FloatField(default=0.0)
    base_sodium_mg = models.FloatField(default=0.0)
    base_sugar_g = models.FloatField(default=0.0)

    class Meta:
        ordering = ["slot_order", "id"]

    @property
    def calories(self):
        return round(self.base_calories * self.serving_size, 1)

    @property
    def protein_g(self):
        return round(self.base_protein_g * self.serving_size, 1)

    @property
    def carbs_g(self):
        return round(self.base_carbs_g * self.serving_size, 1)

    @property
    def fat_g(self):
        return round(self.base_fat_g * self.serving_size, 1)

    @property
    def fiber_g(self):
        return round(self.base_fiber_g * self.serving_size, 1)

    @property
    def sodium_mg(self):
        return round(self.base_sodium_mg * self.serving_size, 1)

    @property
    def sugar_g(self):
        return round(self.base_sugar_g * self.serving_size, 1)

    def __str__(self):
        return f"{self.get_slot_display()}: {self.name} ({self.serving_size}x)"
