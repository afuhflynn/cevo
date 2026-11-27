"use client";

import type { Editor } from "@tiptap/react";
import { cn } from "cn";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  ChevronDown,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  MessageSquarePlus,
  Pilcrow,
  Quote,
  Redo2,
  SeparatorHorizontal,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Props = {
  editor: Editor;
  disabled?: boolean;
  onInsertCitation: () => void;
  onInsertLink: () => void;
  onInsertImage: () => void;
  onOpenReview: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
};

const TEXT_COLORS = [
  "#000000",
  "#434343",
  "#666666",
  "#999999",
  "#3b82f6",
  "#16a34a",
  "#dc2626",
  "#ea580c",
  "#7c3aed",
];

const HIGHLIGHT_COLORS = [
  "#fef08a",
  "#bbf7d0",
  "#bfdbfe",
  "#fecaca",
  "#e9d5ff",
  "#fed7aa",
];

const BLOCK_STYLES = [
  { value: "paragraph", label: "Normal" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "quote", label: "Quote" },
  { value: "code", label: "Code" },
] as const;

const FONT_FAMILIES = [
  { value: "", label: "Default" },
  { value: "Inter, sans-serif", label: "Inter" },
  { value: "Source Serif 4, Georgia, serif", label: "Source Serif" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Times New Roman, serif", label: "Times New Roman" },
] as const;

const FONT_SIZES = [
  "12px",
  "14px",
  "16px",
  "18px",
  "20px",
  "24px",
  "28px",
  "32px",
];

const LINE_SPACINGS = [
  { value: "1.0", label: "Single" },
  { value: "1.5", label: "1.5 lines" },
  { value: "1.7", label: "Comfortable" },
  { value: "2.0", label: "Double" },
];

function ToolBtn({
  title,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={active ? "secondary" : "ghost"}
            size="icon-sm"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
            aria-label={title}
            aria-pressed={active ? true : undefined}
            className={cn("size-7 shrink-0", active && "text-primary")}
          >
            {children}
          </Button>
        }
      />
      <TooltipContent side="bottom">{title}</TooltipContent>
    </Tooltip>
  );
}

export function EditorToolbar({
  editor,
  disabled,
  onInsertCitation,
  onInsertLink,
  onInsertImage,
  onOpenReview,
  zoom,
  onZoomChange,
}: Props) {
  const [tableMenuOpen, setTableMenuOpen] = useState(false);

  const activeBlock: string = editor.isActive("heading", { level: 1 })
    ? "h1"
    : editor.isActive("heading", { level: 2 })
      ? "h2"
      : editor.isActive("heading", { level: 3 })
        ? "h3"
        : editor.isActive("blockquote")
          ? "quote"
          : editor.isActive("codeBlock")
            ? "code"
            : "paragraph";

  function applyBlock(value: string | null) {
    if (!value) return;
    const chain = editor.chain().focus();
    if (value === "paragraph") chain.setParagraph().run();
    else if (value === "quote") chain.toggleBlockquote().run();
    else if (value === "code") chain.toggleCodeBlock().run();
    else if (value === "h1") chain.toggleHeading({ level: 1 }).run();
    else if (value === "h2") chain.toggleHeading({ level: 2 }).run();
    else chain.toggleHeading({ level: 3 }).run();
  }

  const currentFont =
    (editor.getAttributes("textStyle").fontFamily as string | undefined) ?? "";
  const currentSize =
    (editor.getAttributes("textStyle").fontSize as string | undefined) ?? "";
  const currentLineHeight =
    (editor.getAttributes("paragraph").lineHeight as string | undefined) ??
    (editor.getAttributes("heading").lineHeight as string | undefined) ??
    "";

  return (
    <div
      className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b bg-card px-2 py-1.5"
      role="toolbar"
      aria-label="Formatting toolbar"
    >
      <ToolBtn
        title="Undo"
        disabled={disabled}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <Undo2 className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Redo"
        disabled={disabled}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <Redo2 className="size-4" />
      </ToolBtn>
      <fieldset className="flex shrink-0 items-center gap-0.5">
        <legend className="sr-only">Zoom</legend>
        <ToolBtn
          title="Zoom out"
          disabled={disabled}
          onClick={() =>
            onZoomChange(Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10))
          }
        >
          <ZoomOut className="size-4" />
        </ToolBtn>
        <span
          className="w-11 text-center text-[11px] text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          {Math.round(zoom * 100)}%
        </span>
        <ToolBtn
          title="Zoom in"
          disabled={disabled}
          onClick={() =>
            onZoomChange(Math.min(2, Math.round((zoom + 0.1) * 10) / 10))
          }
        >
          <ZoomIn className="size-4" />
        </ToolBtn>
      </fieldset>
      <Separator orientation="vertical" className="mx-1 h-5" />

      <Select
        value={activeBlock}
        onValueChange={applyBlock}
        disabled={disabled}
      >
        <SelectTrigger
          size="sm"
          className="h-7 w-28 text-xs"
          aria-label="Block style"
        >
          <SelectValue>
            {BLOCK_STYLES.find((s) => s.value === activeBlock)?.label ??
              "Normal"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {BLOCK_STYLES.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={
          FONT_FAMILIES.some((f) => f.value === currentFont) ? currentFont : ""
        }
        onValueChange={(v: string | null) => {
          if (v) editor.chain().focus().setFontFamily(v).run();
          else editor.chain().focus().unsetFontFamily().run();
        }}
        disabled={disabled}
      >
        <SelectTrigger
          size="sm"
          className="h-7 w-28 text-xs"
          aria-label="Font family"
        >
          <SelectValue placeholder="Font" />
        </SelectTrigger>
        <SelectContent>
          {FONT_FAMILIES.map((f) => (
            <SelectItem
              key={f.label}
              value={f.value}
              style={f.value ? { fontFamily: f.value } : undefined}
            >
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={FONT_SIZES.includes(currentSize) ? currentSize : ""}
        onValueChange={(v: string | null) => {
          if (v) editor.chain().focus().setFontSize(v).run();
          else editor.chain().focus().unsetFontSize().run();
        }}
        disabled={disabled}
      >
        <SelectTrigger
          size="sm"
          className="h-7 w-[68px] text-xs"
          aria-label="Font size"
        >
          <SelectValue placeholder="Size" />
        </SelectTrigger>
        <SelectContent>
          {FONT_SIZES.map((s) => (
            <SelectItem key={s} value={s}>
              {s.replace("px", "")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Separator orientation="vertical" className="mx-1 h-5" />

      <ToolBtn
        title="Bold"
        active={editor.isActive("bold")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Italic"
        active={editor.isActive("italic")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Underline"
        active={editor.isActive("underline")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Strikethrough"
        active={editor.isActive("strike")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough className="size-4" />
      </ToolBtn>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={disabled}
              aria-label="Text color"
              title="Text color"
              className="size-7 shrink-0"
            >
              <span className="flex flex-col items-center leading-none">
                <Baseline className="size-4" />
                <span
                  className="h-1 w-4 rounded-full"
                  style={{
                    backgroundColor:
                      (editor.getAttributes("textStyle").color as
                        | string
                        | undefined) ?? "transparent",
                  }}
                />
              </span>
            </Button>
          }
        />
        <DropdownMenuContent align="start" aria-label="Text color">
          <div className="grid grid-cols-5 gap-1 p-1.5">
            {TEXT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                aria-label={`Text color ${c}`}
                onClick={() => editor.chain().focus().setColor(c).run()}
                className="size-6 rounded border"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().unsetColor().run()}
          >
            Default color
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={disabled}
              aria-label="Highlight color"
              title="Highlight color"
              className="size-7 shrink-0"
            >
              <Highlighter className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="start" aria-label="Highlight color">
          <div className="grid grid-cols-3 gap-1 p-1.5">
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                aria-label={`Highlight ${c}`}
                onClick={() =>
                  editor.chain().focus().toggleHighlight({ color: c }).run()
                }
                className="h-6 rounded border"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().unsetHighlight().run()}
          >
            Remove highlight
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ToolBtn title="Add comment" disabled={disabled} onClick={onOpenReview}>
        <MessageSquarePlus className="size-4" />
      </ToolBtn>

      <Separator orientation="vertical" className="mx-1 h-5" />

      <ToolBtn
        title="Align left"
        active={editor.isActive({ textAlign: "left" })}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeft className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Align center"
        active={editor.isActive({ textAlign: "center" })}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenter className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Align right"
        active={editor.isActive({ textAlign: "right" })}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRight className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Justify"
        active={editor.isActive({ textAlign: "justify" })}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
      >
        <AlignJustify className="size-4" />
      </ToolBtn>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={disabled}
              aria-label="Line spacing"
              className="size-7 shrink-0"
            >
              <Pilcrow className="size-4" />
              <ChevronDown className="size-3" />
            </Button>
          }
        />
        <DropdownMenuContent align="start" aria-label="Line spacing">
          {LINE_SPACINGS.map((s) => (
            <DropdownMenuItem
              key={s.value}
              onClick={() =>
                editor.chain().focus().setLineHeight(s.value).run()
              }
              className={cn(
                currentLineHeight === s.value && "font-semibold text-primary",
              )}
            >
              {s.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Separator orientation="vertical" className="mx-1 h-5" />

      <ToolBtn
        title="Bullet list"
        active={editor.isActive("bulletList")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Numbered list"
        active={editor.isActive("orderedList")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Task list"
        active={editor.isActive("taskList")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleTaskList().run()}
      >
        <ListTodo className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Increase indent"
        disabled={disabled}
        onClick={() => editor.commands.indent()}
      >
        <IndentIncrease className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Decrease indent"
        disabled={disabled}
        onClick={() => editor.commands.outdent()}
      >
        <IndentDecrease className="size-4" />
      </ToolBtn>

      <Separator orientation="vertical" className="mx-1 h-5" />

      <ToolBtn
        title="Quote"
        active={editor.isActive("blockquote")}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Link"
        active={editor.isActive("link")}
        disabled={disabled}
        onClick={onInsertLink}
      >
        <Link2 className="size-4" />
      </ToolBtn>
      <ToolBtn title="Insert image" disabled={disabled} onClick={onInsertImage}>
        <ImagePlus className="size-4" />
      </ToolBtn>
      <ToolBtn
        title="Insert citation"
        disabled={disabled}
        onClick={onInsertCitation}
      >
        <span className="text-[11px] font-bold">Cite</span>
      </ToolBtn>
      <ToolBtn
        title="Insert page break"
        disabled={disabled}
        onClick={() => editor.commands.setPageBreak()}
      >
        <SeparatorHorizontal className="size-4" />
      </ToolBtn>

      <DropdownMenu open={tableMenuOpen} onOpenChange={setTableMenuOpen}>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant={editor.isActive("table") ? "secondary" : "ghost"}
              size="icon-sm"
              disabled={disabled}
              aria-label="Table"
              className="size-7 shrink-0"
            >
              <TableIcon className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="start" aria-label="Table options">
          <DropdownMenuItem
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            }
          >
            Insert 3×3 table
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().addRowAfter().run()}
          >
            Add row below
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().addColumnAfter().run()}
          >
            Add column after
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().deleteRow().run()}
          >
            Delete row
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().deleteColumn().run()}
          >
            Delete column
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => editor.chain().focus().deleteTable().run()}
          >
            Delete table
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
