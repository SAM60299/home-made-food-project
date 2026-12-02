import copy
import shutil
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import Resolver404, resolve
from rest_framework.test import APITestCase

from health_reports.files import MAX_REPORT_FILE_SIZE
from health_reports.models import MedicalReport, MedicalReportAIConsent, MedicalReportAIInsight

REGISTER_URL = "/api/auth/register/"
LOGIN_URL = "/api/auth/login/"
REFRESH_URL = "/api/auth/refresh/"
ME_URL = "/api/auth/me/"
REPORTS_URL = "/api/medical-reports/"
POLICY_VERSION = "v1.0-2026"
TEST_PASSWORD = "A-strong-test-password-482!"
PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n"
JPEG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\xff\xd9"
PNG_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"


def upload(name="blood-test.pdf", content=PDF_BYTES, content_type="application/pdf"):
    return SimpleUploadedFile(name, content, content_type=content_type)


class AuthenticationTests(APITestCase):
    def setUp(self):
        self.registration_data = {
            "username": "alex",
            "email": "alex@example.com",
            "password": TEST_PASSWORD,
            "first_name": "Alex",
            "last_name": "Morgan",
        }

    def test_registration_returns_user_and_jwt_tokens(self):
        response = self.client.post(REGISTER_URL, self.registration_data, format="json")

        self.assertEqual(response.status_code, 201)
        self.assertEqual(set(response.data), {"user", "access", "refresh"})
        self.assertEqual(
            response.data["user"],
            {
                "id": response.data["user"]["id"],
                "username": "alex",
                "email": "alex@example.com",
                "first_name": "Alex",
                "last_name": "Morgan",
            },
        )
        user = response.wsgi_request.user
        self.assertFalse(user.is_authenticated)
        from django.contrib.auth.models import User

        created_user = User.objects.get(username="alex")
        self.assertTrue(created_user.check_password(TEST_PASSWORD))
        self.assertTrue(response.data["access"])
        self.assertTrue(response.data["refresh"])

    def test_registration_returns_standard_validation_errors(self):
        invalid_email = self.client.post(
            REGISTER_URL,
            {**self.registration_data, "email": "not-an-email"},
            format="json",
        )
        self.assertEqual(invalid_email.status_code, 400)
        self.assertIn("email", invalid_email.data)

        weak_password = self.client.post(
            REGISTER_URL,
            {**self.registration_data, "password": "123"},
            format="json",
        )
        self.assertEqual(weak_password.status_code, 400)
        self.assertTrue(
            "password" in weak_password.data
            or "non_field_errors" in weak_password.data
        )

    def test_duplicate_username_is_rejected(self):
        self.client.post(REGISTER_URL, self.registration_data, format="json")
        response = self.client.post(REGISTER_URL, self.registration_data, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("username", response.data)

    def test_login_returns_same_token_shape_and_rejects_bad_password(self):
        registered = self.client.post(REGISTER_URL, self.registration_data, format="json")
        self.assertEqual(registered.status_code, 201)

        response = self.client.post(
            LOGIN_URL,
            {"username": "alex", "password": TEST_PASSWORD},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.data), {"user", "access", "refresh"})
        self.assertEqual(response.data["user"], registered.data["user"])

        bad_response = self.client.post(
            LOGIN_URL,
            {"username": "alex", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(bad_response.status_code, 401)
        self.assertIn("detail", bad_response.data)

    def test_refresh_returns_only_a_new_access_token(self):
        registered = self.client.post(REGISTER_URL, self.registration_data, format="json")
        response = self.client.post(
            REFRESH_URL,
            {"refresh": registered.data["refresh"]},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.data), {"access"})
        self.assertTrue(response.data["access"])

    def test_me_requires_bearer_auth_and_returns_current_user(self):
        unauthenticated = self.client.get(ME_URL)
        self.assertEqual(unauthenticated.status_code, 401)
        self.assertEqual(
            unauthenticated.data["detail"],
            "Authentication credentials were not provided.",
        )

        registered = self.client.post(REGISTER_URL, self.registration_data, format="json")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {registered.data['access']}")
        response = self.client.get(ME_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"user": registered.data["user"]})


class MedicalReportAPITests(APITestCase):
    def setUp(self):
        from django.contrib.auth.models import User

        self.media_root = Path(tempfile.mkdtemp(prefix="medical-report-tests-"))
        self.addCleanup(shutil.rmtree, self.media_root, True)
        storage_settings = copy.deepcopy(settings.STORAGES)
        storage_settings["default"]["OPTIONS"]["location"] = self.media_root
        media_override = override_settings(
            MEDIA_ROOT=self.media_root,
            STORAGES=storage_settings,
        )
        media_override.enable()
        self.addCleanup(media_override.disable)

        self.owner = User.objects.create_user(
            username="owner",
            email="owner@example.com",
            password=TEST_PASSWORD,
        )
        self.other_user = User.objects.create_user(
            username="other",
            email="other@example.com",
            password=TEST_PASSWORD,
        )
        self.client.force_authenticate(self.owner)

    def create_report(self, **overrides):
        data = {
            "title": "Annual blood test",
            "report_type": "Blood Test",
            "file": upload(),
            "private_notes": "",
        }
        for key, value in overrides.items():
            if value is None:
                data.pop(key, None)
            else:
                data[key] = value

        response = self.client.post(REPORTS_URL, data, format="multipart")
        self.assertEqual(response.status_code, 201, response.data)
        report = MedicalReport.objects.get(id=response.data["id"])
        return report, response

    def consent(self, report, **overrides):
        data = {
            "explicitly_consented": True,
            "policy_version": POLICY_VERSION,
        }
        data.update(overrides)
        return self.client.post(
            f"{REPORTS_URL}{report.id}/consent-ai/",
            data,
            format="json",
        )

    def test_report_create_returns_exact_contract_shape_and_private_metadata(self):
        report, response = self.create_report(
            title="Annual blood test",
            report_date="2026-11-02",
            private_notes="Private note",
        )

        self.assertEqual(
            set(response.data),
            {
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
            },
        )
        self.assertEqual(report.customer, self.owner)
        self.assertEqual(response.data["original_filename"], "blood-test.pdf")
        self.assertEqual(response.data["file_size"], len(PDF_BYTES))
        self.assertEqual(response.data["content_type"], "application/pdf")
        self.assertEqual(
            response.data["file_url"],
            f"/api/medical-reports/{report.id}/file/",
        )
        self.assertEqual(
            response.data["consent"],
            {
                "exists": False,
                "explicitly_consented": False,
                "active": False,
                "policy_version": None,
                "consented_at": None,
                "revoked_at": None,
            },
        )
        self.assertIsNone(response.data["ai_insights"])
        self.assertNotIn("customer", response.data)
        self.assertNotIn("file", response.data)

        stored_path = Path(report.file.path)
        self.assertTrue(stored_path.is_relative_to(self.media_root))
        self.assertTrue(stored_path.is_file())
        self.assertNotEqual(stored_path.name, "blood-test.pdf")
        self.assertIsNone(report.file.url)

    def test_customer_is_ignored_on_create(self):
        from django.contrib.auth.models import User

        response = self.client.post(
            REPORTS_URL,
            {
                "customer": self.other_user.id,
                "title": "Owned report",
                "report_type": "Other",
                "file": upload(),
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        report = MedicalReport.objects.get(id=response.data["id"])
        self.assertEqual(report.customer, self.owner)
        self.assertFalse(User.objects.filter(medical_reports=report, username="other").exists())

    def test_list_is_owner_scoped_and_newest_first(self):
        first, _ = self.create_report(title="First report")
        second, _ = self.create_report(title="Second report")
        self.client.force_authenticate(self.other_user)
        other_report, _ = self.create_report(title="Other user report")

        self.client.force_authenticate(self.owner)
        response = self.client.get(REPORTS_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id"] for item in response.data],
            [str(second.id), str(first.id)],
        )
        self.assertNotIn(str(other_report.id), [item["id"] for item in response.data])

    def test_every_report_endpoint_requires_authentication(self):
        report, _ = self.create_report()
        self.client.force_authenticate(None)

        requests = [
            ("get", REPORTS_URL, None),
            ("post", REPORTS_URL, None),
            ("get", f"{REPORTS_URL}{report.id}/", None),
            ("patch", f"{REPORTS_URL}{report.id}/", None),
            ("delete", f"{REPORTS_URL}{report.id}/", None),
            ("get", f"{REPORTS_URL}{report.id}/file/", None),
            ("post", f"{REPORTS_URL}{report.id}/consent-ai/", None),
            ("post", f"{REPORTS_URL}{report.id}/revoke-ai-consent/", None),
        ]
        for method, url, data in requests:
            with self.subTest(method=method, url=url):
                response = getattr(self.client, method)(url, data, format="json")
                self.assertEqual(response.status_code, 401)
                self.assertIn("detail", response.data)

    def test_non_owner_gets_404_for_every_detail_action(self):
        report, _ = self.create_report()
        self.client.force_authenticate(self.other_user)
        url = f"{REPORTS_URL}{report.id}"

        requests = [
            ("get", f"{url}/", None),
            ("patch", f"{url}/", {"title": "Hacked title"}),
            ("put", f"{url}/", {"title": "Hacked title", "report_type": "Other"}),
            ("delete", f"{url}/", None),
            ("get", f"{url}/file/", None),
            ("post", f"{url}/consent-ai/", {"explicitly_consented": True}),
            ("post", f"{url}/revoke-ai-consent/", None),
        ]
        for method, request_url, data in requests:
            with self.subTest(method=method, url=request_url):
                response = getattr(self.client, method)(request_url, data, format="json")
                self.assertEqual(response.status_code, 404)
        self.assertTrue(MedicalReport.objects.filter(id=report.id).exists())

    def test_metadata_patch_preserves_the_existing_file(self):
        report, _ = self.create_report()
        old_name = report.file.name

        response = self.client.patch(
            f"{REPORTS_URL}{report.id}/",
            {
                "title": "Updated title",
                "report_date": "2026-11-03",
                "private_notes": "Updated notes",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        report.refresh_from_db()
        self.assertEqual(report.title, "Updated title")
        self.assertEqual(str(report.report_date), "2026-11-03")
        self.assertEqual(report.private_notes, "Updated notes")
        self.assertEqual(report.file.name, old_name)
        self.assertTrue(report.file.storage.exists(old_name))

    def test_put_updates_metadata_without_requiring_file_replacement(self):
        report, _ = self.create_report()
        old_name = report.file.name

        response = self.client.put(
            f"{REPORTS_URL}{report.id}/",
            {
                "title": "Lipid follow-up",
                "report_type": "Lipid Panel",
                "report_date": "2026-11-04",
                "private_notes": "Follow-up",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        report.refresh_from_db()
        self.assertEqual(report.report_type, "Lipid Panel")
        self.assertEqual(report.file.name, old_name)

    def test_file_replacement_cleans_up_the_old_file(self):
        report, _ = self.create_report()
        old_name = report.file.name
        old_path = Path(report.file.path)
        replacement = upload("lipid-panel.png", PNG_BYTES, "image/png")

        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(
                f"{REPORTS_URL}{report.id}/",
                {"title": "Replacement report", "file": replacement},
                format="multipart",
            )

        self.assertEqual(response.status_code, 200)
        report.refresh_from_db()
        self.assertNotEqual(report.file.name, old_name)
        self.assertFalse(old_path.exists())
        self.assertTrue(report.file.storage.exists(report.file.name))
        self.assertEqual(report.original_filename, "lipid-panel.png")
        self.assertEqual(report.file_size, len(PNG_BYTES))
        self.assertEqual(report.content_type, "image/png")

    def test_invalid_replacement_preserves_metadata_and_old_file(self):
        report, _ = self.create_report()
        old_name = report.file.name

        response = self.client.patch(
            f"{REPORTS_URL}{report.id}/",
            {
                "title": "Should not be saved",
                "file": upload("fake.pdf", b"this is not a pdf"),
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("file", response.data)
        report.refresh_from_db()
        self.assertEqual(report.title, "Annual blood test")
        self.assertEqual(report.file.name, old_name)
        self.assertTrue(report.file.storage.exists(old_name))

    def test_delete_removes_report_consent_insight_and_stored_file(self):
        report, _ = self.create_report()
        self.assertEqual(self.consent(report).status_code, 200)
        stored_name = report.file.name
        stored_path = Path(report.file.path)

        response = self.client.delete(f"{REPORTS_URL}{report.id}/")

        self.assertEqual(response.status_code, 204)
        self.assertFalse(MedicalReport.objects.filter(id=report.id).exists())
        self.assertFalse(MedicalReportAIConsent.objects.filter(report_id=report.id).exists())
        self.assertFalse(MedicalReportAIInsight.objects.filter(report_id=report.id).exists())
        self.assertFalse(stored_path.exists())
        self.assertFalse(report.file.storage.exists(stored_name))

    def test_download_is_authenticated_attachment_with_no_public_media_route(self):
        report, _ = self.create_report()

        response = self.client.get(f"{REPORTS_URL}{report.id}/file/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/pdf")
        self.assertTrue(response["Content-Disposition"].startswith("attachment;"))
        self.assertIn("blood-test.pdf", response["Content-Disposition"])
        self.assertEqual(response["X-Content-Type-Options"], "nosniff")
        self.assertEqual(b"".join(response.streaming_content), PDF_BYTES)
        with self.assertRaises(Resolver404):
            resolve(f"/media/{report.file.name}")

    def test_accepts_pdf_jpeg_and_png_signatures(self):
        cases = [
            ("document.pdf", PDF_BYTES, "application/pdf", "application/pdf"),
            ("scan.jpeg", JPEG_BYTES, "image/jpeg", "image/jpeg"),
            ("scan.jpg", JPEG_BYTES, "image/jpg", "image/jpeg"),
            ("lab.png", PNG_BYTES, "image/png", "image/png"),
        ]
        for name, content, declared_type, stored_type in cases:
            with self.subTest(name=name):
                report, response = self.create_report(
                    title=f"Report {name}",
                    file=upload(name, content, declared_type),
                )
                self.assertEqual(report.content_type, stored_type)
                self.assertEqual(response.data["content_type"], stored_type)
                self.assertTrue(report.file.storage.exists(report.file.name))

    def test_rejects_unsupported_extensions_and_spoofed_contents(self):
        cases = [
            upload("notes.txt", b"plain text", "text/plain"),
            upload("fake.pdf", b"not really a pdf", "application/pdf"),
            upload("fake.png", PDF_BYTES, "image/png"),
            upload("not-jpeg.jpg", b"not a jpeg", "image/jpeg"),
        ]
        for invalid_file in cases:
            with self.subTest(name=invalid_file.name):
                response = self.client.post(
                    REPORTS_URL,
                    {
                        "title": "Invalid upload",
                        "report_type": "Other",
                        "file": invalid_file,
                    },
                    format="multipart",
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn("file", response.data)
        self.assertEqual(MedicalReport.objects.count(), 0)

    def test_rejects_mismatched_declared_content_type(self):
        response = self.client.post(
            REPORTS_URL,
            {
                "title": "Mismatched upload",
                "report_type": "Other",
                "file": upload("valid.pdf", PDF_BYTES, "text/plain"),
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("file", response.data)
        self.assertEqual(MedicalReport.objects.count(), 0)

    def test_rejects_files_larger_than_ten_megabytes(self):
        oversized_content = b"%PDF-1.4\n" + (b"x" * MAX_REPORT_FILE_SIZE)
        response = self.client.post(
            REPORTS_URL,
            {
                "title": "Oversized upload",
                "report_type": "Other",
                "file": upload("large.pdf", oversized_content),
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("file", response.data)
        self.assertEqual(MedicalReport.objects.count(), 0)

    def test_metadata_and_required_file_validation(self):
        invalid_payloads = [
            ({"title": "x"}, "title"),
            ({"report_type": "Unknown"}, "report_type"),
            ({"private_notes": "x" * 5001}, "private_notes"),
        ]
        for overrides, error_field in invalid_payloads:
            with self.subTest(field=error_field):
                data = {
                    "title": "Valid title",
                    "report_type": "Other",
                    "file": upload(),
                    **overrides,
                }
                response = self.client.post(REPORTS_URL, data, format="multipart")
                self.assertEqual(response.status_code, 400)
                self.assertIn(error_field, response.data)

        missing_file = self.client.post(
            REPORTS_URL,
            {"title": "Valid title", "report_type": "Other"},
            format="multipart",
        )
        self.assertEqual(missing_file.status_code, 400)
        self.assertIn("file", missing_file.data)
        self.assertEqual(MedicalReport.objects.count(), 0)

    def test_consent_accepts_only_json_boolean_true(self):
        report, _ = self.create_report()
        invalid_values = ["true", "True", 1, False, None]
        for value in invalid_values:
            with self.subTest(value=value):
                response = self.consent(report, explicitly_consented=value)
                self.assertEqual(response.status_code, 400)
                self.assertIn("explicitly_consented", response.data)

        missing = self.client.post(
            f"{REPORTS_URL}{report.id}/consent-ai/",
            {"policy_version": POLICY_VERSION},
            format="json",
        )
        self.assertEqual(missing.status_code, 400)
        self.assertIn("explicitly_consented", missing.data)
        self.assertFalse(MedicalReportAIConsent.objects.filter(report=report).exists())

    def test_consent_rejects_missing_or_unsupported_policy_version(self):
        report, _ = self.create_report()
        for data in [
            {"explicitly_consented": True},
            {"explicitly_consented": True, "policy_version": "v0.9"},
        ]:
            with self.subTest(data=data):
                response = self.client.post(
                    f"{REPORTS_URL}{report.id}/consent-ai/",
                    data,
                    format="json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn("policy_version", response.data)
        self.assertFalse(MedicalReportAIConsent.objects.filter(report=report).exists())

    def test_consent_persists_and_returns_simulated_insight_without_biomarkers(self):
        report, _ = self.create_report()

        response = self.consent(report)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["consent"],
            {
                "exists": True,
                "explicitly_consented": True,
                "active": True,
                "policy_version": POLICY_VERSION,
                "consented_at": response.data["consent"]["consented_at"],
                "revoked_at": None,
            },
        )
        insight = response.data["ai_insights"]
        self.assertEqual(
            set(insight),
            {
                "educational_summary",
                "biomarkers",
                "suggested_dietary_tags",
                "generated_at",
                "simulated",
            },
        )
        self.assertEqual(
            insight["educational_summary"],
            "Simulated educational insight; no document analysis was performed.",
        )
        self.assertEqual(insight["biomarkers"], [])
        self.assertEqual(insight["suggested_dietary_tags"], ["Whole foods", "Lower sodium"])
        self.assertIs(insight["simulated"], True)

        persisted = MedicalReportAIInsight.objects.get(report=report)
        self.assertEqual(persisted.biomarkers, [])
        self.assertIs(persisted.simulated, True)
        self.assertEqual(persisted.suggested_dietary_tags, insight["suggested_dietary_tags"])

    def test_simulated_tags_are_deterministic_and_report_type_specific(self):
        expected_tags = {
            "Lipid Panel": ["Whole foods", "Lower sodium", "Unsaturated fats"],
            "Diabetes Screening": ["Whole foods", "Fiber-rich foods", "Balanced meals"],
            "Thyroid Panel": ["Whole foods", "Nutrient-dense foods", "Balanced meals"],
            "Other": ["Whole foods", "Balanced meals"],
        }
        for report_type, tags in expected_tags.items():
            with self.subTest(report_type=report_type):
                report, _ = self.create_report(
                    title=f"{report_type} report",
                    report_type=report_type,
                )
                first = self.consent(report)
                second = self.consent(report)
                self.assertEqual(first.data["ai_insights"]["suggested_dietary_tags"], tags)
                self.assertEqual(second.data["ai_insights"]["suggested_dietary_tags"], tags)
                self.assertEqual(
                    first.data["ai_insights"]["educational_summary"],
                    second.data["ai_insights"]["educational_summary"],
                )

    def test_changing_report_type_refreshes_active_simulated_tags(self):
        report, _ = self.create_report()
        self.assertEqual(self.consent(report).status_code, 200)

        response = self.client.patch(
            f"{REPORTS_URL}{report.id}/",
            {"report_type": "Diabetes Screening"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["ai_insights"]["suggested_dietary_tags"],
            ["Whole foods", "Fiber-rich foods", "Balanced meals"],
        )

    def test_revoke_hides_insight_and_preserves_it_in_storage(self):
        report, _ = self.create_report()
        self.assertEqual(self.consent(report).status_code, 200)
        insight = MedicalReportAIInsight.objects.get(report=report)

        response = self.client.post(f"{REPORTS_URL}{report.id}/revoke-ai-consent/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["consent"]["exists"], True)
        self.assertIs(response.data["consent"]["explicitly_consented"], False)
        self.assertIs(response.data["consent"]["active"], False)
        self.assertIsNotNone(response.data["consent"]["revoked_at"])
        self.assertIsNone(response.data["ai_insights"])
        self.assertTrue(MedicalReportAIInsight.objects.filter(id=insight.id).exists())

        detail = self.client.get(f"{REPORTS_URL}{report.id}/")
        self.assertIsNone(detail.data["ai_insights"])
        revoked_at = response.data["consent"]["revoked_at"]
        repeated = self.client.post(f"{REPORTS_URL}{report.id}/revoke-ai-consent/")
        self.assertEqual(repeated.data["consent"]["revoked_at"], revoked_at)

    def test_reconsent_clears_revocation_and_updates_timestamps(self):
        report, _ = self.create_report()
        first = self.consent(report)
        first_consented_at = first.data["consent"]["consented_at"]
        first_generated_at = first.data["ai_insights"]["generated_at"]
        self.assertEqual(
            self.client.post(f"{REPORTS_URL}{report.id}/revoke-ai-consent/").status_code,
            200,
        )

        response = self.consent(report)

        self.assertEqual(response.status_code, 200)
        self.assertIs(response.data["consent"]["active"], True)
        self.assertIsNone(response.data["consent"]["revoked_at"])
        self.assertGreater(response.data["consent"]["consented_at"], first_consented_at)
        self.assertGreater(response.data["ai_insights"]["generated_at"], first_generated_at)
        self.assertEqual(MedicalReportAIInsight.objects.filter(report=report).count(), 1)

    def test_revoke_without_prior_consent_returns_consistent_inactive_state(self):
        report, _ = self.create_report()

        response = self.client.post(f"{REPORTS_URL}{report.id}/revoke-ai-consent/")

        self.assertEqual(response.status_code, 200)
        self.assertIs(response.data["consent"]["exists"], False)
        self.assertIs(response.data["consent"]["active"], False)
        self.assertIsNone(response.data["consent"]["revoked_at"])
        self.assertIsNone(response.data["ai_insights"])
        self.assertFalse(MedicalReportAIConsent.objects.filter(report=report).exists())

    def test_download_sets_private_no_store_cache_control(self):
        report, _ = self.create_report()
        response = self.client.get(f"{REPORTS_URL}{report.id}/file/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "private, no-store")

    def test_whitespace_only_title_is_rejected(self):
        response = self.client.post(
            REPORTS_URL,
            {"title": "   ", "report_type": "Other", "file": upload()},
            format="multipart",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("title", response.data)


class CustomerProfileAndHealthProfileTests(APITestCase):
    def setUp(self):
        from django.contrib.auth.models import User

        self.user = User.objects.create_user(
            username="sam",
            email="sam@example.com",
            password=TEST_PASSWORD,
            first_name="Sam",
            last_name="Lee",
        )
        self.other = User.objects.create_user(
            username="jamie",
            email="jamie@example.com",
            password=TEST_PASSWORD,
        )
        self.client.force_authenticate(self.user)

    def test_me_patch_updates_profile_and_rejects_duplicate_email(self):
        updated = self.client.patch(
            ME_URL,
            {"first_name": "Samuel", "last_name": "Kim", "email": "samuel@example.com"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["user"]["first_name"], "Samuel")
        self.assertEqual(updated.data["user"]["last_name"], "Kim")
        self.assertEqual(updated.data["user"]["email"], "samuel@example.com")

        dup = self.client.patch(ME_URL, {"email": "JAMIE@example.com"}, format="json")
        self.assertEqual(dup.status_code, 400)
        self.assertIn("email", dup.data)

    def test_health_profile_requires_auth_and_persists_consent_timestamps(self):
        self.client.force_authenticate(None)
        unauth = self.client.get("/api/health-profile/")
        self.assertEqual(unauth.status_code, 401)

        self.client.force_authenticate(self.user)
        initial = self.client.get("/api/health-profile/")
        self.assertEqual(initial.status_code, 200)
        self.assertFalse(initial.data["allow_medical_personalization"])

        enabled = self.client.patch(
            "/api/health-profile/",
            {
                "diet_preference": "Vegetarian",
                "allergies": ["Peanuts", "peanuts", "Shellfish"],
                "ingredients_to_avoid": ["Mushrooms"],
                "health_goals": ["Steady energy"],
                "clinician_instructions": "Prefer lower sodium meals.",
                "activity_level": "active",
                "daily_calorie_target": 2100,
                "allow_medical_personalization": True,
            },
            format="json",
        )
        self.assertEqual(enabled.status_code, 200)
        self.assertEqual(enabled.data["diet_preference"], "Vegetarian")
        self.assertEqual(enabled.data["allergies"], ["Peanuts", "Shellfish"])
        self.assertTrue(enabled.data["allow_medical_personalization"])
        self.assertIsNotNone(enabled.data["personalization_consented_at"])
        self.assertIsNone(enabled.data["personalization_revoked_at"])

        revoked = self.client.patch(
            "/api/health-profile/",
            {"allow_medical_personalization": False},
            format="json",
        )
        self.assertEqual(revoked.status_code, 200)
        self.assertFalse(revoked.data["allow_medical_personalization"])
        self.assertIsNotNone(revoked.data["personalization_revoked_at"])

        # Other user has completely separate health profile
        self.client.force_authenticate(self.other)
        other_profile = self.client.get("/api/health-profile/")
        self.assertEqual(other_profile.status_code, 200)
        self.assertEqual(other_profile.data["diet_preference"], "Balanced")
        self.assertEqual(other_profile.data["allergies"], [])
