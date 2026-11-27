import { Editor } from "@tiptap/core";
import { TextStyle } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { CitationMark } from "../components/workspace/citation-mark";
import { FontSize, Indent, LineHeight, PageBreak } from "./editor-extensions";

function createEditor(content?: Record<string, unknown>) {
  return new Editor({
    extensions: [
      StarterKit,
      TextStyle,
      FontSize,
      LineHeight,
      Indent,
      PageBreak,
      CitationMark,
    ],
    content: content ?? {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Draft" }] },
      ],
    },
  });
}

describe("workspace editor extensions", () => {
  const editors: Editor[] = [];

  afterEach(() => {
    for (const editor of editors) editor.destroy();
    editors.length = 0;
  });

  it("persists font size and line height in canonical JSON", () => {
    const editor = createEditor();
    editors.push(editor);

    editor.chain().focus().selectAll().setFontSize("16px").run();
    editor.chain().focus().setLineHeight("1.8").run();

    const json = editor.getJSON();
    expect(json.content?.[0]?.attrs).toMatchObject({ lineHeight: "1.8" });
    expect(json.content?.[0]?.content?.[0]?.marks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "textStyle",
          attrs: expect.objectContaining({ fontSize: "16px" }),
        }),
      ]),
    );
    expect(editor.getHTML()).toContain("font-size: 16px");
    expect(editor.getHTML()).toContain("line-height: 1.8");
  });

  it("adds a portable page-break node", () => {
    const editor = createEditor();
    editors.push(editor);

    editor.chain().focus().setPageBreak().run();

    expect(editor.getJSON().content).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: "pageBreak" })]),
    );
    expect(editor.getHTML()).toContain('data-page-break="true"');
  });

  it("clamps indentation and supports outdent", () => {
    const editor = createEditor();
    editors.push(editor);

    for (let i = 0; i < 8; i += 1) editor.chain().focus().indent().run();
    expect(editor.getJSON().content?.[0]?.attrs).toMatchObject({ indent: 6 });

    editor.chain().focus().outdent().run();
    expect(editor.getJSON().content?.[0]?.attrs).toMatchObject({ indent: 5 });
  });

  it("round-trips citation metadata without changing the document shape", () => {
    const editor = createEditor();
    editors.push(editor);

    editor
      .chain()
      .focus()
      .selectAll()
      .setCitation({ sourceId: "source-1", freeText: "Smith, 2024" })
      .run();

    const json = editor.getJSON();
    expect(json.content?.[0]?.content?.[0]?.marks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "citation",
          attrs: expect.objectContaining({
            sourceId: "source-1",
            freeText: "Smith, 2024",
          }),
        }),
      ]),
    );
    expect(editor.getHTML()).toContain('data-citation="true"');
  });
});
