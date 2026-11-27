"use client";

import { cn } from "cn";
import {
  Check,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  groupTreeForOutline,
  type WorkspaceTreeNode,
} from "@/lib/workspace-shared";

type Props = {
  tree: WorkspaceTreeNode[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: (parentId: string | null) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string, done: boolean) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  disabled?: boolean;
};

function Row({
  node,
  depth,
  activeId,
  onSelect,
  onRename,
  onDelete,
  onToggle,
  onMove,
  onAdd,
  disabled,
}: Omit<Props, "tree" | "onAdd"> & {
  node: WorkspaceTreeNode;
  depth: number;
  onAdd: (parentId: string | null) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(node.title);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const hasKids = node.children.length > 0;
  const active = activeId === node.id;

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-md py-1 pr-1",
          active && "bg-primary/10",
        )}
        style={{ paddingLeft: 4 + depth * 14 }}
      >
        {hasKids ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${node.title}`}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </Button>
        ) : (
          <span className="w-6 shrink-0" aria-hidden />
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={disabled}
          onClick={() => onToggle(node.id, !node.isCompleted)}
          aria-label={`Mark ${node.title} ${node.isCompleted ? "incomplete" : "complete"}`}
          aria-pressed={node.isCompleted}
        >
          <span
            className={cn(
              "flex size-3.5 items-center justify-center rounded-sm border",
              node.isCompleted
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/40",
            )}
          >
            {node.isCompleted && <Check className="size-3" />}
          </span>
        </Button>
        <button
          type="button"
          onClick={() => onSelect(node.id)}
          title={node.title}
          aria-current={active || undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center justify-between gap-2 rounded px-1 text-left text-[13px]",
            active
              ? "font-semibold text-primary"
              : "text-foreground hover:text-primary",
          )}
        >
          <span className="truncate">{node.title}</span>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            {node.wordCount}w
          </span>
        </button>
        <span className="hidden shrink-0 group-hover:flex">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Rename"
            disabled={disabled}
            onClick={() => {
              setRenameValue(node.title);
              setRenameOpen(true);
            }}
            aria-label={`Rename ${node.title}`}
          >
            <Pencil className="size-3" />
          </Button>
          {depth === 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Add subchapter"
              disabled={disabled}
              onClick={() => onAdd(node.id)}
              aria-label={`Add subchapter to ${node.title}`}
            >
              <Plus className="size-3" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Move up"
            disabled={disabled}
            onClick={() => onMove(node.id, -1)}
            aria-label="Move up"
          >
            <ChevronRight className="size-3 -rotate-90" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Move down"
            disabled={disabled}
            onClick={() => onMove(node.id, 1)}
            aria-label="Move down"
          >
            <ChevronRight className="size-3 rotate-90" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Delete"
            disabled={disabled}
            onClick={() => setDeleteOpen(true)}
            aria-label={`Delete ${node.title}`}
            className="hover:text-destructive"
          >
            <Trash2 className="size-3" />
          </Button>
        </span>
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename chapter</DialogTitle>
          </DialogHeader>
          <Input
            value={renameValue}
            maxLength={200}
            autoFocus
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const next = renameValue.trim().slice(0, 200);
                if (next && next !== node.title) onRename(node.id, next);
                setRenameOpen(false);
              }
            }}
            aria-label="Chapter title"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRenameOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                const next = renameValue.trim().slice(0, 200);
                if (next && next !== node.title) onRename(node.id, next);
                setRenameOpen(false);
              }}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this chapter?</AlertDialogTitle>
            <AlertDialogDescription>
              {node.descendantCount > 0
                ? `“${node.title}” and its ${node.descendantCount} subchapter${node.descendantCount === 1 ? "" : "s"} will be permanently deleted.`
                : `“${node.title}” will be permanently deleted.`}{" "}
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => onDelete(node.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {hasKids && !collapsed && (
        <ul>
          {node.children.map((c) => (
            <Row
              key={c.id}
              node={c}
              depth={depth + 1}
              activeId={activeId}
              onSelect={onSelect}
              onAdd={onAdd}
              onRename={onRename}
              onDelete={onDelete}
              onToggle={onToggle}
              onMove={onMove}
              disabled={disabled}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function DocumentOutline(props: Props) {
  const [query, setQuery] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(),
  );
  const groups = groupTreeForOutline(props.tree);
  const q = query.trim().toLowerCase();

  function toggleGroup(id: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const visibleCount = groups.reduce((n, g) => n + g.nodes.length, 0);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search outline…"
          aria-label="Search outline"
          className="h-8 pl-8 text-[13px]"
        />
      </div>

      {props.tree.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center">
          <FilePlus2 className="size-6 text-muted-foreground" />
          <p className="text-sm font-medium">No chapters yet</p>
          <p className="text-xs text-muted-foreground">
            Create your first chapter to begin drafting.
          </p>
          <Button
            type="button"
            size="sm"
            disabled={props.disabled}
            onClick={() => props.onAdd(null)}
            className="mt-1"
          >
            <Plus className="size-3.5" /> Create chapter
          </Button>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {groups.map((group) => {
            const nodes = q
              ? group.nodes.filter((n) => n.title.toLowerCase().includes(q))
              : group.nodes;
            if (nodes.length === 0) return null;
            const collapsed = collapsedGroups.has(group.id);
            return (
              <div key={group.id} className="mb-1">
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={!collapsed}
                    className="flex items-center gap-1 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    {collapsed ? (
                      <ChevronRight className="size-3.5" />
                    ) : (
                      <ChevronDown className="size-3.5" />
                    )}
                    {group.label}
                  </button>
                  {group.id === "chapters" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={props.disabled}
                      onClick={() => props.onAdd(null)}
                      title="Add chapter"
                      aria-label="Add chapter"
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  )}
                </div>
                {!collapsed && (
                  <ul>
                    {nodes.map((n) => (
                      <Row key={n.id} node={n} depth={0} {...props} />
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {q && visibleCount > 0 && (
            <p className="px-2 py-1 text-[11px] text-muted-foreground">
              <Minus className="mr-1 inline size-3" />
              Filtering {visibleCount} {visibleCount === 1 ? "item" : "items"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Backwards-compatible alias for existing imports.
export const DocumentTree = DocumentOutline;
