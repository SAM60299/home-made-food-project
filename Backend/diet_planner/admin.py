from django.contrib import admin

from .models import DietDayPlan, DietPlan, PlannedMeal


@admin.register(DietPlan)
class DietPlanAdmin(admin.ModelAdmin):
    list_display = [
        "title",
        "customer",
        "planning_mode",
        "status",
        "used_medical_personalization",
        "daily_calorie_target",
        "updated_at",
    ]
    list_filter = ["status", "planning_mode", "used_medical_personalization"]
    search_fields = ["title", "customer__username"]


@admin.register(DietDayPlan)
class DietDayPlanAdmin(admin.ModelAdmin):
    list_display = ["diet_plan", "day_name", "total_calories", "total_protein_g"]
    list_filter = ["day_name"]


@admin.register(PlannedMeal)
class PlannedMealAdmin(admin.ModelAdmin):
    list_display = ["name", "slot", "day_plan", "serving_size", "base_calories"]
    list_filter = ["slot"]
