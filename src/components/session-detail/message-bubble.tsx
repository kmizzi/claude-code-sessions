"use client";

import { cn } from "@/lib/utils";
import { ToolUseBlock, ToolResultBlock } from "./tool-block";
import { MarkdownText } from "./markdown-text";
import type { JsonlLine, ViewFilters } from "@/lib/types";
import { classifyAuthor, isAuthorTextVisible, type AuthorKind } from "@/lib/message-author";
import {
  Bot,
  User,
  Terminal,
  TerminalSquare,
  Zap,
  SlashSquare,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

/** Author kinds whose text is markdown-formatted by Claude. */
const MARKDOWN_AUTHORS: ReadonlySet<AuthorKind> = new Set<AuthorKind>([
  "assistant-final",
  "assistant-intermediate",
  "compact-summary",
]);

function iconForAuthor(kind: AuthorKind): LucideIcon {
  switch (kind) {
    case "human":
      return User;
    case "assistant-final":
    case "assistant-intermediate":
      return Bot;
    case "compact-summary":
      return ScrollText;
    case "task-notification":
      return Zap;
    case "slash-command":
      return SlashSquare;
    case "command-output":
      return TerminalSquare;
    default:
      return Terminal;
  }
}

const TONE_CLASSES: Record<AuthorKind, string> = {
  human:
    "border-[hsl(var(--brand)/0.3)] bg-[hsl(var(--brand)/0.1)] text-[hsl(var(--brand))]",
  "assistant-final": "border-sky-500/40 bg-sky-500/15 text-sky-400",
  "assistant-intermediate": "border-sky-500/20 bg-sky-500/5 text-sky-400/70",
  "compact-summary": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  "task-notification": "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "slash-command": "border-violet-500/30 bg-violet-500/10 text-violet-300",
  "command-output": "border-border/60 bg-muted/40 text-muted-foreground",
  system: "border-border/60 bg-muted/40 text-muted-foreground",
};

interface Props {
  line: JsonlLine;
  filters: ViewFilters;
  /**
   * Active find-in-transcript state for this bubble. `query` is the search
   * string (may be empty when find is closed). `currentOccurrenceInLine` is
   * the 0-based index of the match that should be styled as the "current"
   * one — null means this bubble has no current match (just plain
   * highlights). The index counts occurrences across all of this line's
   * text blocks combined.
   */
  highlight?: {
    query: string;
    currentOccurrenceInLine: number | null;
  };
}

type ContentBlock = {
  type?: string;
  text?: string;
  name?: string;
  input?: unknown;
  content?: unknown;
  is_error?: boolean;
  tool_use_id?: string;
};

function normalizeContent(content: unknown): ContentBlock[] {
  if (!content) return [];
  if (typeof content === "string") return [{ type: "text", text: content }];
  if (Array.isArray(content)) return content as ContentBlock[];
  return [];
}

function renderHighlightedText(
  text: string,
  query: string,
  currentLocalOccurrence: number | null,
): React.ReactNode {
  if (!query) return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  let occ = 0;
  while (i <= text.length) {
    const idx = lowerText.indexOf(lowerQuery, i);
    if (idx === -1) {
      if (i < text.length) parts.push(text.slice(i));
      break;
    }
    if (idx > i) parts.push(text.slice(i, idx));
    const isCurrent = currentLocalOccurrence === occ;
    parts.push(
      <mark
        key={`m-${idx}`}
        data-find-current={isCurrent ? "true" : undefined}
        className={
          isCurrent
            ? "rounded-sm bg-amber-300 px-0.5 text-black ring-2 ring-amber-200"
            : "rounded-sm bg-amber-300/30 px-0.5 text-foreground"
        }
      >
        {text.slice(idx, idx + query.length)}
      </mark>,
    );
    i = idx + query.length;
    occ += 1;
  }
  return parts;
}

function countOccurrences(text: string, query: string): number {
  if (!query) return 0;
  const lower = text.toLowerCase();
  const lq = query.toLowerCase();
  let n = 0;
  let i = 0;
  while ((i = lower.indexOf(lq, i)) !== -1) {
    n += 1;
    i += lq.length;
  }
  return n;
}

export function MessageBubble({ line, filters, highlight }: Props) {
  const author = classifyAuthor(line);
  const textVisible = isAuthorTextVisible(author.kind, filters);

  const allBlocks = normalizeContent(line.message?.content);
  if (allBlocks.length === 0) return null;

  // Apply filters to decide which blocks actually render.
  const blocks = allBlocks.filter((b) => {
    if (!b || typeof b !== "object") return false;
    if (b.type === "text") return textVisible;
    if (b.type === "tool_use") return filters.showToolUses;
    if (b.type === "tool_result") return filters.showToolResults;
    return false;
  });

  if (blocks.length === 0) return null;

  const hasOnlyToolResults =
    author.kind === "human" && blocks.every((b) => b?.type === "tool_result");

  const timestamp =
    filters.showTimestamps && line.timestamp
      ? new Date(line.timestamp).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : "";

  const useMarkdown = filters.renderMarkdown && MARKDOWN_AUTHORS.has(author.kind);

  const Icon = iconForAuthor(author.kind);
  const roleLabel = author.detail ? `${author.label} · ${author.detail}` : author.label;

  return (
    <div
      className={cn(
        "group relative flex gap-3 py-4",
        hasOnlyToolResults && "opacity-70",
      )}
    >
      <div
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
          TONE_CLASSES[author.kind],
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-baseline gap-2">
          <span className="text-sm font-semibold text-foreground">
            {roleLabel}
          </span>
          {author.kind === "assistant-final" && (
            <span
              className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[11px] text-sky-400"
              title="Terminal reply — Claude ended its turn here"
            >
              final
            </span>
          )}
          {line.isSidechain && (
            <span className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              sidechain
            </span>
          )}
          {timestamp && (
            <span className="font-mono text-[11px] text-muted-foreground">
              {timestamp}
            </span>
          )}
        </div>
        <div className="space-y-1.5 text-[15px] leading-relaxed">
          {(() => {
            // Walk text blocks once to figure out which one (if any) contains
            // the "current" find match. We track running occurrence count so
            // each block can render its own slice of highlights with the right
            // local "current" index.
            const q = highlight?.query ?? "";
            const target = highlight?.currentOccurrenceInLine ?? null;
            let runningOcc = 0;
            return blocks.map((block, i) => {
              if (!block || typeof block !== "object") return null;
              if (block.type === "text" && block.text) {
                const text = block.text;
                let body: React.ReactNode = text;
                let blockCount = 0;
                let localCurrent: number | null = null;
                if (q) {
                  blockCount = countOccurrences(text, q);
                  localCurrent =
                    target != null &&
                    target >= runningOcc &&
                    target < runningOcc + blockCount
                      ? target - runningOcc
                      : null;
                  runningOcc += blockCount;
                }
                if (useMarkdown) {
                  return (
                    <MarkdownText
                      key={i}
                      text={text}
                      query={q}
                      current={localCurrent}
                      expectedCount={blockCount}
                    />
                  );
                }
                if (q) body = renderHighlightedText(text, q, localCurrent);
                return (
                  <div
                    key={i}
                    className="whitespace-pre-wrap break-words text-foreground/90"
                  >
                    {body}
                  </div>
                );
              }
              if (block.type === "tool_use") {
                return (
                  <ToolUseBlock
                    key={i}
                    name={block.name ?? "tool"}
                    input={block.input}
                    defaultOpen={filters.expandTools}
                  />
                );
              }
              if (block.type === "tool_result") {
                return (
                  <ToolResultBlock
                    key={i}
                    content={block.content}
                    isError={block.is_error}
                    defaultOpen={filters.expandTools}
                  />
                );
              }
              return null;
            });
          })()}
        </div>
      </div>
    </div>
  );
}
