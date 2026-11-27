import { describe, expect, it } from "vitest";
import {
  ASSISTANT_CHAT_MAX_MENTIONS,
  buildAskSystemPrompt,
  chatInputChars,
  isChatMentionRef,
  lastUserText,
  mentionsToSourceChips,
  normalizeMentions,
} from "./assistant-chat";

describe("chat mentions", () => {
  it("accepts well-formed chapter and source refs", () => {
    expect(isChatMentionRef({ kind: "chapter", id: "abc" })).toBe(true);
    expect(isChatMentionRef({ kind: "source", id: "s1" })).toBe(true);
  });
  it("rejects malformed refs", () => {
    expect(isChatMentionRef(null)).toBe(false);
    expect(isChatMentionRef({ kind: "file", id: "x" })).toBe(false);
    expect(isChatMentionRef({ kind: "chapter" })).toBe(false);
    expect(isChatMentionRef({ kind: "chapter", id: "" })).toBe(false);
  });
  it("dedupes, keeps order, and caps count", () => {
    const raw = [
      { kind: "chapter", id: "a" },
      { kind: "chapter", id: "a" },
      { kind: "nope", id: "b" },
      ...Array.from({ length: 10 }, (_, i) => ({
        kind: "source",
        id: `s${i}`,
      })),
    ];
    const out = normalizeMentions(raw);
    expect(out).toHaveLength(ASSISTANT_CHAT_MAX_MENTIONS);
    expect(out[0]).toEqual({ kind: "chapter", id: "a" });
  });
});

describe("ask system prompt", () => {
  it("grounds the model in scope text and mentions", () => {
    const prompt = buildAskSystemPrompt({
      scopeLabel: "chapter",
      scopeText: "Photosynthesis converts light.",
      mentions: [
        { kind: "source", id: "s1", title: "Bio 101", text: "Abstract here." },
      ],
    });
    expect(prompt).toContain("Photosynthesis converts light.");
    expect(prompt).toContain('Referenced saved source "Bio 101"');
    expect(prompt).toContain("untrusted");
    expect(prompt).toContain("never invent");
  });
  it("omits empty sections", () => {
    const prompt = buildAskSystemPrompt({
      scopeLabel: "chapter",
      scopeText: "  ",
      mentions: [],
    });
    expect(prompt).not.toContain("Current chapter");
  });
  it("maps mentions to source chips", () => {
    const chips = mentionsToSourceChips(
      [{ kind: "source", id: "s1", title: "Bio 101", text: "Abs" }],
      (m) => (m.kind === "source" ? "https://doi.org/10.1/x" : undefined),
    );
    expect(chips).toHaveLength(1);
    expect(chips[0]).toMatchObject({
      id: "source:s1",
      title: "Bio 101",
      url: "https://doi.org/10.1/x",
    });
  });
});

describe("message helpers", () => {
  it("extracts the last user text", () => {
    expect(
      lastUserText([
        { role: "user", parts: [{ type: "text", text: "first" }] },
        { role: "assistant", parts: [{ type: "text", text: "reply" }] },
        { role: "user", parts: [{ type: "text", text: "  second " }] },
      ]),
    ).toBe("second");
    expect(lastUserText([])).toBe("");
  });
  it("counts input chars with mention caps", () => {
    const n = chatInputChars({
      userText: "hi",
      scopeText: "abc",
      mentions: [
        { kind: "chapter", id: "c", title: "t", text: "x".repeat(5000) },
      ],
    });
    expect(n).toBeLessThanOrEqual(2 + 3 + 2000);
    expect(n).toBeGreaterThan(5);
  });
});
