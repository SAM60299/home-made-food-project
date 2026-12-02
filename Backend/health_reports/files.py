import logging
import os
import uuid
from pathlib import PurePosixPath

from django.core.exceptions import ValidationError
from django.core.files.storage import FileSystemStorage

logger = logging.getLogger(__name__)

MAX_REPORT_FILE_SIZE = 10 * 1024 * 1024
AI_CONSENT_POLICY_VERSION = "v1.0-2026"


def medical_report_upload_to(instance, filename):
    """Generate an unguessable storage path; never use the client filename."""
    suffix = PurePosixPath(filename.replace("\\", "/")).suffix.lower().lstrip(".")
    if suffix == "jpeg":
        suffix = "jpg"
    if suffix not in {"pdf", "jpg", "png"}:
        suffix = ""

    stored_filename = uuid.uuid4().hex
    if suffix:
        stored_filename = f"{stored_filename}.{suffix}"
    return f"medical_reports/{instance.customer_id}/{instance.id}/{stored_filename}"


class PrivateFileSystemStorage(FileSystemStorage):
    """Local private storage that deliberately cannot generate public URLs."""

    def url(self, name):
        return None


def delete_stored_file(storage, name):
    """Delete a file without allowing cleanup failures to corrupt API state."""
    if not name:
        return
    try:
        storage.delete(name)
    except OSError:
        logger.exception("Unable to delete stored medical report file %s", name)


def safe_original_filename(uploaded_filename):
    name = os.path.basename((uploaded_filename or "").replace("\\", "/"))
    name = "".join(
        character
        for character in name
        if ord(character) >= 32 and character != "\x7f"
    )
    return name.strip()


def validate_report_file(uploaded_file):
    """Validate extension, declared type, size, and basic file signatures."""
    if uploaded_file.size > MAX_REPORT_FILE_SIZE:
        raise ValidationError("File size must not exceed 10 MB.")

    original_filename = safe_original_filename(uploaded_file.name)
    if not original_filename:
        raise ValidationError("The uploaded file must have a filename.")
    if len(original_filename) > 255:
        raise ValidationError("The filename must not exceed 255 characters.")

    suffix = PurePosixPath(original_filename).suffix.lower().lstrip(".")
    extension = {"jpg": "jpg", "jpeg": "jpg"}.get(suffix, suffix)
    if extension not in {"pdf", "jpg", "png"}:
        raise ValidationError("Only PDF, JPEG, and PNG files are allowed.")

    original_position = uploaded_file.tell()
    try:
        header = uploaded_file.read(16)
    finally:
        uploaded_file.seek(original_position)

    detected_content_type = None
    if header.startswith(b"%PDF-"):
        detected_content_type = "application/pdf"
    elif header.startswith(b"\xff\xd8\xff"):
        detected_content_type = "image/jpeg"
    elif header.startswith(b"\x89PNG\r\n\x1a\n"):
        detected_content_type = "image/png"

    expected_content_type = {
        "pdf": "application/pdf",
        "jpg": "image/jpeg",
        "png": "image/png",
    }[extension]
    if detected_content_type != expected_content_type:
        raise ValidationError("The file contents do not match a valid PDF, JPEG, or PNG file.")

    declared_content_type = (uploaded_file.content_type or "").split(";", 1)[0].strip().lower()
    allowed_declared_types = {
        "pdf": {"application/pdf"},
        "jpg": {"image/jpeg", "image/jpg"},
        "png": {"image/png"},
    }[extension]
    if declared_content_type and declared_content_type not in allowed_declared_types:
        raise ValidationError("The declared content type does not match the uploaded file.")

    # Persist canonical metadata rather than trusting the multipart headers.
    uploaded_file.validated_content_type = detected_content_type
