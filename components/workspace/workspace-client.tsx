"use client";

import type { Editor } from "@tiptap/react";
import {
  BookMarked,
  ChevronRight,
  ClipboardCheck,
  Download,
  Eye,
  FileStack,
  FileText,
  FolderOpen,
  PanelLeft,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CevoLogo } from "@/components/cevo-logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  clearDraft,
  enqueueOp,
  readDraft,
  readQueue,
  removeOpsFor,
  writeDraft,
} from "@/lib/workspace-draft";
import {
  countWordsFromTiptap,
  extractHeadings,
  type WorkspaceTreeNode,
} from "@/lib/workspace-shared";
import { AssistantTab } from "./assistant-tab";
import { DocumentTree } from "./document-tree";
import { EditorCanvas } from "./editor-canvas";
import { ExportTab } from "./export-tab";
import { FilesTab } from "./files-tab";
import { ResearchTab } from "./research-tab";
import { ReviewTab } from "./review-tab";
import {
  ConflictBanner,
  InspectorRail,
  type SaveState,
  SaveStatus,
} from "./workspace-panels";

type SectionPayload = {
  id: string;
  title: string;
  content: unknown;
  version: number;
  wordCount: number;
  isCompleted: boolean;
  parentId: string | null;
  orderIndex: number;
  updatedAt: string;
};

export type RightTab =
  | "assistant"
  | "research"
  | "files"
  | "review"
  | "export"
  | "inspector";

const RIGHT_TABS: { id: RightTab; label: string; icon: typeof Sparkles }[] = [
  { id: "assistant", label: "Assistant", icon: Sparkles },
  { id: "research", label: "Research", icon: BookMarked },
  { id: "files", label: "Files", icon: FolderOpen },
  { id: "review", label: "Review", icon: ClipboardCheck },
  { id: "export", label: "Export", icon: Download },
  { id: "inspector", label: "Details", icon: FileStack },
];

function findNode(
  tree: WorkspaceTreeNode[],
  id: string,
): WorkspaceTreeNode | null {
  for (const n of tree) {
    if (n.id === id) return n;
    const child = n.children.find((c) => c.id === id);
    if (child) return child;
    for (const c of n.children) {
      const deep = findNode([c], id);
      if (deep) return deep;
    }
  }
  return null;
}

function flattenTree(tree: WorkspaceTreeNode[]): WorkspaceTreeNode[] {
  return tree.flatMap((node) => [node, ...flattenTree(node.children)]);
}

export function WorkspaceClient({
  projectId,
  projectTitle,
  userInitial,
  initialReadOnly,
}: {
  projectId: string;
  projectTitle: string;
  userInitial: string;
  initialReadOnly?: boolean;
}) {
  const [tree, setTree] = useState<WorkspaceTreeNode[]>([]);
  const [sectionCache, setSectionCache] = useState<
    Record<string, SectionPayload>
  >({});
  const sectionCacheRef = useRef<Record<string, SectionPayload>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [paramSection, setParamSection] = useQueryState("section");
  const [section, setSection] = useState<SectionPayload | null>(null);
  const [draft, setDraft] = useState<unknown>(null);
  const [liveWords, setLiveWords] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{
    currentVersion: number;
    updatedAt: string;
  } | null>(null);
  const [loadingTree, setLoadingTree] = useState(true);
  const [loadingSection, setLoadingSection] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(!!initialReadOnly);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [zoom, setZoom] = useState<number>(() =>
    typeof window === "undefined"
      ? 1
      : Number(window.localStorage.getItem("cevo-ws-zoom") ?? 1) || 1,
  );
  const [rightTab, setRightTab] = useState<RightTab>("assistant");
  const versionRef = useRef(1);
  const sectionIdRef = useRef<string | null>(null);
  const pendingSectionScrollRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayingQueueRef = useRef(false);
  const editorRef = useRef<Editor | null>(null);

  const loadTree = useCallback(async () => {
    setLoadingTree(true);
    setTreeError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/workspace/tree`, {
        cache: "no-store",
      });
      if (res.status === 403) {
        setTreeError("You do not have access to this project.");
        return;
      }
      if (!res.ok) throw new Error("tree failed");
      const data = await res.json();
      const sections = (data.sections ?? []) as WorkspaceTreeNode[];
      setTree(sections);
      const documents = (data.documents ?? []) as SectionPayload[];
      if (documents.length > 0) {
        setSectionCache((current) => ({
          ...current,
          ...Object.fromEntries(
            documents.map((document) => [document.id, document]),
          ),
        }));
      }
      if (data.readOnly) setReadOnly(true);
      if (sections.length > 0) {
        const wanted =
          paramSection && findNode(sections, paramSection)
            ? paramSection
            : null;
        const first = sections[0];
        const firstLeaf = first?.children?.[0] ?? first;
        setActiveId((current) => {
          if (current) return current;
          if (wanted) return wanted;
          return firstLeaf?.id ?? null;
        });
      }
    } catch {
      setTreeError("Could not load chapters.");
    } finally {
      setLoadingTree(false);
    }
  }, [projectId, paramSection]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  useEffect(() => {
    sectionCacheRef.current = sectionCache;
  }, [sectionCache]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const loadSection = useCallback(
    async (id: string) => {
      const cached = sectionCacheRef.current[id];
      if (cached) {
        const mirror = readDraft(cached.id);
        const content =
          mirror &&
          JSON.stringify(mirror.content) !== JSON.stringify(cached.content)
            ? mirror.content
            : cached.content;
        setSection({ ...cached, content });
        setSectionCache((current) => ({
          ...current,
          [cached.id]: { ...cached, content },
        }));
        setDraft(content);
        setLiveWords(cached.wordCount);
        versionRef.current = cached.version;
        sectionIdRef.current = cached.id;
        setSaveState("saved");
        setConflict(null);
        setLoadingSection(false);
        return;
      }
      setLoadingSection(true);
      setConflict(null);
      try {
        const res = await fetch(`/api/projects/${projectId}/sections/${id}`, {
          cache: "no-store",
        });
        if (res.status === 403) {
          setTreeError("You do not have access to this project.");
          return;
        }
        if (!res.ok) throw new Error("section failed");
        const data = await res.json();
        const s = data.section as SectionPayload;
        setSectionCache((current) => ({ ...current, [s.id]: s }));
        setSection(s);
        setLiveWords(s.wordCount);
        versionRef.current = s.version;
        sectionIdRef.current = s.id;
        if (data.readOnly) setReadOnly(true);
        const mirror = readDraft(s.id);
        if (
          mirror &&
          JSON.stringify(mirror.content) !== JSON.stringify(s.content)
        ) {
          setDraft(mirror.content);
        } else {
          setDraft(s.content);
        }
        setSaveState("saved");
      } catch {
        const mirror = readDraft(id);
        if (mirror) {
          setDraft(mirror.content);
          setSaveState("offline");
        }
      } finally {
        setLoadingSection(false);
      }
    },
    [projectId],
  );

  useEffect(() => {
    if (activeId) loadSection(activeId);
  }, [activeId, loadSection]);

  const headings = useMemo(() => extractHeadings(draft), [draft]);
  const storedWords = section?.wordCount ?? 0;

  const persist = useCallback(
    async (
      sectionId: string,
      content: unknown,
      version: number,
      force = false,
    ) => {
      if (!navigator.onLine && !force) {
        enqueueOp({ sectionId, content, version, queuedAt: Date.now() });
        setSaveState("offline");
        return;
      }
      setSaveState("saving");
      try {
        const res = await fetch(
          `/api/projects/${projectId}/sections/${sectionId}`,
          {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ content, version }),
          },
        );
        if (res.status === 409) {
          const data = await res.json();
          setConflict({
            currentVersion: data.currentVersion,
            updatedAt: data.updatedAt,
          });
          setSaveState("error");
          return;
        }
        if (!res.ok) throw new Error("save failed");
        const data = await res.json();
        versionRef.current = data.section.version;
        setSectionCache((current) => ({
          ...current,
          [sectionId]: {
            ...(current[sectionId] ?? {}),
            id: sectionId,
            content,
            version: data.section.version,
            wordCount: data.section.wordCount,
            updatedAt: data.section.updatedAt,
          } as SectionPayload,
        }));
        setSection((s) =>
          s
            ? {
                ...s,
                version: data.section.version,
                wordCount: data.section.wordCount,
              }
            : s,
        );
        clearDraft(sectionId);
        removeOpsFor(sectionId);
        setConflict(null);
        setSaveState("saved");
        loadTree();
      } catch {
        if (!navigator.onLine) {
          enqueueOp({ sectionId, content, version, queuedAt: Date.now() });
          setSaveState("offline");
        } else {
          setSaveState("error");
        }
      }
    },
    [projectId, loadTree],
  );

  const onChange = useCallback(
    (json: unknown) => {
      if (!sectionIdRef.current || readOnly) return;
      const sid = sectionIdRef.current;
      setDraft(json);
      setLiveWords(countWordsFromTiptap(json));
      writeDraft(sid, {
        content: json,
        version: versionRef.current,
        updatedAt: new Date().toISOString(),
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      setSaveState("saving");
      timerRef.current = setTimeout(() => {
        persist(sid, json, versionRef.current);
      }, 800);
    },
    [persist, readOnly],
  );

  const replayQueue = useCallback(async () => {
    if (replayingQueueRef.current || !navigator.onLine) return;
    replayingQueueRef.current = true;
    const queue = readQueue();
    try {
      for (const op of queue) {
        await persist(op.sectionId, op.content, op.version, true);
      }
    } finally {
      replayingQueueRef.current = false;
    }
  }, [persist]);

  useEffect(() => {
    const onOnline = () => replayQueue();
    window.addEventListener("online", onOnline);
    const onFocus = () => {
      if (sectionIdRef.current) {
        const mirror = readDraft(sectionIdRef.current);
        if (mirror) setDraft(mirror.content);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onFocus);
    };
  }, [replayQueue]);

  useEffect(() => {
    const openAssistant = () => {
      setRightOpen(true);
      setRightTab("assistant");
      setMobileRailOpen(true);
    };
    const jumpToReview = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        sectionId?: string;
        blockIndex?: number;
      };
      if (!detail?.sectionId) return;
      setActiveId(detail.sectionId);
      window.setTimeout(() => {
        const nodes = document.querySelectorAll(
          ".ws-canvas p, .ws-canvas h1, .ws-canvas h2, .ws-canvas h3",
        );
        const idx = Math.max(0, Number(detail.blockIndex ?? 0));
        const target = nodes[idx] ?? nodes[0];
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 600);
    };
    window.addEventListener("cevo:open-assistant", openAssistant);
    window.addEventListener("cevo:review-jump", jumpToReview);
    return () => {
      window.removeEventListener("cevo:open-assistant", openAssistant);
      window.removeEventListener("cevo:review-jump", jumpToReview);
    };
  }, []);

  const selectSection = useCallback(
    (id: string) => {
      pendingSectionScrollRef.current = id;
      setActiveId(id);
      setParamSection(id);
      setMobileNavOpen(false);
    },
    [setParamSection],
  );

  const getScopeText = useCallback(() => {
    const selection = window.getSelection()?.toString().trim() ?? "";
    if (selection.length > 0)
      return { scope: "selection" as const, text: selection.slice(0, 12000) };
    const texts: string[] = [];
    function walk(node: unknown) {
      if (!node || typeof node !== "object") return;
      const n = node as Record<string, unknown>;
      if (typeof n.text === "string") {
        texts.push(n.text as string);
        return;
      }
      const content = n.content;
      if (Array.isArray(content)) {
        const before = texts.length;
        for (const c of content) walk(c);
        if (
          (n.type === "paragraph" || n.type === "heading") &&
          texts.length > before
        ) {
          texts.push("\n\n");
        }
      }
    }
    walk(draft);
    const text = texts
      .join("")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 12000);
    return { scope: "chapter" as const, text };
  }, [draft]);

  const handleAssistantApplied = useCallback(
    (content: unknown, version: number, wordCount: number) => {
      versionRef.current = version;
      setSection((s) => (s ? { ...s, content, version, wordCount } : s));
      setDraft(content);
      setLiveWords(countWordsFromTiptap(content));
      if (sectionIdRef.current) {
        writeDraft(sectionIdRef.current, {
          content,
          version,
          updatedAt: new Date().toISOString(),
        });
      }
      setConflict(null);
      setSaveState("saved");
      loadTree();
    },
    [loadTree],
  );

  const insertResearchCitation = useCallback(
    (sourceId: string, inlineText: string, anchorId: string) => {
      const ed = editorRef.current;
      if (!ed || readOnly) return;
      const label = inlineText.slice(0, 60) || "(citation)";
      ed.chain()
        .focus()
        .insertContent({
          type: "paragraph",
          content: [
            {
              type: "text",
              marks: [{ type: "citation", attrs: { sourceId, anchorId } }],
              text: label,
            },
          ],
        })
        .run();
      onChange(ed.getJSON());
    },
    [readOnly, onChange],
  );

  async function treeOp(path: string, method: string, body?: unknown) {
    const res = await fetch(path, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error((data.error as string) || "Request failed");
    }
    return res.json();
  }

  const handleAdd = async (parentId: string | null) => {
    try {
      const data = await treeOp(`/api/projects/${projectId}/sections`, "POST", {
        title: "Untitled chapter",
        parentId,
      });
      await loadTree();
      selectSection(data.section.id);
    } catch {
      setTreeError("Could not create chapter.");
    }
  };

  const handleRename = async (id: string, title: string) => {
    try {
      await treeOp(`/api/projects/${projectId}/sections/${id}`, "PATCH", {
        title,
      });
      loadTree();
    } catch {
      setTreeError("Rename failed.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await treeOp(`/api/projects/${projectId}/sections/${id}`, "DELETE");
      if (activeId === id) setActiveId(null);
      loadTree();
    } catch {
      setTreeError("Delete failed.");
    }
  };

  const handleToggle = async (id: string, done: boolean) => {
    try {
      await treeOp(`/api/projects/${projectId}/sections/${id}`, "PATCH", {
        isCompleted: done,
      });
      loadTree();
    } catch {
      /* noop */
    }
  };

  const handleMove = async (id: string, dir: -1 | 1) => {
    const flat: { id: string; parentId: string | null; orderIndex: number }[] =
      [];
    function collect(nodes: WorkspaceTreeNode[]) {
      for (const n of [...nodes].sort((a, b) => a.orderIndex - b.orderIndex)) {
        flat.push({ id: n.id, parentId: n.parentId, orderIndex: n.orderIndex });
        collect(n.children);
      }
    }
    collect(tree);
    const current = flat.find((f) => f.id === id);
    if (!current) return;
    const siblings = flat
      .filter((f) => f.parentId === current.parentId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    const idx = siblings.findIndex((s) => s.id === id);
    const next = idx + dir;
    if (next < 0 || next >= siblings.length) return;
    try {
      await treeOp(`/api/projects/${projectId}/sections/${id}`, "PATCH", {
        orderIndex: next,
      });
      loadTree();
    } catch {
      setTreeError("Reorder failed.");
    }
  };

  const openRailTab = (tab: RightTab) => {
    if (tab === "export") {
      setExportOpen(true);
      return;
    }
    setRightTab(tab);
    setRightOpen(true);
    setMobileRailOpen(true);
  };

  const changeZoom = useCallback((next: number) => {
    const clamped = Math.min(2, Math.max(0.5, next));
    setZoom(clamped);
    try {
      window.localStorage.setItem("cevo-ws-zoom", String(clamped));
    } catch {
      /* private mode */
    }
  }, []);

  const documentSections = useMemo(() => {
    const ordered = flattenTree(tree)
      .map((node) => sectionCache[node.id])
      .filter((document): document is SectionPayload => Boolean(document));
    if (ordered.length > 0) return ordered;
    return section ? [section] : [];
  }, [tree, sectionCache, section]);

  useEffect(() => {
    if (
      !activeId ||
      documentSections.length < 2 ||
      pendingSectionScrollRef.current !== activeId
    )
      return;
    const target = document.querySelector<HTMLElement>(
      `[data-workspace-section="${activeId}"]`,
    );
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
    pendingSectionScrollRef.current = null;
  }, [activeId, documentSections.length]);

  useEffect(() => {
    if (documentSections.length < 2) return;
    const root = document.querySelector<HTMLElement>(".ws-paper-scroll");
    if (!root) return;
    const sections = Array.from(
      root.querySelectorAll<HTMLElement>("[data-workspace-section]"),
    );
    if (sections.length < 2) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const nextId = visible?.target.getAttribute("data-workspace-section");
        if (!nextId || nextId === activeId) return;
        pendingSectionScrollRef.current = null;
        setActiveId(nextId);
        void setParamSection(nextId);
      },
      {
        root,
        rootMargin: "-12% 0px -68% 0px",
        threshold: [0, 0.25, 0.5, 0.75],
      },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [activeId, documentSections.length, setParamSection]);

  const documentSurface = documentSections.map((document) => {
    const isActive = document.id === activeId;
    return (
      <section
        key={document.id}
        data-workspace-section={document.id}
        className="scroll-mt-4"
        aria-label={document.title}
      >
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pb-2 pt-5 text-xs font-semibold text-muted-foreground sm:px-8">
          <span className="h-px flex-1 bg-border" />
          <button
            type="button"
            className="rounded px-2 py-1 hover:bg-accent hover:text-foreground"
            onClick={() => selectSection(document.id)}
            aria-current={isActive ? "location" : undefined}
          >
            {document.title}
          </button>
          <span className="h-px flex-1 bg-border" />
        </div>
        <EditorCanvas
          content={document.content}
          editable={!readOnly && isActive}
          projectId={projectId}
          editorRef={isActive ? editorRef : undefined}
          onChange={isActive ? onChange : () => undefined}
          onWordCount={isActive ? setLiveWords : undefined}
          uploadNotice={setUploadNotice}
          zoom={zoom}
          onZoomChange={changeZoom}
          sectionLabel={document.title}
          onOpenRail={openRailTab}
          onToggleOutline={() => setLeftOpen((v) => !v)}
          onToggleRail={() => setRightOpen((v) => !v)}
          onFocusMode={() => {
            setLeftOpen(false);
            setRightOpen(false);
          }}
          showChrome={isActive}
          onActivate={() => {
            if (!isActive) selectSection(document.id);
          }}
        />
      </section>
    );
  });

  const mentionChapters = useMemo(() => {
    const out: { id: string; title: string }[] = [];
    function walk(nodes: WorkspaceTreeNode[]) {
      for (const n of nodes) {
        out.push({ id: n.id, title: n.title });
        if (n.children.length > 0) walk(n.children);
      }
    }
    walk(tree);
    return out.slice(0, 200);
  }, [tree]);

  const insertAssistantText = useCallback(
    (text: string) => {
      const ed = editorRef.current;
      if (!ed || readOnly) return;
      const beforeText = ed.getText();
      const blocks = text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 50);
      if (blocks.length === 0) return;
      ed.chain()
        .focus()
        .insertContent(
          blocks.map((b) => ({
            type: "paragraph",
            content: [{ type: "text", text: b.slice(0, 5000) }],
          })),
        )
        .run();
      onChange(ed.getJSON());
      // Let the tester review and revert while we expose an observable state.
      window.dispatchEvent(
        new CustomEvent("cevo:note", {
          detail: {
            action: "insert-assistant-text",
            before: beforeText.length,
            text,
          },
        }),
      );
    },
    [readOnly, onChange],
  );

  const railBody =
    rightTab === "assistant" ? (
      <AssistantTab
        key={activeId ?? "none"}
        projectId={projectId}
        sectionId={activeId}
        sectionVersion={section?.version ?? versionRef.current}
        getScopeText={getScopeText}
        onApplied={handleAssistantApplied}
        onOpenResearch={() => setRightTab("research")}
        onInsertText={insertAssistantText}
        chapters={mentionChapters}
        readOnly={readOnly}
      />
    ) : rightTab === "research" ? (
      <ResearchTab
        projectId={projectId}
        sectionId={activeId}
        onInsertCitation={insertResearchCitation}
        readOnly={readOnly}
      />
    ) : rightTab === "review" ? (
      <ReviewTab projectId={projectId} readOnly={readOnly} />
    ) : rightTab === "export" ? (
      <ExportTab projectId={projectId} readOnly={readOnly} />
    ) : rightTab === "inspector" ? (
      <InspectorRail
        headings={headings}
        liveWords={liveWords}
        storedWords={storedWords}
        saveState={saveState}
        onJump={() => {
          document
            .querySelector(".ws-paper-scroll")
            ?.scrollBy({ top: 200, behavior: "smooth" });
        }}
      />
    ) : (
      <FilesTab projectId={projectId} readOnly={readOnly} />
    );

  const outlineBody = loadingTree ? (
    <div className="flex flex-col gap-2 p-1">
      <Skeleton className="h-6 w-3/4" />
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-6 w-5/6" />
    </div>
  ) : treeError && tree.length === 0 ? (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <p className="text-sm font-medium">{treeError}</p>
      <Button type="button" size="sm" variant="outline" onClick={loadTree}>
        Retry
      </Button>
    </div>
  ) : (
    <DocumentTree
      tree={tree}
      activeId={activeId}
      onSelect={selectSection}
      onAdd={handleAdd}
      onRename={handleRename}
      onDelete={handleDelete}
      onToggle={handleToggle}
      onMove={handleMove}
      disabled={readOnly}
    />
  );

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex h-12 shrink-0 items-center gap-1.5 border-b bg-card px-2 sm:gap-2 sm:px-3">
        <CevoLogo variant="icon" size="xs" href="/dashboard" />
        <div className="flex items-center gap-1">
          {leftOpen ? (
            <div className="hidden lg:flex">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant={leftOpen ? "secondary" : "ghost"}
                      size="icon-sm"
                      onClick={() => setLeftOpen(false)}
                      aria-label="Close outline"
                    >
                      <PanelLeft className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent side="right">Hide outline</TooltipContent>
              </Tooltip>
            </div>
          ) : null}
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="shrink-0 lg:hidden"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open document outline"
              >
                <PanelLeft className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="bottom">Document outline</TooltipContent>
        </Tooltip>
        <nav
          className="flex min-w-0 flex-1 items-center gap-1.5 text-sm"
          aria-label="Breadcrumb"
        >
          <Link
            href="/dashboard/projects"
            className="shrink-0 text-muted-foreground hover:text-foreground hover:underline"
          >
            My Projects
          </Link>
          <ChevronRight
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">
            {projectTitle}
          </h1>
        </nav>
        {readOnly && (
          <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
            Read only
          </Badge>
        )}
        <SaveStatus
          state={saveState}
          onRetry={() => activeId && loadSection(activeId)}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openRailTab("review")}
              >
                <Eye className="size-3.5" />
                <span className="hidden md:inline">Preview</span>
              </Button>
            }
          />
          <TooltipContent side="bottom">
            Review document and check formatting
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openRailTab("export")}
              >
                <Download className="size-3.5" />
                <span className="hidden md:inline">Export</span>
              </Button>
            }
          />
          <TooltipContent side="bottom">Export to PDF or DOCX</TooltipContent>
        </Tooltip>
        {!rightOpen && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="hidden shrink-0 lg:inline-flex"
                  onClick={() => {
                    setRightTab("assistant");
                    setRightOpen(true);
                  }}
                  aria-label="Ask Cevo"
                >
                  <Sparkles className="size-3.5" />
                  <span>Ask Cevo</span>
                </Button>
              }
            />
            <TooltipContent side="bottom">Open Cevo assistant</TooltipContent>
          </Tooltip>
        )}
        {!mobileRailOpen && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="shrink-0 lg:hidden"
                  onClick={() => {
                    setRightTab("assistant");
                    setMobileRailOpen(true);
                  }}
                  aria-label="Ask Cevo"
                >
                  <Sparkles className="size-4" />
                </Button>
              }
            />
            <TooltipContent side="bottom">Open Cevo assistant</TooltipContent>
          </Tooltip>
        )}
        <Avatar className="size-7 shrink-0">
          <AvatarFallback className="text-[11px]">{userInitial}</AvatarFallback>
        </Avatar>
      </header>

      {conflict && (
        <ConflictBanner
          onKeepMine={async () => {
            if (!sectionIdRef.current || !draft) return;
            const res = await fetch(
              `/api/projects/${projectId}/sections/${sectionIdRef.current}`,
              { cache: "no-store" },
            );
            const data = await res.json();
            versionRef.current = data.section.version;
            await persist(
              sectionIdRef.current,
              draft,
              data.section.version,
              true,
            );
          }}
          onLoadTheirs={async () => {
            if (!sectionIdRef.current) return;
            const res = await fetch(
              `/api/projects/${projectId}/sections/${sectionIdRef.current}`,
              { cache: "no-store" },
            );
            const data = await res.json();
            const theirs = data.section as SectionPayload;
            setSectionCache((current) => ({
              ...current,
              [theirs.id]: theirs,
            }));
            setSection(theirs);
            setDraft(theirs.content);
            setLiveWords(theirs.wordCount);
            versionRef.current = theirs.version;
            clearDraft(sectionIdRef.current);
            setConflict(null);
            setSaveState("saved");
          }}
        />
      )}
      {uploadNotice && (
        <output className="shrink-0 border-b bg-amber-500/10 px-3 py-1.5 text-xs">
          {uploadNotice}
        </output>
      )}

      {/* Panels row */}
      <div className="flex min-h-0 flex-1">
        {/* Desktop panels — fixed widths, no JS layout */}
        <div className="hidden min-h-0 lg:flex">
          {leftOpen ? (
            <aside
              className="flex w-72 shrink-0 flex-col gap-2 overflow-hidden border-r bg-card p-2"
              aria-label="Document outline"
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[13px] font-semibold">Document Outline</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setLeftOpen(false)}
                  aria-label="Close outline"
                >
                  <PanelLeft className="size-3.5" />
                </Button>
              </div>
              <Separator />
              <div className="min-h-0 flex-1 overflow-y-auto">
                {outlineBody}
              </div>
              {!readOnly && (
                <div className="shrink-0 border-t pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-primary hover:text-primary"
                    onClick={() => handleAdd(null)}
                  >
                    <Plus className="size-4" /> Add Section
                  </Button>
                </div>
              )}
            </aside>
          ) : (
            <div className="flex shrink-0 items-start justify-center border-r bg-card py-2">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setLeftOpen(true)}
                      aria-label="Show document outline"
                    >
                      <PanelLeft className="size-3.5" />
                    </Button>
                  }
                />
                <TooltipContent side="right">Show outline</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>

        <main
          className="flex min-w-0 flex-1 flex-col bg-muted/40"
          aria-label="Editor"
        >
          {loadingSection ? (
            <div className="flex flex-1 flex-col gap-3 p-6">
              <Skeleton className="mx-auto h-8 w-1/3" />
              <Skeleton className="mx-auto h-4 w-1/4" />
              <Skeleton className="mx-auto h-64 w-full max-w-3xl" />
            </div>
          ) : !activeId ? (
            <div className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-8">
              <div className="flex w-full max-w-md flex-col items-center gap-2 rounded-lg border bg-card p-8 text-center shadow-sm">
                <span className="flex size-11 items-center justify-center rounded-full bg-primary/10">
                  <FileText className="size-5 text-primary" />
                </span>
                <h2 className="text-base font-semibold">No chapter open</h2>
                <p className="text-sm text-muted-foreground">
                  Select a chapter on the left, or create one to begin writing.
                </p>
                {!readOnly && (
                  <Button
                    type="button"
                    className="mt-1"
                    onClick={() => handleAdd(null)}
                  >
                    <Plus className="size-4" /> Create chapter
                  </Button>
                )}
              </div>
            </div>
          ) : documentSurface.length > 0 ? (
            <div className="ws-paper-scroll min-h-0 flex-1 overflow-y-auto pb-16">
              {documentSurface}
            </div>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              Preparing canvas…
            </p>
          )}
        </main>

        {rightOpen ? (
          <aside
            className="hidden w-[340px] shrink-0 flex-col overflow-hidden border-l bg-card lg:flex"
            aria-label="Assistant panel"
          >
            <div className="flex items-center gap-1 border-b px-3 py-2">
              {rightTab !== "assistant" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setRightTab("assistant")}
                  aria-label="Back to assistant"
                  title="Back to assistant"
                >
                  <ChevronRight className="size-4 rotate-180" />
                </Button>
              )}
              <span className="flex items-center gap-1.5 truncate text-[13px] font-semibold">
                {rightTab === "assistant" && (
                  <Sparkles className="size-4 text-primary" />
                )}
                {rightTab === "assistant"
                  ? "Cevo Assistant"
                  : RIGHT_TABS.find((t) => t.id === rightTab)?.label}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="ml-auto"
                onClick={() => setRightOpen(false)}
                aria-label="Close assistant"
                title="Close assistant"
              >
                <X className="size-4" />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{railBody}</div>
          </aside>
        ) : null}
      </div>

      {/* Mobile sheets */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-80 p-0">
          <SheetHeader className="border-b p-3 pb-2">
            <SheetTitle className="text-sm">Document Outline</SheetTitle>
          </SheetHeader>
          <div className="h-full overflow-y-auto p-2">{outlineBody}</div>
          {!readOnly && (
            <div className="shrink-0 border-t p-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start text-primary hover:text-primary"
                onClick={() => handleAdd(null)}
              >
                <Plus className="size-4" /> Add Section
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
      <Sheet open={mobileRailOpen} onOpenChange={setMobileRailOpen}>
        <SheetContent side="right" className="w-85 p-0 sm:max-w-sm">
          <SheetHeader className="border-b p-3 pb-2">
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <Sparkles className="size-4 text-primary" />
              {rightTab === "assistant" ? "Cevo Assistant" : "Assistant"}
            </SheetTitle>
          </SheetHeader>
          <div className="h-full overflow-y-auto pb-16">{railBody}</div>
        </SheetContent>
      </Sheet>
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="flex max-h-[min(88vh,760px)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-6 py-5 pr-14">
            <DialogTitle className="text-lg">Export your document</DialogTitle>
            <DialogDescription>
              Choose a format and track the export while it is prepared in the
              background.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <ExportTab projectId={projectId} readOnly={readOnly} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
