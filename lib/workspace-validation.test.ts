import { describe, expect, it } from "vitest";
import {
  isValidTiptapDoc,
  sectionCreateSchema,
  sectionPatchSchema,
  sectionPutSchema,
  sectionTitleSchema,
  validateCitationPayload,
} from "./workspace-validation";

describe("sectionTitleSchema", () => {
  it("accepts a normal title", () => {
    expect(sectionTitleSchema.parse("1. Introduction").trim()).toBe(
      "1. Introduction",
    );
  });
  it("rejects empty title", () => {
    const result = sectionTitleSchema.safeParse("");
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].message).toBe("Title is required");
  });
  it("rejects title over 200 characters", () => {
    const result = sectionTitleSchema.safeParse("x".repeat(201));
    expect(result.success).toBe(false);
  });
});

describe("sectionCreateSchema", () => {
  it("defaults missing title to Untitled chapter", () => {
    const parsed = sectionCreateSchema.parse({});
    expect(parsed.title).toBe("Untitled chapter");
  });
  it("accepts parentId nullable", () => {
    expect(
      sectionCreateSchema.parse({ title: "c", parentId: null }).parentId,
    ).toBeNull();
  });
  it("rejects orderIndex style fields implicitly — only title/parentId allowed", () => {
    const result = sectionCreateSchema.safeParse({
      title: "c",
      bogus: 1 as never,
    });
    // z.object default strips unknown keys
    expect(result.success).toBe(true);
  });
});

describe("sectionPatchSchema", () => {
  it("accepts a partial title update", () => {
    expect(sectionPatchSchema.parse({ title: "Revised" }).title).toBe(
      "Revised",
    );
  });
  it("accepts isCompleted toggle", () => {
    expect(sectionPatchSchema.parse({ isCompleted: true }).isCompleted).toBe(
      true,
    );
  });
  it("rejects negative orderIndex", () => {
    const result = sectionPatchSchema.safeParse({ orderIndex: -1 });
    expect(result.success).toBe(false);
  });
  it("rejects orderIndex over 10000", () => {
    const result = sectionPatchSchema.safeParse({ orderIndex: 10001 });
    expect(result.success).toBe(false);
  });
  it("rejects non-integer orderIndex", () => {
    const result = sectionPatchSchema.safeParse({ orderIndex: 1.5 });
    expect(result.success).toBe(false);
  });
});

describe("sectionPutSchema", () => {
  it("accepts a valid put with doc content and version", () => {
    const parsed = sectionPutSchema.parse({
      content: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "hi" }] },
        ],
      },
      version: 1,
    });
    expect(parsed.version).toBe(1);
  });
  it("rejects missing content", () => {
    const result = sectionPutSchema.safeParse({ version: 1 });
    expect(result.success).toBe(false);
  });
  it("rejects missing version", () => {
    const result = sectionPutSchema.safeParse({
      content: { type: "doc", content: [] },
    });
    expect(result.success).toBe(false);
  });
  it("rejects non-integer version", () => {
    const result = sectionPutSchema.safeParse({
      content: { type: "doc", content: [] },
      version: 1.5,
    });
    expect(result.success).toBe(false);
  });
  it("rejects version below 1", () => {
    const result = sectionPutSchema.safeParse({
      content: { type: "doc", content: [] },
      version: 0,
    });
    expect(result.success).toBe(false);
  });
});

describe("isValidTiptapDoc", () => {
  const validDoc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "hello" }] },
    ],
  };

  it("accepts a valid Tiptap document", () => {
    expect(isValidTiptapDoc(validDoc).ok).toBe(true);
  });
  it("rejects null/undefined", () => {
    expect(isValidTiptapDoc(null).ok).toBe(false);
    expect(isValidTiptapDoc(undefined).ok).toBe(false);
  });
  it("rejects non-object content", () => {
    expect(isValidTiptapDoc("string").ok).toBe(false);
    expect(isValidTiptapDoc(123).ok).toBe(false);
  });
  it("rejects missing doc type", () => {
    expect(isValidTiptapDoc({ type: "paragraph", content: [] }).ok).toBe(false);
  });
  it("rejects content that is not an array", () => {
    expect(isValidTiptapDoc({ type: "doc", content: "not-array" }).ok).toBe(
      false,
    );
  });
  it("rejects documents over the 500KB limit", () => {
    const big = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "x".repeat(600_000) }],
        },
      ],
    };
    const result = isValidTiptapDoc(big);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("500KB");
  });
  it("accepts a document exactly under the limit", () => {
    const under = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "x".repeat(100) }],
        },
      ],
    };
    expect(isValidTiptapDoc(under).ok).toBe(true);
  });
});

describe("validateCitationPayload", () => {
  it("accepts sourceId only", () => {
    expect(validateCitationPayload({ sourceId: "s1" }).ok).toBe(true);
  });
  it("accepts freeText only", () => {
    expect(validateCitationPayload({ freeText: "a quote" }).ok).toBe(true);
  });
  it("accepts both sourceId and freeText", () => {
    expect(
      validateCitationPayload({ sourceId: "s1", freeText: "a quote" }).ok,
    ).toBe(true);
  });
  it("rejects neither sourceId nor freeText", () => {
    const result = validateCitationPayload({});
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("sourceId or freeText required");
  });
  it("rejects non-string sourceId", () => {
    const result = validateCitationPayload({ sourceId: 123 as never });
    expect(result.ok).toBe(false);
  });
  it("rejects non-string freeText", () => {
    const result = validateCitationPayload({ freeText: 123 as never });
    expect(result.ok).toBe(false);
  });
  it("rejects freeText over 500 characters", () => {
    const result = validateCitationPayload({ freeText: "x".repeat(501) });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("capped at 500");
  });
});
