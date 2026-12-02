import type { Metadata } from "next";
import { UploadForm } from "@/components/upload-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Upload a report",
  description: "Save a private PDF, JPG, or PNG medical report without enabling AI.",
};

export default function UploadReportPage() {
  return <UploadForm />;
}
