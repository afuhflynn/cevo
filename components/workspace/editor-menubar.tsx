"use client";

import type { Editor } from "@tiptap/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@/components/ui/menubar";
import type { RightTab } from "./workspace-client";

type Props = {
  editor: Editor | null;
  disabled?: boolean;
  onOpenRail: (tab: RightTab) => void;
  onToggleOutline: () => void;
  onToggleRail: () => void;
  onFocusMode: () => void;
  onInsertImage: () => void;
  onInsertLink: () => void;
  onInsertCitation: () => void;
  onInsertPageBreak: () => void;
};

const SHORTCUTS: [string, string][] = [
  ["Bold", "Ctrl/⌘ + B"],
  ["Italic", "Ctrl/⌘ + I"],
  ["Underline", "Ctrl/⌘ + U"],
  ["Undo", "Ctrl/⌘ + Z"],
  ["Redo", "Ctrl/⌘ + Shift + Z"],
  ["Heading", "Ctrl/⌘ + Alt + 1–3"],
  ["Bullet list", "Ctrl/⌘ + Shift + 8"],
  ["Numbered list", "Ctrl/⌘ + Shift + 7"],
];

export function EditorMenubar({
  editor,
  disabled,
  onOpenRail,
  onToggleOutline,
  onToggleRail,
  onFocusMode,
  onInsertImage,
  onInsertLink,
  onInsertCitation,
  onInsertPageBreak,
}: Props) {
  const [countsOpen, setCountsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const off = disabled || !editor;

  function copySelection() {
    if (!editor) return;
    editor.chain().focus().run();
    try {
      document.execCommand("copy");
    } catch {
      /* clipboard needs a user gesture; Ctrl+C still works */
    }
  }

  function cutSelection() {
    if (!editor) return;
    editor.chain().focus().run();
    try {
      document.execCommand("cut");
    } catch {
      /* fall back to keyboard */
    }
  }

  const words = editor ? editor.storage.characterCount.words() : 0;
  const chars = editor ? editor.storage.characterCount.characters() : 0;

  return (
    <>
      <Menubar
        className="hidden h-8 shrink-0 rounded-none border-0 border-b bg-card px-1 md:flex"
        aria-label="Editor menus"
      >
        <MenubarMenu>
          <MenubarTrigger disabled={disabled}>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem
              onClick={() => onOpenRail("export")}
              disabled={disabled}
            >
              Export as PDF
            </MenubarItem>
            <MenubarItem
              onClick={() => onOpenRail("export")}
              disabled={disabled}
            >
              Export as DOCX
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger disabled={off}>Edit</MenubarTrigger>
          <MenubarContent>
            <MenubarItem
              onClick={() => editor?.chain().focus().undo().run()}
              disabled={off}
            >
              Undo <MenubarShortcut>Ctrl Z</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              onClick={() => editor?.chain().focus().redo().run()}
              disabled={off}
            >
              Redo <MenubarShortcut>Ctrl ⇧ Z</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={cutSelection} disabled={off}>
              Cut <MenubarShortcut>Ctrl X</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={copySelection} disabled={off}>
              Copy <MenubarShortcut>Ctrl C</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              onClick={() => editor?.chain().focus().selectAll().run()}
              disabled={off}
            >
              Select all <MenubarShortcut>Ctrl A</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={onToggleOutline}>
              Document outline
            </MenubarItem>
            <MenubarItem onClick={onToggleRail}>Side panel</MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={onFocusMode}>
              Focus mode <MenubarShortcut>hide panels</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger disabled={off}>Insert</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={onInsertImage} disabled={off}>
              Image…
            </MenubarItem>
            <MenubarItem
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run()
              }
              disabled={off}
            >
              Table
            </MenubarItem>
            <MenubarItem onClick={onInsertLink} disabled={off}>
              Link…
            </MenubarItem>
            <MenubarItem onClick={onInsertCitation} disabled={off}>
              Citation…
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={onInsertPageBreak} disabled={off}>
              Page break
            </MenubarItem>
            <MenubarItem
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
              disabled={off}
            >
              Horizontal line
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger disabled={off}>Format</MenubarTrigger>
          <MenubarContent>
            <MenubarItem
              onClick={() => editor?.chain().focus().toggleBold().run()}
              disabled={off}
            >
              Bold <MenubarShortcut>Ctrl B</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              disabled={off}
            >
              Italic <MenubarShortcut>Ctrl I</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              disabled={off}
            >
              Underline <MenubarShortcut>Ctrl U</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              onClick={() => editor?.chain().focus().toggleStrike().run()}
              disabled={off}
            >
              Strikethrough
            </MenubarItem>
            <MenubarSeparator />
            <MenubarSub>
              <MenubarSubTrigger disabled={off}>Heading</MenubarSubTrigger>
              <MenubarSubContent>
                {[1, 2, 3].map((level) => (
                  <MenubarItem
                    key={level}
                    onClick={() =>
                      editor
                        ?.chain()
                        .focus()
                        .toggleHeading({
                          level: level as 1 | 2 | 3,
                        })
                        .run()
                    }
                    disabled={off}
                  >
                    Heading {level}
                  </MenubarItem>
                ))}
                <MenubarItem
                  onClick={() => editor?.chain().focus().setParagraph().run()}
                  disabled={off}
                >
                  Normal text
                </MenubarItem>
              </MenubarSubContent>
            </MenubarSub>
            <MenubarSub>
              <MenubarSubTrigger disabled={off}>Align</MenubarSubTrigger>
              <MenubarSubContent>
                {(["left", "center", "right", "justify"] as const).map((a) => (
                  <MenubarItem
                    key={a}
                    onClick={() =>
                      editor?.chain().focus().setTextAlign(a).run()
                    }
                    disabled={off}
                    className="capitalize"
                  >
                    {a}
                  </MenubarItem>
                ))}
              </MenubarSubContent>
            </MenubarSub>
            <MenubarSub>
              <MenubarSubTrigger disabled={off}>Line spacing</MenubarSubTrigger>
              <MenubarSubContent>
                {[
                  ["1.0", "Single"],
                  ["1.5", "1.5 lines"],
                  ["2.0", "Double"],
                ].map(([value, label]) => (
                  <MenubarItem
                    key={value}
                    onClick={() =>
                      editor?.chain().focus().setLineHeight(value).run()
                    }
                    disabled={off}
                  >
                    {label}
                  </MenubarItem>
                ))}
              </MenubarSubContent>
            </MenubarSub>
            <MenubarSeparator />
            <MenubarItem
              onClick={() =>
                editor?.chain().focus().unsetAllMarks().clearNodes().run()
              }
              disabled={off}
            >
              Clear formatting
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>Tools</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setCountsOpen(true)}>
              Word count
            </MenubarItem>
            <MenubarItem
              onClick={() => onOpenRail("review")}
              disabled={disabled}
            >
              Review document
            </MenubarItem>
            <MenubarItem
              onClick={() => onOpenRail("research")}
              disabled={disabled}
            >
              Research sources
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger>Help</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setShortcutsOpen(true)}>
              Keyboard shortcuts
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>

      <Dialog open={countsOpen} onOpenChange={setCountsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Word count</DialogTitle>
          </DialogHeader>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted-foreground">Words</dt>
            <dd className="text-right font-medium tabular-nums">{words}</dd>
            <dt className="text-muted-foreground">Characters</dt>
            <dd className="text-right font-medium tabular-nums">{chars}</dd>
          </dl>
          <DialogFooter>
            <Button type="button" onClick={() => setCountsOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
          </DialogHeader>
          <ul className="flex flex-col gap-1.5 text-sm">
            {SHORTCUTS.map(([action, keys]) => (
              <li key={action} className="flex items-center justify-between">
                <span>{action}</span>
                <kbd className="rounded border bg-muted px-1.5 py-0.5 text-xs">
                  {keys}
                </kbd>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button type="button" onClick={() => setShortcutsOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
