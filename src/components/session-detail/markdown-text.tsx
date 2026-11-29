"use client";

import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Element, ElementContent, Root, RootContent, Text } from "hast";

interface HighlightOptions {
  /** Find query (empty = no highlighting). */
  query: string;
  /** 0-based index of the "current" match within this block, or null. */
  current: number | null;
  /** The raw markdown source, used for the plain-text fallback. */
  raw: string;
  /** Number of matches the find bar counted in the raw source. */
  expectedCount: number;
}

const MARK_CLASS = "rounded-sm bg-amber-300/30 px-0.5 text-foreground";
const MARK_CURRENT_CLASS = "rounded-sm bg-amber-300 px-0.5 text-black ring-2 ring-amber-200";

function splitWithMarks(
  value: string,
  query: string,
  current: number | null,
  counter: { n: number },
): ElementContent[] {
  const lower = value.toLowerCase();
  const lq = query.toLowerCase();
  const out: ElementContent[] = [];
  let i = 0;
  while (i <= value.length) {
    const idx = lower.indexOf(lq, i);
    if (idx === -1) {
      if (i < value.length) out.push({ type: "text", value: value.slice(i) });
      break;
    }
    if (idx > i) out.push({ type: "text", value: value.slice(i, idx) });
    const isCurrent = current === counter.n;
    out.push({
      type: "element",
      tagName: "mark",
      properties: {
        className: [isCurrent ? MARK_CURRENT_CLASS : MARK_CLASS],
        ...(isCurrent ? { dataFindCurrent: "true" } : {}),
      },
      children: [{ type: "text", value: value.slice(idx, idx + query.length) }],
    });
    counter.n += 1;
    i = idx + query.length;
  }
  return out;
}

function countIn(value: string, lq: string): number {
  const lower = value.toLowerCase();
  let n = 0;
  let i = 0;
  while ((i = lower.indexOf(lq, i)) !== -1) {
    n += 1;
    i += lq.length;
  }
  return n;
}

type Parent = Root | Element;

function forEachText(node: Parent, fn: (t: Text, parent: Parent, index: number) => void) {
  // Iterate over a snapshot since fn may not mutate; replacements happen after.
  node.children.forEach((child, index) => {
    if (child.type === "text") fn(child, node, index);
    else if (child.type === "element") forEachText(child, fn);
  });
}

/**
 * Rehype plugin that wraps find-in-transcript matches in <mark> elements.
 *
 * The find bar counts matches against the *raw* markdown source. Rendering can
 * change that count (e.g. a match spanning `**bold**` markers, or text inside a
 * link URL). When the rendered count doesn't line up, we fall back to rendering
 * this block as plain text so the current-match index stays correct.
 */
function rehypeFindHighlight(opts: HighlightOptions) {
  return (tree: Root) => {
    const { query, current, raw, expectedCount } = opts;
    if (!query) return;
    const lq = query.toLowerCase();

    let rendered = 0;
    forEachText(tree, (t) => {
      rendered += countIn(t.value, lq);
    });

    const counter = { n: 0 };
    if (rendered !== expectedCount) {
      tree.children = [
        {
          type: "element",
          tagName: "div",
          properties: { className: ["whitespace-pre-wrap"] },
          children: splitWithMarks(raw, query, current, counter),
        },
      ];
      return;
    }

    const replacements: Array<{ parent: Parent; index: number; nodes: ElementContent[] }> = [];
    forEachText(tree, (t, parent, index) => {
      if (!t.value.toLowerCase().includes(lq)) return;
      replacements.push({ parent, index, nodes: splitWithMarks(t.value, query, current, counter) });
    });
    // Apply back-to-front so indices within the same parent stay valid.
    for (let r = replacements.length - 1; r >= 0; r--) {
      const { parent, index, nodes } = replacements[r];
      (parent.children as RootContent[]).splice(index, 1, ...nodes);
    }
  };
}

const COMPONENTS: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

interface Props {
  text: string;
  query: string;
  current: number | null;
  expectedCount: number;
}

export const MarkdownText = memo(function MarkdownText({
  text,
  query,
  current,
  expectedCount,
}: Props) {
  return (
    <div className="transcript-markdown break-words text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeFindHighlight, { query, current, raw: text, expectedCount }]]}
        components={COMPONENTS}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
