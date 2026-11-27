export type WorkspaceTreeNode = {
  id: string;
  parentId: string | null;
  orderIndex: number;
  title: string;
  isCompleted: boolean;
  wordCount: number;
  children: WorkspaceTreeNode[];
  descendantCount: number;
};

export function slugifyTitle(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return base || "untitled-chapter";
}

export function countWordsFromText(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1 && words[0] === "") return 0;
  return words.length;
}

function textFromTiptapNode(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as Record<string, unknown>;
  if (typeof n["text"] === "string") return n["text"] as string;
  const content = n["content"];
  if (Array.isArray(content)) {
    return content.map(textFromTiptapNode).join(" ");
  }
  return "";
}

export function countWordsFromTiptap(content: unknown): number {
  if (!content) return 0;
  const text = textFromTiptapNode(content);
  return countWordsFromText(text);
}

export function extractHeadings(
  content: unknown,
): { level: number; text: string }[] {
  const out: { level: number; text: string }[] = [];
  function walk(node: unknown) {
    if (!node || typeof node !== "object") return;
    const n = node as Record<string, unknown>;
    if (
      n["type"] === "heading" &&
      typeof n["attrs"] === "object" &&
      n["attrs"] !== null
    ) {
      const level = Number(
        (n["attrs"] as Record<string, unknown>)["level"] ?? 1,
      );
      const text = textFromTiptapNode(n).trim();
      if (text) out.push({ level: Math.min(3, Math.max(1, level)), text });
    }
    const children = n["content"];
    if (Array.isArray(children)) {
      for (const c of children) walk(c);
    }
  }
  walk(content);
  return out.slice(0, 100);
}

export function buildTree(
  rows: {
    id: string;
    parentId: string | null;
    orderIndex: number;
    title: string;
    isCompleted: boolean;
    wordCount: number;
  }[],
): WorkspaceTreeNode[] {
  const byId = new Map<string, WorkspaceTreeNode>();
  for (const r of rows) {
    byId.set(r.id, {
      id: r.id,
      parentId: r.parentId,
      orderIndex: r.orderIndex,
      title: r.title,
      isCompleted: r.isCompleted,
      wordCount: r.wordCount,
      children: [],
      descendantCount: 0,
    });
  }
  const roots: WorkspaceTreeNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }
  function sortAndCount(node: WorkspaceTreeNode): number {
    node.children.sort((a, b) => a.orderIndex - b.orderIndex);
    let count = 0;
    for (const child of node.children) {
      count += 1 + sortAndCount(child);
    }
    node.descendantCount = count;
    return count;
  }
  roots.sort((a, b) => a.orderIndex - b.orderIndex);
  for (const r of roots) sortAndCount(r);
  return roots;
}

export type OutlineGroupId =
  | "preliminary"
  | "chapters"
  | "references"
  | "appendices";

export type OutlineGroup = {
  id: OutlineGroupId;
  label: string;
  nodes: WorkspaceTreeNode[];
};

const PRELIMINARY_PATTERNS = [
  /title\s*page/i,
  /declaration/i,
  /acknowledgement/i,
  /acknowledgment/i,
  /dedication/i,
  /abstract/i,
  /table\s*of\s*contents/i,
  /list\s*of\s*(figures|tables|abbreviations|acronyms)/i,
  /certification/i,
];

const REFERENCES_PATTERNS = [/references?/i, /bibliography/i, /works\s*cited/i];
const APPENDICES_PATTERNS = [/appendi(x|ces)/i, /annex/i];

function groupIdForTitle(title: string): OutlineGroupId {
  const t = title.trim();
  if (PRELIMINARY_PATTERNS.some((re) => re.test(t))) return "preliminary";
  if (REFERENCES_PATTERNS.some((re) => re.test(t))) return "references";
  if (APPENDICES_PATTERNS.some((re) => re.test(t))) return "appendices";
  return "chapters";
}

/**
 * Group a section tree into the Document Outline groups shown in the
 * workspace rail: Preliminary Pages / Chapters / References / Appendices.
 * Heuristic only (title matching); anything unmatched stays in Chapters so
 * nothing ever disappears from the outline.
 */
export function groupTreeForOutline(tree: WorkspaceTreeNode[]): OutlineGroup[] {
  const groups: OutlineGroup[] = [
    { id: "preliminary", label: "Preliminary Pages", nodes: [] },
    { id: "chapters", label: "Chapters", nodes: [] },
    { id: "references", label: "References", nodes: [] },
    { id: "appendices", label: "Appendices", nodes: [] },
  ];
  const byId = new Map<OutlineGroupId, OutlineGroup>(
    groups.map((g) => [g.id, g]),
  );
  for (const node of tree) {
    byId.get(groupIdForTitle(node.title))?.nodes.push(node);
  }
  return groups.filter((g) => g.id === "chapters" || g.nodes.length > 0);
}
