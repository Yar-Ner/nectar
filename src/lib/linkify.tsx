import React from "react";

const URL_RE = /(https?:\/\/[^\s<]+[^.,;:!?\s])|((?:www\.)[^\s<]+[^.,;:!?\s])/gi;

/** Turn plain text URLs into real <a> tags (safe: text only, no HTML inject). */
export function LinkifiedText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  if (!text) return null;
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(URL_RE);
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      nodes.push(text.slice(last, m.index));
    }
    const raw = m[0];
    const href = raw.startsWith("http") ? raw : `https://${raw}`;
    nodes.push(
      <a
        key={`${m.index}-${raw}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline"
        onClick={(e) => e.stopPropagation()}
      >
        {raw}
      </a>
    );
    last = m.index + raw.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <span className={`rich-text ${className || ""}`}>{nodes}</span>;
}
