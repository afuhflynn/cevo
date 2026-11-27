"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Job = {
  id: string;
  format: string;
  status: string;
  fileSize: number | null;
  errorMessage: string | null;
  expiresAt: string | null;
  createdAt: string;
  downloadable: boolean;
  expired: boolean;
};

function newClientKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return `export-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

export function ExportTab({
  projectId,
  readOnly,
}: {
  projectId: string;
  readOnly?: boolean;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<"PDF" | "DOCX" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [format, setFormat] = useState<"PDF" | "DOCX">("PDF");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/projects/${projectId}/exports?page=1&pageSize=20`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error("load failed");
      const data = await res.json();
      setJobs((data.jobs ?? []) as Job[]);
      setError(null);
    } catch {
      setError("Could not load exports.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
    timer.current = setInterval(() => {
      setJobs((prev) => {
        const active = prev.some(
          (j) => j.status === "QUEUED" || j.status === "PROCESSING",
        );
        if (active) load();
        return prev;
      });
    }, 3000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  async function start(pick: "PDF" | "DOCX") {
    if (readOnly) return;
    setStarting(pick);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/exports`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: pick, clientKey: newClientKey() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 422 && data.error === "DOCUMENT_OVERSIZE") {
        setError(
          "This document is over the word limit. Trim chapters then try again.",
        );
        return;
      }
      if (res.status === 422 && data.error === "TOO_MANY_ACTIVE_EXPORTS") {
        setError("Three exports are already running. Wait for one to finish.");
        return;
      }
      if (!res.ok && res.status !== 409 && res.status !== 200) {
        throw new Error((data.error as string) || "Start failed.");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Start failed.");
    } finally {
      setStarting(null);
    }
  }

  async function retry(job: Job) {
    if (readOnly) return;
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/exports`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          format: job.format,
          clientKey:
            (job as unknown as { clientKey?: string }).clientKey ??
            newClientKey(),
        }),
      });
      if (!res.ok && res.status !== 409) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data.error as string) || "Retry failed.");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Retry failed.");
    }
  }

  async function download(job: Job) {
    try {
      const res = await fetch(
        `/api/projects/${projectId}/exports/${job.id}/download`,
        { cache: "no-store" },
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 410) {
        setError("This file expired after 7 days. Start a fresh export.");
        await load();
        return;
      }
      if (!res.ok)
        throw new Error((data.error as string) || "Download failed.");
      window.open(data.downloadUrl as string, "_blank", "noopener");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed.");
    }
  }

  return (
    <section aria-label="Export" className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold">Export document</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Choose a format. Large documents are prepared in the background so you
          can keep working while the export runs.
        </p>
      </div>

      {!readOnly && (
        <Card>
          <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
            <div>
              <p className="text-sm font-medium">Export format</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use PDF for submission or Word for further editing.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["PDF", "DOCX"] as const).map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant={format === option ? "default" : "outline"}
                  className="justify-start"
                  onClick={() => setFormat(option)}
                >
                  <span className="flex size-7 items-center justify-center rounded-md bg-background/70 text-xs font-bold">
                    {option === "PDF" ? "PDF" : "W"}
                  </span>
                  {option === "PDF" ? "PDF document" : "Word document"}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              className="w-full sm:w-auto sm:self-end"
              disabled={starting !== null}
              onClick={() => start(format)}
            >
              {starting
                ? "Starting export…"
                : `Export ${format === "PDF" ? "PDF" : "Word"}`}
            </Button>
          </CardContent>
        </Card>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Recent exports</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Available downloads expire after 7 days.
            </p>
          </div>
          {jobs.length > 0 && <Badge variant="secondary">{jobs.length}</Badge>}
        </div>
        {loading ? (
          <output
            className="h-20 animate-pulse rounded-lg bg-muted"
            aria-label="Loading exports"
          />
        ) : jobs.length === 0 ? (
          <div className="rounded-lg border border-dashed px-4 py-8 text-center">
            <p className="text-sm font-medium">No exports yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your generated files will appear here.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {jobs.map((j) => (
              <li
                key={j.id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">
                      {j.format === "DOCX" ? "Word document" : "PDF document"}
                    </p>
                    <Badge
                      variant={
                        j.status === "FAILED" ? "destructive" : "secondary"
                      }
                    >
                      {j.status.toLowerCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {j.fileSize
                      ? `${Math.round(j.fileSize / 1024)} KB`
                      : "Processing in the background"}
                    {j.expired ? " · expired" : ""}
                  </p>
                  {j.status === "FAILED" && j.errorMessage && (
                    <p className="mt-1 text-xs text-destructive">
                      {j.errorMessage.slice(0, 120)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  {j.status === "FAILED" && !readOnly && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => retry(j)}
                    >
                      Retry
                    </Button>
                  )}
                  {j.downloadable && (
                    <Button type="button" size="sm" onClick={() => download(j)}>
                      Download
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
