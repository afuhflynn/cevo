import { Extension, mergeAttributes, Node } from "@tiptap/core";
import Image from "@tiptap/extension-image";

/**
 * Image with an optional caption and a project `fileId` back-reference.
 * Renders as <figure><img><figcaption> when captioned so export keeps
 * working; the signed preview `src` is refreshed from the file record
 * (see `refreshImageSources`) because signed URLs expire.
 */
export const CaptionedImage = Image.extend({
  addAttributes() {
    return {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...(this.parent?.() as any),
      fileId: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-file-id") ??
          element.closest("figure")?.getAttribute("data-file-id"),
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes["fileId"]
            ? { "data-file-id": attributes["fileId"] as string }
            : {},
      },
      caption: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          element.closest("figure")?.querySelector("figcaption")?.textContent ??
          element.getAttribute("data-caption"),
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes["caption"]
            ? { "data-caption": attributes["caption"] as string }
            : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "figure img" }, { tag: "img" }];
  },
  renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, unknown> }) {
    const { caption, ...imgAttrs } = HTMLAttributes;
    const img = [
      "img",
      mergeAttributes(imgAttrs, { class: "ws-image" }),
    ] as never;
    if (!caption) return img;
    return [
      "figure",
      mergeAttributes({ class: "ws-figure" }),
      img,
      ["figcaption", { class: "ws-figcaption" }, caption as string],
    ] as never;
  },
});

/**
 * Font size carried on the `textStyle` mark (mirrors the FontFamily
 * extension pattern). Renders as an inline `font-size` style so the
 * canonical JSON stays portable and export keeps working.
 */
export const FontSize = Extension.create({
  name: "fontSize",
  addOptions() {
    return { types: ["textStyle"] };
  },
  addGlobalAttributes() {
    return [
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        types: (this.options as any).types as string[],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.fontSize.replace(/['"]+/g, "") || null,
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!attributes["fontSize"]) return {};
              return { style: `font-size: ${attributes["fontSize"]}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain }: any) => {
          return chain().setMark("textStyle", { fontSize }).run();
        },
      unsetFontSize:
        () =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain }: any) =>
          chain()
            .setMark("textStyle", { fontSize: null })
            .removeEmptyTextStyle()
            .run(),
    } as never;
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    fontSize: {
      setFontSize: (fontSize: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    lineHeight: {
      setLineHeight: (lineHeight: string) => ReturnType;
      unsetLineHeight: () => ReturnType;
    };
  }
}

/**
 * Line height stored on block nodes (paragraph + headings). Kept as a
 * plain attribute so older documents without it keep rendering.
 */
export const LineHeight = Extension.create({
  name: "lineHeight",
  addOptions() {
    return { types: ["paragraph", "heading"] };
  },
  addGlobalAttributes() {
    return [
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        types: (this.options as any).types as string[],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.lineHeight || null,
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!attributes["lineHeight"]) return {};
              return { style: `line-height: ${attributes["lineHeight"]}` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setLineHeight:
        (lineHeight: string) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain }: any) => {
          return chain()
            .updateAttributes("paragraph", { lineHeight })
            .updateAttributes("heading", { lineHeight })
            .run();
        },
      unsetLineHeight:
        () =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain }: any) => {
          return chain()
            .resetAttributes("paragraph", "lineHeight")
            .resetAttributes("heading", "lineHeight")
            .run();
        },
    } as never;
  },
});

/**
 * Hard page-break marker. Renders as a labelled rule in the editor and
 * survives export as `<div data-page-break>` so the export pipeline can
 * turn it into a real page break.
 */
export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },
  renderHTML() {
    return [
      "div",
      mergeAttributes({ "data-page-break": "true", class: "ws-page-break" }),
    ];
  },
  addCommands() {
    return {
      setPageBreak:
        () =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain }: any) => {
          return chain().insertContent({ type: this.name }).run();
        },
    } as never;
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    pageBreak: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setPageBreak: () => any;
    };
  }
}

/**
 * Indent / outdent for list items and paragraphs, stored as a
 * `data-indent` level (0–6). CSS in `globals.css` turns levels into
 * left margin so JSON stays clean.
 */
export const Indent = Extension.create({
  name: "indent",
  addOptions() {
    return { types: ["paragraph", "heading", "listItem"], max: 6, min: 0 };
  },
  addGlobalAttributes() {
    return [
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        types: (this.options as any).types as string[],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element: HTMLElement) => {
              const raw = element.getAttribute("data-indent");
              const n = raw ? Number.parseInt(raw, 10) : 0;
              return Number.isFinite(n) ? Math.max(0, Math.min(6, n)) : 0;
            },
            renderHTML: (attributes: Record<string, unknown>) => {
              const level = Number(attributes["indent"] ?? 0);
              if (!level) return {};
              return { "data-indent": String(level) };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      indent:
        () =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain, editor }: any) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const opts = this.options as any as { types: string[]; max: number };
          for (const type of opts.types) {
            const current = Number(editor.getAttributes(type)["indent"] ?? 0);
            if (current < opts.max) {
              return chain()
                .updateAttributes(type, { indent: current + 1 })
                .run();
            }
          }
          return false;
        },
      outdent:
        () =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ chain, editor }: any) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const opts = this.options as any as { types: string[] };
          for (const type of opts.types) {
            const current = Number(editor.getAttributes(type)["indent"] ?? 0);
            if (current > 0) {
              return chain()
                .updateAttributes(type, { indent: current - 1 })
                .run();
            }
          }
          return false;
        },
    } as never;
  },
  addKeyboardShortcuts() {
    return {
      Tab: () =>
        (this.editor.commands as never as { indent: () => boolean }).indent(),
      "Shift-Tab": () =>
        (this.editor.commands as never as { outdent: () => boolean }).outdent(),
    };
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    indent: {
      indent: () => ReturnType;
      outdent: () => ReturnType;
    };
  }
}
