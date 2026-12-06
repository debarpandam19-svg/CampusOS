"use client";

import type { ReactNode } from "react";

function renderInlineSegments(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function FormattedResponse({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);

  return (
    <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1.5" />;
        }

        if (/^#{1,3}\s+/.test(line)) {
          const heading = line.replace(/^#{1,3}\s+/, "");
          return (
            <h4
              key={idx}
              className="pt-2 text-sm font-bold tracking-tight text-foreground first:pt-0"
            >
              {renderInlineSegments(heading)}
            </h4>
          );
        }

        if (/^[-*•]\s+/.test(line)) {
          const content = line.replace(/^[-*•]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-pastel-pink-border" />
              <p className="min-w-0 flex-1">{renderInlineSegments(content)}</p>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
                {numberedMatch[1]}
              </span>
              <p className="min-w-0 flex-1">
                {renderInlineSegments(numberedMatch[2])}
              </p>
            </div>
          );
        }

        return <p key={idx}>{renderInlineSegments(line)}</p>;
      })}
    </div>
  );
}
