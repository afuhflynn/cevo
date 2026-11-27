"use client";

import CharacterCount from "@tiptap/extension-character-count";
import Color from "@tiptap/extension-color";
import Focus from "@tiptap/extension-focus";
import FontFamily from "@tiptap/extension-font-family";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableRow } from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Typography from "@tiptap/extension-typography";
import type { Editor } from "@tiptap/react";
import { EditorContent, useEditor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { Link2, Sparkles } from "lucide-react";
import type { MutableRefObject } from "react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CaptionedImage,
  FontSize,
  Indent,
  LineHeight,
  PageBreak,
} from "@/lib/editor-extensions";
import { CitationMark } from "./citation-mark";
import { EditorMenubar } from "./editor-menubar";
import { EditorToolbar } from "./editor-toolbar";
import type { RightTab } from "./workspace-client";

type Props = {
  content: unknown;
  editable: boolean;
  projectId: string;
  editorRef?: MutableRefObject<Editor | null>;
  onChange: (json: unknown) => void;
  onWordCount?: (words: number) => void;
  uploadNotice: (message: string | null) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  sectionLabel?: string;
  onOpenRail: (tab: RightTab) => void;
  onToggleOutline: () => void;
  onToggleRail: () => void;
  onFocusMode: () => void;
  showChrome?: boolean;
  onActivate?: () => void;
};

function emptyDoc(): Record<string, unknown> {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

export function EditorCanvas({
  content,
  editable,
  projectId,
  editorRef,
  onChange,
  onWordCount,
  uploadNotice,
  zoom,
  onZoomChange,
  sectionLabel,
  onOpenRail,
  onToggleOutline,
  onToggleRail,
  onFocusMode,
  showChrome = true,
  onActivate,
}: Props) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onWordCountRef = useRef(onWordCount);
  onWordCountRef.current = onWordCount;
  const onActivateRef = useRef(onActivate);
  onActivateRef.current = onActivate;

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [citeOpen, setCiteOpen] = useState(false);
  const [citeValue, setCiteValue] = useState("");
  const [imageOpen, setImageOpen] = useState(false);
  const [imageCaption, setImageCaption] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [localWords, setLocalWords] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          link: { openOnClick: false, autolink: true },
        }),
        TextStyle,
        FontFamily,
        FontSize,
        Color,
        Highlight.configure({ multicolor: true }),
        TextAlign.configure({ types: ["heading", "paragraph"] }),
        LineHeight,
        Indent,
        TaskList,
        TaskItem.configure({ nested: true }),
        Table.configure({ resizable: true }),
        TableRow,
        TableHeader,
        TableCell,
        CaptionedImage.configure({ allowBase64: false }),
        Placeholder.configure({ placeholder: "Start writing this chapter…" }),
        Typography,
        Focus.configure({ className: "has-focus", mode: "shallowest" }),
        CharacterCount,
        PageBreak,
        CitationMark,
      ],
      content: (content as Record<string, unknown> | null) ?? undefined,
      editable,
      immediatelyRender: false,
      onUpdate: ({ editor: e }) => {
        onChangeRef.current(e.getJSON());
        const words = e.storage.characterCount.words();
        onWordCountRef.current?.(words);
        setLocalWords(words);
      },
      onFocus: () => onActivateRef.current?.(),
    },
    [],
  );

  useEffect(() => {
    if (editorRef) editorRef.current = editor;
    return () => {
      if (editorRef) editorRef.current = null;
    };
  }, [editor, editorRef]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  // Sync external content (section switch / conflict resolution) without
  // clobbering the user's cursor on every keystroke.
  const incomingRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editor) return;
    const incoming = (content ?? emptyDoc()) as Record<string, unknown>;
    const key = JSON.stringify(incoming);
    if (key !== incomingRef.current) {
      const current = JSON.stringify(editor.getJSON());
      if (current !== key) {
        editor.commands.setContent(incoming as never, { emitUpdate: false });
        void refreshImageSources(editor, projectId);
      }
      incomingRef.current = key;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, content, projectId]);

  useEffect(() => {
    if (editor) {
      const words = editor.storage.characterCount.words();
      onWordCountRef.current?.(words);
      setLocalWords(words);
    }
  }, [editor]);

  async function handleImageFile(file: File | undefined) {
    if (!file || !editor) return;
    if (!file.type.startsWith("image/")) {
      uploadNotice(
        `"${file.name}" is not an image. Choose a PNG, JPG or WebP file.`,
      );
      return;
    }
    setImageBusy(true);
    uploadNotice(null);
    try {
      const clientToken = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      const reqRes = await fetch(
        `/api/projects/${projectId}/files/request-upload`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type,
            fileSize: file.size,
            category: "FIGURE",
            clientToken,
          }),
        },
      );
      const reqData = await reqRes.json().catch(() => ({}));
      if (!reqRes.ok || !reqData.uploadUrl) {
        uploadNotice(
          reqRes.status === 409
            ? "Project storage is full (200MB). Delete a file to make room."
            : "Image upload failed. Try again.",
        );
        return;
      }
      const putRes = await fetch(reqData.uploadUrl as string, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        uploadNotice(`Upload of "${file.name}" stalled. Try again.`);
        return;
      }
      await fetch(`/api/projects/${projectId}/files/complete`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileId: reqData.fileId, clientToken }),
      });
      const prevRes = await fetch(
        `/api/projects/${projectId}/files/${reqData.fileId}/preview`,
        { cache: "no-store" },
      );
      const prevData = await prevRes.json().catch(() => ({}));
      const url = prevData.previewUrl as string | undefined;
      if (!url) {
        uploadNotice(
          "Image uploaded, but the preview is not ready yet. Find it in Files.",
        );
        return;
      }
      const caption = imageCaption.trim().slice(0, 300);
      editor
        .chain()
        .focus()
        .insertContent({
          type: "image",
          attrs: {
            src: url,
            alt: file.name,
            fileId: reqData.fileId as string,
            caption: caption || null,
          },
        })
        .run();
      setImageOpen(false);
      setImageCaption("");
    } catch {
      uploadNotice("Image upload failed. Check your connection and try again.");
    } finally {
      setImageBusy(false);
    }
  }

  if (!editor) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Loading editor…
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {showChrome && (
        <EditorMenubar
          editor={editor}
          disabled={!editable}
          onOpenRail={onOpenRail}
          onToggleOutline={onToggleOutline}
          onToggleRail={onToggleRail}
          onFocusMode={onFocusMode}
          onInsertImage={() => {
            setImageCaption("");
            setImageOpen(true);
          }}
          onInsertLink={() => {
            setLinkValue(editor.getAttributes("link").href ?? "");
            setLinkOpen(true);
          }}
          onInsertCitation={() => {
            setCiteValue("");
            setCiteOpen(true);
          }}
          onInsertPageBreak={() => editor.commands.setPageBreak()}
        />
      )}
      {showChrome && (
        <EditorToolbar
          editor={editor}
          disabled={!editable}
          zoom={zoom}
          onZoomChange={onZoomChange}
          onOpenReview={() => onOpenRail("review")}
          onInsertCitation={() => {
            setCiteValue("");
            setCiteOpen(true);
          }}
          onInsertLink={() => {
            setLinkValue(editor.getAttributes("link").href ?? "");
            setLinkOpen(true);
          }}
          onInsertImage={() => {
            setImageCaption("");
            setImageOpen(true);
          }}
        />
      )}
      {showChrome && (
        <BubbleMenu editor={editor}>
          <div
            className="flex items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
            role="toolbar"
            aria-label="Selection formatting"
          >
            <button
              type="button"
              className="flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-primary hover:bg-accent"
              title="Open the writing assistant"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                window.dispatchEvent(new CustomEvent("cevo:open-assistant"))
              }
            >
              <Sparkles className="size-3.5" /> Ask AI
            </button>
            <span className="mx-0.5 h-4 w-px bg-border" />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleBold().run()}
              data-active={editor.isActive("bold") || undefined}
              aria-label="Bold"
              title="Bold"
              className="rounded px-2 py-1 text-xs font-bold data-[active]:bg-accent"
            >
              B
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              data-active={editor.isActive("italic") || undefined}
              aria-label="Italic"
              title="Italic"
              className="rounded px-2 py-1 text-xs italic data-[active]:bg-accent"
            >
              I
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              data-active={editor.isActive("underline") || undefined}
              aria-label="Underline"
              title="Underline"
              className="rounded px-2 py-1 text-xs underline data-[active]:bg-accent"
            >
              U
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleStrike().run()}
              data-active={editor.isActive("strike") || undefined}
              aria-label="Strikethrough"
              title="Strikethrough"
              className="rounded px-2 py-1 text-xs line-through data-[active]:bg-accent"
            >
              S
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              aria-label="Heading"
              title="Heading"
              className="rounded px-2 py-1 text-xs font-bold data-[active]:bg-accent"
            >
              H
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              aria-label="List"
              title="Bullet list"
              className="rounded px-2 py-1 text-xs data-[active]:bg-accent"
            >
              • List
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setLinkValue(editor.getAttributes("link").href ?? "");
                setLinkOpen(true);
              }}
              data-active={editor.isActive("link") || undefined}
              aria-label="Link"
              title="Link"
              className="rounded px-2 py-1 text-xs data-[active]:bg-accent"
            >
              <Link2 className="size-3.5" />
            </button>
          </div>
        </BubbleMenu>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EditorContent editor={editor} className="ws-canvas" style={{ zoom }} />
      </div>
      <output
        className="flex shrink-0 items-center justify-between border-t bg-card px-3 py-1 text-[11px] text-muted-foreground"
        aria-label="Document status"
      >
        <span className="tabular-nums">
          {localWords} word{localWords === 1 ? "" : "s"}
          {sectionLabel ? ` · ${sectionLabel}` : ""}
        </span>
        <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
      </output>

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert link</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ws-link-url">URL</Label>
            <Input
              id="ws-link-url"
              value={linkValue}
              placeholder="https://…"
              autoFocus
              maxLength={2000}
              onChange={(e) => setLinkValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                editor.chain().focus().unsetLink().run();
                setLinkOpen(false);
              }}
            >
              Remove
            </Button>
            <Button type="button" onClick={applyLink}>
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={citeOpen} onOpenChange={setCiteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert citation</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ws-cite-note">Citation note</Label>
            <Input
              id="ws-cite-note"
              value={citeValue}
              placeholder="Author, year, or source id"
              autoFocus
              maxLength={500}
              onChange={(e) => setCiteValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCitation();
                }
              }}
            />
            <p className="text-xs text-muted-foreground">
              For verified sources, add citations from the Research tab instead.
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCiteOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={applyCitation}>
              Insert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={imageOpen} onOpenChange={setImageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert image</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ws-image-file">Image file</Label>
            <Input
              id="ws-image-file"
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleImageFile(e.target.files?.[0])}
            />
            <Label htmlFor="ws-image-caption">Caption (optional)</Label>
            <Input
              id="ws-image-caption"
              value={imageCaption}
              placeholder="Figure 1: …"
              maxLength={300}
              onChange={(e) => setImageCaption(e.target.value)}
            />
            {imageBusy && (
              <p className="text-xs text-muted-foreground" aria-busy="true">
                Uploading…
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImageOpen(false)}
              disabled={imageBusy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={imageBusy}
            >
              Choose file
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  function applyLink() {
    if (!editor) return;
    const url = linkValue.trim();
    if (url) editor.chain().focus().setLink({ href: url }).run();
    else editor.chain().focus().unsetLink().run();
    setLinkOpen(false);
  }

  function applyCitation() {
    if (!editor) return;
    const value = citeValue.trim().slice(0, 500);
    if (!value) {
      setCiteOpen(false);
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: "paragraph",
        content: [
          {
            type: "text",
            marks: [{ type: "citation", attrs: { freeText: value } }],
            text: `(${value.slice(0, 40)})`,
          },
        ],
      })
      .run();
    setCiteOpen(false);
  }
}

/**
 * Refresh signed image `src`s from their stored `fileId` records, because
 * signed preview URLs expire while the document JSON persists.
 */
async function refreshImageSources(editor: Editor, projectId: string) {
  const images: { fileId: string; src: string }[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "image") {
      const fileId = (node.attrs.fileId as string | null) ?? null;
      const src = (node.attrs.src as string | null) ?? null;
      if (fileId && src) images.push({ fileId, src });
    }
  });
  for (const img of images.slice(0, 20)) {
    try {
      const res = await fetch(
        `/api/projects/${projectId}/files/${img.fileId}/preview`,
        { cache: "no-store" },
      );
      if (!res.ok) continue;
      const data = await res.json().catch(() => ({}));
      const url = data.previewUrl as string | undefined;
      if (!url || url === img.src) continue;
      editor.state.doc.descendants((node, pos) => {
        if (
          node.type.name === "image" &&
          (node.attrs.fileId as string) === img.fileId
        ) {
          editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes("image", { src: url })
            .run();
          return false;
        }
      });
    } catch {
      // Keep the stored src; the FilesTab preview stays the fallback.
    }
  }
}
