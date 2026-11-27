"use client";

import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export type SaveState = "saved" | "saving" | "offline" | "error";

export function SaveStatus({
  state,
  onRetry,
}: {
  state: SaveState;
  onRetry?: () => void;
}) {
  if (state === "saved") {
    return (
      <Badge variant="secondary" role="status" className="gap-1.5 font-normal">
        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
        Saved just now
      </Badge>
    );
  }
  if (state === "saving") {
    return (
      <Badge
        variant="secondary"
        role="status"
        aria-busy="true"
        className="gap-1.5 font-normal"
      >
        <span
          className="size-1.5 animate-pulse rounded-full bg-amber-500"
          aria-hidden
        />
        Saving…
      </Badge>
    );
  }
  if (state === "offline") {
    return (
      <Badge variant="outline" role="status" className="gap-1.5 font-normal">
        <span
          className="size-1.5 rounded-full bg-muted-foreground"
          aria-hidden
        />
        Offline · queued
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" role="alert" className="gap-1 font-normal">
      Save failed
      {onRetry && (
        <button type="button" onClick={onRetry} className="underline">
          Retry
        </button>
      )}
    </Badge>
  );
}

export function ConflictBanner({
  onKeepMine,
  onLoadTheirs,
}: {
  onKeepMine: () => void;
  onLoadTheirs: () => void;
}) {
  return (
    <Alert
      variant="destructive"
      role="alert"
      className="rounded-none border-x-0"
    >
      <TriangleAlert className="size-4" />
      <AlertTitle>Version conflict</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-2">
        Another tab saved a newer copy. Your draft is safe in this browser.
        <span className="flex gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onLoadTheirs}
          >
            Load theirs
          </Button>
          <Button
            type="button"
            size="xs"
            variant="destructive"
            onClick={onKeepMine}
          >
            Keep mine
          </Button>
        </span>
      </AlertDescription>
    </Alert>
  );
}

export function InspectorRail({
  headings,
  liveWords,
  storedWords,
  saveState,
  onJump,
}: {
  headings: { level: number; text: string }[];
  liveWords: number;
  storedWords: number;
  saveState: SaveState;
  onJump: (index: number) => void;
}) {
  return (
    <aside className="flex flex-col gap-4 p-3" aria-label="Chapter details">
      <div>
        <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Save state
        </p>
        <SaveStatus state={saveState} />
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          Live {liveWords} words · Saved {storedWords} words
        </p>
      </div>
      <Separator />
      <nav aria-label="On this chapter">
        <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          On this page
        </p>
        {headings.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No headings yet. Headings you add will list here for quick jumps.
          </p>
        ) : (
          <ol className="flex flex-col">
            {headings.map((h, i) => (
              <li key={`${h.level}:${h.text}:${i}`}>
                <button
                  type="button"
                  onClick={() => onJump(i)}
                  style={{ paddingLeft: (h.level - 1) * 12 }}
                  className="w-full truncate rounded px-1 py-1 text-left text-[13px] hover:bg-accent hover:text-accent-foreground"
                >
                  {h.text}
                </button>
              </li>
            ))}
          </ol>
        )}
      </nav>
    </aside>
  );
}
