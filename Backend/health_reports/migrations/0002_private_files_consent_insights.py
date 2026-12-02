import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models

from health_reports.files import AI_CONSENT_POLICY_VERSION, medical_report_upload_to


def require_owned_uploaded_reports(apps, schema_editor):
    MedicalReport = apps.get_model("health_reports", "MedicalReport")
    invalid_reports = MedicalReport.objects.using(schema_editor.connection.alias).filter(
        models.Q(customer__isnull=True) | models.Q(file__isnull=True)
    )
    if invalid_reports.exists():
        raise RuntimeError(
            "Existing reports without an owner or uploaded file must be migrated "
            "manually before applying private-file storage."
        )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("health_reports", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="medicalreport",
            name="file",
            field=models.FileField(blank=True, null=True, upload_to=medical_report_upload_to),
        ),
        migrations.AddField(
            model_name="medicalreport",
            name="original_filename",
            field=models.CharField(blank=True, default="", max_length=255),
        ),
        migrations.AddField(
            model_name="medicalreport",
            name="file_size",
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="medicalreport",
            name="content_type",
            field=models.CharField(blank=True, default="", max_length=100),
        ),
        migrations.RunPython(
            require_owned_uploaded_reports,
            noop_reverse,
        ),
        migrations.AlterField(
            model_name="medicalreport",
            name="customer",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="medical_reports",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name="medicalreport",
            name="file",
            field=models.FileField(upload_to=medical_report_upload_to),
        ),
        migrations.AlterField(
            model_name="medicalreport",
            name="original_filename",
            field=models.CharField(max_length=255),
        ),
        migrations.AlterField(
            model_name="medicalreport",
            name="file_size",
            field=models.PositiveIntegerField(),
        ),
        migrations.AlterField(
            model_name="medicalreport",
            name="content_type",
            field=models.CharField(max_length=100),
        ),
        migrations.AlterModelOptions(
            name="medicalreport",
            options={"ordering": ["-created_at"]},
        ),
        migrations.RemoveField(
            model_name="medicalreport",
            name="supabase_file_path",
        ),
        migrations.AlterField(
            model_name="medicalreport",
            name="report_type",
            field=models.CharField(
                choices=[
                    ("Blood Test", "Blood Test"),
                    ("Lipid Panel", "Lipid Panel"),
                    ("Diabetes Screening", "Diabetes Screening"),
                    ("Thyroid Panel", "Thyroid Panel"),
                    ("Other", "Other"),
                ],
                max_length=32,
            ),
        ),
        migrations.AlterField(
            model_name="medicalreportaiconsent",
            name="policy_version",
            field=models.CharField(
                choices=[(AI_CONSENT_POLICY_VERSION, AI_CONSENT_POLICY_VERSION)],
                default=AI_CONSENT_POLICY_VERSION,
                max_length=50,
            ),
        ),
        migrations.AlterField(
            model_name="medicalreportaiconsent",
            name="consented_at",
            field=models.DateTimeField(default=django.utils.timezone.now),
        ),
        migrations.CreateModel(
            name="MedicalReportAIInsight",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("educational_summary", models.TextField()),
                ("biomarkers", models.JSONField(blank=True, default=list)),
                ("suggested_dietary_tags", models.JSONField(blank=True, default=list)),
                ("generated_at", models.DateTimeField(default=django.utils.timezone.now)),
                ("simulated", models.BooleanField(default=True)),
                (
                    "report",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="ai_insight",
                        to="health_reports.medicalreport",
                    ),
                ),
            ],
        ),
        migrations.AddIndex(
            model_name="medicalreport",
            index=models.Index(
                fields=["customer", "-created_at"],
                name="report_owner_created_idx",
            ),
        ),
        migrations.AddConstraint(
            model_name="medicalreportaiconsent",
            constraint=models.CheckConstraint(
                condition=(
                    models.Q(explicitly_consented=False)
                    | (
                        models.Q(explicitly_consented=True)
                        & models.Q(revoked_at__isnull=True)
                        & models.Q(policy_version=AI_CONSENT_POLICY_VERSION)
                    )
                ),
                name="active_ai_consent_is_current_and_unrevoked",
            ),
        ),
    ]
