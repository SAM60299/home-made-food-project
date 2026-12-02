"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { MedicalReport } from "@/lib/types";

interface ReportsState {
  reports: MedicalReport[];
  loading: boolean;
  error: unknown;
  reload: () => Promise<void>;
  updateReport: (report: MedicalReport) => void;
}

export function useReports(): ReportsState {
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);

    try {
      const result = await api.listReports();
      if (currentRequest === requestId.current) setReports(result);
    } catch (caught) {
      if (currentRequest === requestId.current) setError(caught);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void reload();
    });
    return () => {
      cancelled = true;
      requestId.current += 1;
    };
  }, [reload]);

  const updateReport = useCallback((updated: MedicalReport) => {
    setReports((current) =>
      current.map((report) => (report.id === updated.id ? updated : report)),
    );
  }, []);

  return { reports, loading, error, reload, updateReport };
}

interface ReportState {
  report: MedicalReport | null;
  loading: boolean;
  error: unknown;
  reload: () => Promise<void>;
  setReport: (report: MedicalReport) => void;
}

export function useReport(reportId: string): ReportState {
  const [report, setReport] = useState<MedicalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);

    try {
      const result = await api.getReport(reportId);
      if (currentRequest === requestId.current) setReport(result);
    } catch (caught) {
      if (currentRequest === requestId.current) setError(caught);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void reload();
    });
    return () => {
      cancelled = true;
      requestId.current += 1;
    };
  }, [reload]);

  return { report, loading, error, reload, setReport };
}
