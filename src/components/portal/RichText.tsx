import React from "react";

/**
 * Text typed or pasted in the CRM. Understands the simple marks people paste
 * from chat and documents: # headings, **bold**, - lists, 1. lists and ---.
 * Everything else is shown exactly as written (never as HTML).
 */

const HEADING = /^\s*(#{1,6})\s+(.+?)\s*#*\s*$/;
const BULLET = /^\s*(?:[-*•▪●]|\u2013)\s+(.+)$/;
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.+)$/;
const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;

function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|__[^_]+__)/g).map((part, i) => {
    const bold = part.match(/^(?:\*\*([^*]+)\*\*|__([^_]+)__)$/);
    // a mark without its partner is a leftover, not content
    return bold ? <strong key={i} className="font-semibold">{(bold[1] ?? bold[2]).trim()}</strong> : part.replace(/\*\*/g, "");
  });
}

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "ul" | "ol"; items: string[]; start?: number }
  | { kind: "p"; text: string }
  | { kind: "rule" };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let open = false; // the last block still takes lines
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const last = blocks[blocks.length - 1];
    let m: RegExpMatchArray | null;
    if (!line.trim()) open = false;
    else if (RULE.test(line)) {
      blocks.push({ kind: "rule" });
      open = false;
    } else if ((m = line.match(HEADING))) {
      blocks.push({ kind: "heading", level: m[1].length, text: m[2] });
      open = false;
    } else if ((m = line.match(BULLET))) {
      if (last?.kind === "ul") last.items.push(m[1]);
      else blocks.push({ kind: "ul", items: [m[1]] });
      open = false;
    } else if ((m = line.match(NUMBERED))) {
      if (last?.kind === "ol") last.items.push(m[2]);
      else blocks.push({ kind: "ol", items: [m[2]], start: Number(m[1]) });
      open = false;
    } else if (open && last?.kind === "p") last.text += `\n${line}`;
    else {
      blocks.push({ kind: "p", text: line });
      open = true;
    }
  }
  return blocks;
}

/** The same text without the marks, for search engines and previews. */
export function plainText(text: string | undefined): string {
  return (text || "")
    .split(/\r?\n/)
    .filter((line) => !RULE.test(line))
    .map((line) => line.replace(/^\s*#{1,6}\s+/, "").replace(/\*\*|__/g, "").trim())
    .filter(Boolean)
    .join(" ");
}

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`space-y-4 break-words ${className}`}>
      {parse(text).map((block, i) => {
        switch (block.kind) {
          case "heading":
            return (
              <h3
                key={i}
                className={`font-semibold leading-snug tracking-tight ${block.level === 1 ? "text-[1.45em]" : block.level === 2 ? "text-[1.25em]" : "text-[1.1em]"}`}
              >
                {inline(block.text)}
              </h3>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-5 text-left">
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} start={block.start} className="list-decimal space-y-1.5 pl-5 text-left">
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ol>
            );
          case "rule":
            return <hr key={i} className="border-current opacity-15" />;
          default:
            return (
              <p key={i} className="whitespace-pre-line">
                {inline(block.text)}
              </p>
            );
        }
      })}
    </div>
  );
}
