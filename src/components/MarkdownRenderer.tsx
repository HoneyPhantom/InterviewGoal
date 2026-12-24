"use client";

import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

function sanitizeCurrencyDollars(markdown: string): string {
  // Split out fenced code blocks, inline code, and $$...$$ display math so we only
  // escape standalone currency amounts like "$10", "$87.36", or "($0)".
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`|\$\$[\s\S]*?\$\$)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg;
      return seg.replace(
        /(^|[^\w\\$])\$(\d[\d,]*(?:\.\d+)?)(?=(?:\s|$|[,.;:!?)\]}])(?!\s*[+\-*/=<>^\\]))/g,
        "$1\\$$2"
      );
    })
    .join("");
}

export function MarkdownRenderer({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const normalized = sanitizeCurrencyDollars(content || "");
  return (
    <div className={`prose-exam ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeHighlight, rehypeKatex]}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
