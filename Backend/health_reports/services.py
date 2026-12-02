from datetime import datetime
from typing import Literal

from django.utils import timezone
from pydantic import BaseModel, ConfigDict, Field

from .models import MedicalReportAIInsight

SIMULATED_INSIGHT_SUMMARY = "Simulated educational insight; no document analysis was performed."

REPORT_TYPE_TAGS = {
    "Blood Test": ["Whole foods", "Lower sodium"],
    "Lipid Panel": ["Whole foods", "Lower sodium", "Unsaturated fats"],
    "Diabetes Screening": ["Whole foods", "Fiber-rich foods", "Balanced meals"],
    "Thyroid Panel": ["Whole foods", "Nutrient-dense foods", "Balanced meals"],
    "Other": ["Whole foods", "Balanced meals"],
}


class ExtractedBiomarker(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    value: str
    general_food_context: str


class AIDietaryInsightResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    educational_summary: str
    biomarkers: list[ExtractedBiomarker] = Field(default_factory=list, max_length=0)
    suggested_dietary_tags: list[str]
    generated_at: datetime
    simulated: Literal[True] = True


def generate_simulated_insight(report):
    """Persist deterministic educational content without reading the report file."""
    generated_at = timezone.now()
    validated = AIDietaryInsightResponse(
        educational_summary=SIMULATED_INSIGHT_SUMMARY,
        biomarkers=[],
        suggested_dietary_tags=REPORT_TYPE_TAGS.get(
            report.report_type,
            REPORT_TYPE_TAGS["Other"],
        ),
        generated_at=generated_at,
        simulated=True,
    )

    insight, _ = MedicalReportAIInsight.objects.update_or_create(
        report=report,
        defaults={
            "educational_summary": validated.educational_summary,
            "biomarkers": [],
            "suggested_dietary_tags": validated.suggested_dietary_tags,
            "generated_at": validated.generated_at,
            "simulated": True,
        },
    )
    return insight
