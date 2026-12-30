import { afterEach, expect, it, vi } from "vitest";
import { allowsTextSelection, bindIosSelection } from "../../src/ui/touchSelection";

class TextNode extends EventTarget {
  constructor(readonly parentElement: Surface | null = null) { super(); }
}
class Surface extends TextNode {
  constructor(private tag: string) { super(); }
  closest(query: string) { return query.split(", ").includes(this.tag) ? this : null; }
  allowed(type: string) { return this.dispatchEvent(new Event(type, { cancelable: true })); }
}
class Canvas extends Surface {}

function bind(node: Surface, ios = true) {
  vi.stubGlobal("Node", TextNode);
  vi.stubGlobal("Element", Surface);
  vi.stubGlobal("HTMLCanvasElement", Canvas);
  vi.stubGlobal("document", { documentElement: { hasAttribute: (key: string) => ios && key === "data-ios" } });
  bindIosSelection(node as unknown as HTMLElement);
}
afterEach(() => vi.unstubAllGlobals());

it("keeps iOS text selection and copy on editable fields and saved seeds", () => {
  for (const tag of ["input", "textarea", "select", "code", "pre", "button", "img"]) {
    const node = new Surface(tag);
    bind(node);
    const editable = tag !== "button" && tag !== "img";
    expect(allowsTextSelection(new TextNode(node))).toBe(editable);
    expect(node.allowed("selectstart")).toBe(editable);
    expect(node.allowed("dragstart")).toBe(editable);
    expect(node.allowed("touchstart")).toBe(true);
    expect(node.allowed("touchmove")).toBe(true);
  }
});

it("only cancels native movement over the iOS board and preserves pointer gestures", () => {
  const board = new Canvas(".game-scene");
  const icon = new Canvas(".hud-order-art");
  const desktop = new Canvas(".game-scene");
  for (const node of [board, icon, desktop]) {
    bind(node, node !== desktop);
    expect(node.allowed("touchstart")).toBe(true);
    expect(node.allowed("touchmove")).toBe(node !== board);
    expect(node.allowed("selectstart")).toBe(node === desktop);
    expect(node.allowed("pointermove")).toBe(true);
    expect(node.allowed("pointerup")).toBe(true);
    expect(node.allowed("touchend")).toBe(true);
  }
});
