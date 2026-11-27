import { describe, expect, it } from "vitest";
import { buildTree, groupTreeForOutline } from "./workspace-shared";

const rows = [
  {
    id: "t",
    parentId: null,
    orderIndex: 0,
    title: "Title Page",
    isCompleted: false,
    wordCount: 12,
  },
  {
    id: "a",
    parentId: null,
    orderIndex: 1,
    title: "Abstract",
    isCompleted: false,
    wordCount: 120,
  },
  {
    id: "c1",
    parentId: null,
    orderIndex: 2,
    title: "1. Introduction",
    isCompleted: false,
    wordCount: 300,
  },
  {
    id: "c2",
    parentId: null,
    orderIndex: 3,
    title: "2. Literature Review",
    isCompleted: true,
    wordCount: 500,
  },
  {
    id: "r",
    parentId: null,
    orderIndex: 4,
    title: "References",
    isCompleted: false,
    wordCount: 40,
  },
  {
    id: "ap",
    parentId: null,
    orderIndex: 5,
    title: "Appendices",
    isCompleted: false,
    wordCount: 0,
  },
  {
    id: "odd",
    parentId: null,
    orderIndex: 6,
    title: "Field Notes Misc",
    isCompleted: false,
    wordCount: 10,
  },
];

describe("groupTreeForOutline", () => {
  it("groups preliminary, chapters, references and appendices", () => {
    const groups = groupTreeForOutline(buildTree(rows));
    const byId = new Map(groups.map((g) => [g.id, g.nodes.map((n) => n.id)]));
    expect(byId.get("preliminary")).toEqual(["t", "a"]);
    expect(byId.get("chapters")).toEqual(["c1", "c2", "odd"]);
    expect(byId.get("references")).toEqual(["r"]);
    expect(byId.get("appendices")).toEqual(["ap"]);
  });

  it("never drops unmatched titles — they fall back to chapters", () => {
    const groups = groupTreeForOutline(
      buildTree([
        {
          id: "x",
          parentId: null,
          orderIndex: 0,
          title: "Something Weird",
          isCompleted: false,
          wordCount: 1,
        },
      ]),
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.id).toBe("chapters");
  });

  it("omits empty preliminary/references/appendices groups", () => {
    const groups = groupTreeForOutline(
      buildTree([
        {
          id: "c",
          parentId: null,
          orderIndex: 0,
          title: "Introduction",
          isCompleted: false,
          wordCount: 5,
        },
      ]),
    );
    expect(groups.map((g) => g.id)).toEqual(["chapters"]);
  });
});
