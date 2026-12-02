"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileImage,
  FileText,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { ApiError, api, getApiErrorMessage, isNetworkError } from "@/lib/api";
import {
  MAX_REPORT_FILE_BYTES,
  REPORT_TYPES,
  type ReportType,
} from "@/lib/types";
import { formatFileSize } from "@/lib/format";
import { Alert, FieldError, PageHeader } from "@/components/ui";

interface UploadValues {
  title: string;
  report_type: ReportType | "";
  report_date: string;
  private_notes: string;
}

type UploadField = keyof UploadValues | "file";
type UploadErrors = Partial<Record<UploadField, string>>;

const initialValues: UploadValues = {
  title: "",
  report_type: "",
  report_date: "",
  private_notes: "",
};

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function validateFile(file: File): string | null {
  const extension = getFileExtension(file.name);
  const allowedTypes =
    extension === "pdf"
      ? ["application/pdf"]
      : extension === "jpg" || extension === "jpeg"
        ? ["image/jpeg", "image/jpg"]
        : extension === "png"
          ? ["image/png"]
          : null;

  const declaredType = (file.type || "").split(";")[0].trim().toLowerCase();
  if (!allowedTypes || (declaredType && !allowedTypes.includes(declaredType))) {
    return "Choose a PDF, JPG, or PNG file.";
  }
  if (file.size > MAX_REPORT_FILE_BYTES) {
    return "This file is larger than the 10 MB limit.";
  }
  if (file.size === 0) return "This file is empty. Choose another file.";
  return null;
}

function isValidDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function UploadForm() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [values, setValues] = useState<UploadValues>(initialValues);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<UploadErrors>({});
  const [formError, setFormError] = useState("");
  const [networkFailure, setNetworkFailure] = useState(false);
  const [pending, setPending] = useState(false);
  const [dragging, setDragging] = useState(false);

  function updateField(field: keyof UploadValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
    setNetworkFailure(false);
  }

  function chooseFile(nextFile: File) {
    const fileError = validateFile(nextFile);
    if (fileError) {
      setFile(null);
      setErrors((current) => ({ ...current, file: fileError }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setFile(nextFile);
    setErrors((current) => {
      const next = { ...current };
      delete next.file;
      return next;
    });
    setFormError("");
    setNetworkFailure(false);
  }

  function removeFile() {
    setFile(null);
    setErrors((current) => {
      const next = { ...current };
      delete next.file;
      return next;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!event.dataTransfer.types.includes("Files")) return;
    dragDepth.current += 1;
    setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const droppedFiles = event.dataTransfer.files;
    if (droppedFiles.length !== 1) {
      setFile(null);
      setErrors((current) => ({ ...current, file: "Choose one report file at a time." }));
      return;
    }
    chooseFile(droppedFiles[0]);
  }

  function validate(): UploadErrors {
    const nextErrors: UploadErrors = {};
    const title = values.title.trim();
    if (title.length < 2) nextErrors.title = "Enter a title with at least 2 characters.";
    if (title.length > 255) nextErrors.title = "Keep the title to 255 characters or fewer.";
    if (!REPORT_TYPES.includes(values.report_type as ReportType)) {
      nextErrors.report_type = "Select a report type.";
    }
    if (values.report_date && !isValidDateOnly(values.report_date)) {
      nextErrors.report_date = "Enter a valid date.";
    }
    if (values.private_notes.length > 5000) {
      nextErrors.private_notes = "Keep private notes to 5,000 characters or fewer.";
    }
    if (!file) {
      nextErrors.file = "Choose a report file to upload.";
    } else {
      const fileError = validateFile(file);
      if (fileError) nextErrors.file = fileError;
    }
    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError("");
      return;
    }
    if (!file) return;

    setPending(true);
    setErrors({});
    setFormError("");
    setNetworkFailure(false);

    try {
      const report = await api.createReport({
        title: values.title.trim(),
        report_type: values.report_type as ReportType,
        report_date: values.report_date || undefined,
        private_notes: values.private_notes.trim() || undefined,
        file,
      });
      router.push(`/reports/${report.id}`);
    } catch (caught) {
      setNetworkFailure(isNetworkError(caught));
      if (caught instanceof ApiError && caught.kind === "validation") {
        const serverErrors: UploadErrors = {};
        const generalMessages: string[] = [];
        for (const [field, messages] of Object.entries(caught.fieldErrors)) {
          if (field === "title" || field === "report_type" || field === "report_date" || field === "private_notes" || field === "file") {
            serverErrors[field] = messages.join(" ");
          } else {
            generalMessages.push(messages.join(" "));
          }
        }
        setErrors(serverErrors);
        setFormError(
          caught.fieldErrors._form?.join(" ") ||
            generalMessages.join(" ") ||
            (Object.keys(serverErrors).length === 0 ? caught.message : ""),
        );
      } else {
        setFormError(getApiErrorMessage(caught, "The report could not be uploaded. Please try again."));
      }
    } finally {
      setPending(false);
    }
  }

  function describedBy(...ids: Array<string | undefined | false>) {
    return ids.filter(Boolean).join(" ") || undefined;
  }

  return (
    <div className="page-stack">
      <Link className="back-link" href="/reports">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to medical reports
      </Link>

      <PageHeader
        eyebrow="Add a private document"
        title="Upload a medical report"
        description="Save the original file and optional context to your account. AI analysis stays off until you explicitly consent on the report page."
      />

      <Alert tone="sage" title="Saving is not AI consent">
        This form only stores your report. It does not send the document for AI
        processing or create an insight.
      </Alert>

      <form className="card upload-form" onSubmit={handleSubmit} noValidate>
        {formError ? (
          <Alert
            tone={networkFailure ? "warning" : "error"}
            title={networkFailure ? "Connection problem" : "Upload not completed"}
          >
            {formError}
          </Alert>
        ) : null}

        <div className="field-group">
          <label className="field-label" htmlFor="report-file">
            Report file <span className="required-mark">Required</span>
          </label>
          <input
            ref={fileInputRef}
            id="report-file"
            className="sr-only"
            type="file"
            tabIndex={-1}
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              const selected = event.target.files?.[0];
              if (selected) chooseFile(selected);
            }}
            disabled={pending}
            aria-invalid={Boolean(errors.file)}
            aria-describedby={describedBy("file-hint", errors.file && "file-error")}
          />
          <div
            className={`drop-zone ${dragging ? "is-dragging" : ""} ${errors.file ? "has-error" : ""}`}
            onDragEnter={handleDragEnter}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <span className="drop-zone-icon" aria-hidden="true">
              <UploadCloud size={27} strokeWidth={1.6} />
            </span>
            <p className="drop-zone-title">
              {dragging ? "Drop your report here" : "Drag and drop your report here"}
            </p>
            <p className="drop-zone-copy">or choose a file from your device</p>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={pending}
            >
              {file ? "Replace file" : "Choose file"}
            </button>
            <p className="field-hint" id="file-hint">PDF, JPG, or PNG · Maximum 10 MB</p>
          </div>
          <FieldError id="file-error">{errors.file}</FieldError>

          {file ? (
            <div className="selected-file" role="status">
              <span className="selected-file-icon" aria-hidden="true">
                {file.type.startsWith("image/") ? <FileImage size={21} /> : <FileText size={21} />}
              </span>
              <div className="selected-file-copy">
                <strong>{file.name}</strong>
                <span>{formatFileSize(file.size)} · Ready to upload</span>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove ${file.name}`}
                onClick={removeFile}
                disabled={pending}
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="form-grid two-columns">
          <div className="field-group">
            <label className="field-label" htmlFor="title">
              Report title <span className="required-mark">Required</span>
            </label>
            <input
              id="title"
              className="input"
              type="text"
              value={values.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="e.g. Annual blood test"
              minLength={2}
              maxLength={255}
              required
              disabled={pending}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "title-error" : undefined}
            />
            <FieldError id="title-error">{errors.title}</FieldError>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="report_type">
              Report type <span className="required-mark">Required</span>
            </label>
            <select
              id="report_type"
              className="input select"
              value={values.report_type}
              onChange={(event) => updateField("report_type", event.target.value)}
              required
              disabled={pending}
              aria-invalid={Boolean(errors.report_type)}
              aria-describedby={errors.report_type ? "report-type-error" : undefined}
            >
              <option value="">Select a report type</option>
              {REPORT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
            <FieldError id="report-type-error">{errors.report_type}</FieldError>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="report_date">
            Report date <span className="optional-label">Optional</span>
          </label>
          <input
            id="report_date"
            className="input"
            type="date"
            value={values.report_date}
            onChange={(event) => updateField("report_date", event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(errors.report_date)}
            aria-describedby={errors.report_date ? "report-date-error" : undefined}
          />
          <FieldError id="report-date-error">{errors.report_date}</FieldError>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="private_notes">
            Private notes <span className="optional-label">Optional</span>
          </label>
          <textarea
            id="private_notes"
            className="input textarea"
            value={values.private_notes}
            onChange={(event) => updateField("private_notes", event.target.value)}
            placeholder="Context only you can see, such as where this report came from"
            rows={4}
            maxLength={5000}
            disabled={pending}
            aria-invalid={Boolean(errors.private_notes)}
            aria-describedby={describedBy("notes-hint", errors.private_notes && "notes-error")}
          />
          <div className="field-meta">
            <p className="field-hint" id="notes-hint">
              <LockKeyhole size={13} aria-hidden="true" /> Notes are private to your account.
            </p>
            <span>{values.private_notes.length.toLocaleString()} / 5,000</span>
          </div>
          <FieldError id="notes-error">{errors.private_notes}</FieldError>
        </div>

        <div className="upload-safety-note">
          <ShieldCheck size={20} aria-hidden="true" />
          <div>
            <strong>Your report remains private</strong>
            <p>
              Uploading does not share your report with chefs, suppliers, or AI.
              You can review and revoke consent later in Privacy &amp; data.
            </p>
          </div>
        </div>

        <div className="form-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => router.push("/reports")}
            disabled={pending}
          >
            Cancel
          </button>
          <button className="button button-primary" type="submit" disabled={pending}>
            {pending ? <LoaderCircle className="spinner" size={18} aria-hidden="true" /> : <UploadCloud size={18} aria-hidden="true" />}
            {pending ? "Saving report…" : "Save report"}
          </button>
        </div>
      </form>
    </div>
  );
}
