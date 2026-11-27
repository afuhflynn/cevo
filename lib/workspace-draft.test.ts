import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearDraft,
  enqueueOp,
  readDraft,
  readQueue,
  removeOpsFor,
  writeDraft,
} from "./workspace-draft";

describe("workspace draft persistence", () => {
  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it("round-trips a local draft and clears it after persistence", () => {
    writeDraft("section-1", {
      content: { type: "doc", content: [{ type: "paragraph" }] },
      version: 4,
      updatedAt: new Date().toISOString(),
    });

    expect(readDraft("section-1")).toMatchObject({ version: 4 });
    clearDraft("section-1");
    expect(readDraft("section-1")).toBeNull();
  });

  it("discards expired local drafts", () => {
    vi.useFakeTimers();
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    vi.setSystemTime(createdAt);
    writeDraft("section-1", {
      content: { text: "old" },
      version: 1,
      updatedAt: createdAt.toISOString(),
    });

    vi.setSystemTime(new Date("2026-02-01T00:00:01.000Z"));
    expect(readDraft("section-1")).toBeNull();
  });

  it("keeps only the latest queued operation for each section", () => {
    enqueueOp({
      sectionId: "section-1",
      content: "first",
      version: 1,
      queuedAt: 1,
    });
    const queue = enqueueOp({
      sectionId: "section-1",
      content: "latest",
      version: 2,
      queuedAt: 2,
    });

    expect(queue).toEqual([
      expect.objectContaining({
        sectionId: "section-1",
        content: "latest",
        version: 2,
      }),
    ]);
    expect(readQueue()).toHaveLength(1);
  });

  it("caps the queue and removes all operations for a saved section", () => {
    for (let i = 0; i < 55; i += 1) {
      enqueueOp({
        sectionId: `section-${i}`,
        content: i,
        version: 1,
        queuedAt: i,
      });
    }

    expect(readQueue()).toHaveLength(50);
    expect(readQueue()[0]?.sectionId).toBe("section-5");

    removeOpsFor("section-20");
    expect(readQueue().some((op) => op.sectionId === "section-20")).toBe(false);
  });
});
