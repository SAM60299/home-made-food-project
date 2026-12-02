from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from diet_planner.models import DietPlan, PlannedMeal
from health_reports.files import AI_CONSENT_POLICY_VERSION
from health_reports.models import MedicalReport, MedicalReportAIConsent
from health_reports.services import generate_simulated_insight

DIET_PLANS_URL = "/api/diet-plans/"
TEST_PASSWORD = "A-strong-test-password-482!"
PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n"


class DietPlannerAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="planner_user",
            email="planner@example.com",
            password=TEST_PASSWORD,
        )
        self.other_user = User.objects.create_user(
            username="other_planner",
            email="other_planner@example.com",
            password=TEST_PASSWORD,
        )
        self.client.force_authenticate(self.user)

    def _create_report(self, owner, consented=False):
        report = MedicalReport.objects.create(
            customer=owner,
            title="Lipid Panel 2026",
            report_type="Lipid Panel",
            file=SimpleUploadedFile("lipid.pdf", PDF_BYTES, content_type="application/pdf"),
            original_filename="lipid.pdf",
            file_size=len(PDF_BYTES),
            content_type="application/pdf",
        )
        if consented:
            MedicalReportAIConsent.objects.create(
                report=report,
                explicitly_consented=True,
                policy_version=AI_CONSENT_POLICY_VERSION,
            )
            generate_simulated_insight(report)
        return report

    def test_generate_weekly_plan_creates_7_days_and_4_meals_each(self):
        response = self.client.post(
            DIET_PLANS_URL,
            {
                "planning_mode": "general_health",
                "combination_tags": ["Vegetarian"],
                "diet_preference": "Vegetarian",
                "allergies": ["Peanuts"],
                "ingredients_to_avoid": ["Tofu"],
                "fitness_goals": ["Steady energy"],
                "activity_level": "moderate",
                "daily_calorie_target": 2000,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["status"], "draft")
        self.assertEqual(response.data["title"], "Balanced weekly diet plan")
        self.assertFalse(response.data["used_medical_personalization"])
        self.assertEqual(len(response.data["days"]), 7)

        for day in response.data["days"]:
            self.assertEqual(len(day["meals"]), 4)
            # Ensure excluded ingredient "tofu" is never included
            for meal in day["meals"]:
                self.assertNotIn("tofu", meal["name"].lower())
            # Daily nutrition matches sum of meals
            expected_cals = round(sum(m["calories"] for m in day["meals"]), 1)
            self.assertAlmostEqual(day["nutrition_summary"]["calories"], expected_cals, places=1)

    def test_medical_personalization_requires_active_consent(self):
        unconsented_report = self._create_report(self.user, consented=False)
        res_without_consent = self.client.post(
            DIET_PLANS_URL,
            {
                "planning_mode": "medical_report",
                "source_report_id": str(unconsented_report.id),
                "use_medical_personalization": True,
            },
            format="json",
        )
        self.assertEqual(res_without_consent.status_code, 201)
        self.assertFalse(res_without_consent.data["used_medical_personalization"])
        self.assertIsNone(res_without_consent.data["source_report"])
        self.assertEqual(res_without_consent.data["medical_tags_applied"], [])

        consented_report = self._create_report(self.user, consented=True)
        res_with_consent = self.client.post(
            DIET_PLANS_URL,
            {
                "planning_mode": "medical_report",
                "source_report_id": str(consented_report.id),
                "use_medical_personalization": True,
            },
            format="json",
        )
        self.assertEqual(res_with_consent.status_code, 201)
        self.assertTrue(res_with_consent.data["used_medical_personalization"])
        self.assertEqual(str(res_with_consent.data["source_report"]), str(consented_report.id))
        self.assertIn("Lower sodium", res_with_consent.data["medical_tags_applied"])

    def test_cannot_use_another_users_medical_report(self):
        other_report = self._create_report(self.other_user, consented=True)
        res = self.client.post(
            DIET_PLANS_URL,
            {
                "planning_mode": "medical_report",
                "source_report_id": str(other_report.id),
                "use_medical_personalization": True,
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("source_report_id", res.data)

    def test_serving_size_update_and_meal_replacement_recalculate_daily_nutrition(self):
        created = self.client.post(
            DIET_PLANS_URL,
            {"planning_mode": "gym_fitness", "daily_calorie_target": 2200},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        plan_id = created.data["id"]
        monday = created.data["days"][0]
        breakfast = monday["meals"][0]
        original_day_cals = monday["nutrition_summary"]["calories"]

        # Update serving size to 2.0
        scaled = self.client.patch(
            f"{DIET_PLANS_URL}{plan_id}/meals/{breakfast['id']}/serving-size/",
            {"serving_size": 2.0},
            format="json",
        )
        self.assertEqual(scaled.status_code, 200)
        updated_monday = scaled.data["days"][0]
        self.assertNotEqual(updated_monday["nutrition_summary"]["calories"], original_day_cals)
        self.assertEqual(updated_monday["meals"][0]["serving_size"], 2.0)

        # Replace meal
        replaced = self.client.post(
            f"{DIET_PLANS_URL}{plan_id}/meals/{breakfast['id']}/replace/",
            {},
            format="json",
        )
        self.assertEqual(replaced.status_code, 200)
        replaced_breakfast = replaced.data["days"][0]["meals"][0]
        self.assertNotEqual(replaced_breakfast["meal_code"], breakfast["meal_code"])

    def test_save_regenerate_grocery_list_and_owner_isolation(self):
        created = self.client.post(
            DIET_PLANS_URL,
            {"planning_mode": "general_health"},
            format="json",
        )
        plan_id = created.data["id"]

        saved = self.client.post(f"{DIET_PLANS_URL}{plan_id}/save-plan/")
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.data["status"], "saved")
        self.assertIsNotNone(saved.data["saved_at"])

        grocery = self.client.get(f"{DIET_PLANS_URL}{plan_id}/grocery-list/")
        self.assertEqual(grocery.status_code, 200)
        self.assertGreater(grocery.data["total_items"], 0)
        self.assertGreater(len(grocery.data["categories"]), 0)

        regen = self.client.post(f"{DIET_PLANS_URL}{plan_id}/regenerate/")
        self.assertEqual(regen.status_code, 200)
        self.assertEqual(regen.data["status"], "draft")
        self.assertEqual(len(regen.data["days"]), 7)

        # Other user gets 404
        self.client.force_authenticate(self.other_user)
        forbidden = self.client.get(f"{DIET_PLANS_URL}{plan_id}/")
        self.assertEqual(forbidden.status_code, 404)
        self.assertTrue(DietPlan.objects.filter(id=plan_id).exists())
        self.assertEqual(PlannedMeal.objects.filter(day_plan__diet_plan_id=plan_id).count(), 28)
