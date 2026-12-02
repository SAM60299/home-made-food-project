from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .generator import (
    build_grocery_list,
    compute_data_completeness,
    get_replacement_options,
    populate_weekly_plan,
    replace_planned_meal,
    resolve_medical_personalization,
)
from .models import DietPlan, PlanStatus, PlannedMeal
from .serializers import (
    DietPlanCreateSerializer,
    DietPlanDetailSerializer,
    DietPlanSummarySerializer,
    DietPlanUpdateSerializer,
    PlannedMealSerializer,
    ReplaceMealSerializer,
    UpdateServingSizeSerializer,
)


class DietPlanViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return DietPlan.objects.none()
        return (
            DietPlan.objects.filter(customer=user)
            .select_related("source_report")
            .prefetch_related("days__meals")
            .order_by("-updated_at", "-created_at")
        )

    def get_serializer_class(self):
        if self.action == "list":
            return DietPlanSummarySerializer
        if self.action == "create":
            return DietPlanCreateSerializer
        if self.action in {"update", "partial_update"}:
            return DietPlanUpdateSerializer
        return DietPlanDetailSerializer

    def create(self, request, *args, **kwargs):
        serializer = DietPlanCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        source_report = data.get("source_report_id")
        used_medical, medical_tags, disclaimer = resolve_medical_personalization(
            user=request.user,
            source_report=source_report,
            allow_medical_flag=data.get("use_medical_personalization", False),
        )

        title = (data.get("title") or "").strip() or "Balanced weekly diet plan"

        with transaction.atomic():
            plan = DietPlan.objects.create(
                customer=request.user,
                title=title,
                status=PlanStatus.DRAFT,
                planning_mode=data["planning_mode"],
                combination_tags=data.get("combination_tags", []),
                source_report=source_report if used_medical else None,
                used_medical_personalization=used_medical,
                medical_tags_applied=medical_tags,
                clinician_instructions=data.get("clinician_instructions", ""),
                diet_preference=data.get("diet_preference", "Balanced"),
                allergies=data.get("allergies", []),
                ingredients_to_avoid=data.get("ingredients_to_avoid", []),
                fitness_goals=data.get("fitness_goals", []),
                activity_level=data.get("activity_level", "moderate"),
                workout_timing=data.get("workout_timing", ""),
                daily_calorie_target=data.get("daily_calorie_target", 2000),
                disclaimer_text=disclaimer,
                generation_source="template_deterministic",
                generation_seed=0,
            )
            score, notes = compute_data_completeness(plan)
            plan.data_completeness_score = score
            plan.data_completeness_notes = notes
            plan.save(update_fields=["data_completeness_score", "data_completeness_notes"])

            populate_weekly_plan(plan, seed_offset=0)

        plan = self.get_queryset().get(pk=plan.pk)
        return Response(DietPlanDetailSerializer(plan).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        plan = self.get_object()
        serializer = DietPlanUpdateSerializer(
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if "title" in data:
            plan.title = (data["title"] or "").strip() or "Balanced weekly diet plan"
        for field in (
            "planning_mode",
            "combination_tags",
            "clinician_instructions",
            "diet_preference",
            "allergies",
            "ingredients_to_avoid",
            "fitness_goals",
            "activity_level",
            "workout_timing",
            "daily_calorie_target",
        ):
            if field in data:
                setattr(plan, field, data[field])

        if "source_report_id" in data or "use_medical_personalization" in data:
            next_report = data.get("source_report_id", plan.source_report)
            next_flag = data.get("use_medical_personalization", plan.used_medical_personalization)
            used_medical, medical_tags, disclaimer = resolve_medical_personalization(
                user=request.user,
                source_report=next_report,
                allow_medical_flag=next_flag,
            )
            plan.source_report = next_report if used_medical else None
            plan.used_medical_personalization = used_medical
            plan.medical_tags_applied = medical_tags
            plan.disclaimer_text = disclaimer

        score, notes = compute_data_completeness(plan)
        plan.data_completeness_score = score
        plan.data_completeness_notes = notes

        should_regenerate = data.get("regenerate", True)
        with transaction.atomic():
            if should_regenerate:
                plan.generation_seed += 1
            plan.save()
            if should_regenerate:
                populate_weekly_plan(plan, seed_offset=plan.generation_seed)

        plan = self.get_queryset().get(pk=plan.pk)
        return Response(DietPlanDetailSerializer(plan).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="save-plan")
    def save_plan(self, request, pk=None):
        plan = self.get_object()
        plan.status = PlanStatus.SAVED
        plan.saved_at = timezone.now()
        plan.save(update_fields=["status", "saved_at", "updated_at"])
        plan = self.get_queryset().get(pk=plan.pk)
        return Response(DietPlanDetailSerializer(plan).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="regenerate")
    def regenerate(self, request, pk=None):
        plan = self.get_object()
        with transaction.atomic():
            plan.generation_seed += 1
            plan.status = PlanStatus.DRAFT
            plan.save(update_fields=["generation_seed", "status", "updated_at"])
            populate_weekly_plan(plan, seed_offset=plan.generation_seed)
        plan = self.get_queryset().get(pk=plan.pk)
        return Response(DietPlanDetailSerializer(plan).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get"], url_path="grocery-list")
    def grocery_list(self, request, pk=None):
        plan = self.get_object()
        return Response(build_grocery_list(plan), status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=["patch"],
        url_path=r"meals/(?P<meal_id>[^/.]+)/serving-size",
    )
    def update_serving_size(self, request, pk=None, meal_id=None):
        plan = self.get_object()
        meal = get_object_or_404(PlannedMeal, id=meal_id, day_plan__diet_plan=plan)
        serializer = UpdateServingSizeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            meal.serving_size = serializer.validated_data["serving_size"]
            meal.save(update_fields=["serving_size"])
            meal.day_plan.recalculate_nutrition(save=True)

        plan = self.get_queryset().get(pk=plan.pk)
        return Response(DietPlanDetailSerializer(plan).data, status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=["post"],
        url_path=r"meals/(?P<meal_id>[^/.]+)/replace",
    )
    def replace_meal(self, request, pk=None, meal_id=None):
        plan = self.get_object()
        meal = get_object_or_404(PlannedMeal, id=meal_id, day_plan__diet_plan=plan)
        serializer = ReplaceMealSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        replace_planned_meal(
            meal,
            plan,
            preferred_meal_code=serializer.validated_data.get("meal_code") or None,
        )
        plan = self.get_queryset().get(pk=plan.pk)
        return Response(DietPlanDetailSerializer(plan).data, status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=["get"],
        url_path=r"meals/(?P<meal_id>[^/.]+)/alternatives",
    )
    def meal_alternatives(self, request, pk=None, meal_id=None):
        plan = self.get_object()
        meal = get_object_or_404(PlannedMeal, id=meal_id, day_plan__diet_plan=plan)
        options = get_replacement_options(meal, plan)
        payload = [
            {
                "meal_code": opt["code"],
                "name": opt["name"],
                "description": opt["description"],
                "serving_label": opt["serving_label"],
                "prep_time_minutes": opt["prep_time_minutes"],
                "calories": round(opt["calories"] * meal.serving_size, 1),
                "protein_g": round(opt["protein_g"] * meal.serving_size, 1),
                "carbs_g": round(opt["carbs_g"] * meal.serving_size, 1),
                "fat_g": round(opt["fat_g"] * meal.serving_size, 1),
                "dietary_tags": opt["tags"],
            }
            for opt in options
        ]
        return Response({"alternatives": payload}, status=status.HTTP_200_OK)
