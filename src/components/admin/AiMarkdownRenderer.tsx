import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  language: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="my-2.5 rounded-xl border border-[#1F1A16]/12 bg-[#1F1A16] text-[#FFFDF8] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#2A231E] border-b border-white/10 text-[11px] text-[#F3EBDD]/80">
        <span className="font-mono uppercase tracking-wider text-[10px]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F3EBDD] hover:text-white transition cursor-pointer"
          aria-label="Copy code snippet"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12px] leading-relaxed font-mono text-[#FFFDF8]/95">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  const tokens = text.split(pattern);

  return tokens.map((token, idx) => {
    if (!token) return null;

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 3) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#F3EBDD] text-[#7A4E2D] font-mono text-[12px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    if (token.startsWith('**') && token.endsWith('**') && token.length >= 5) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1A16]">
          {token.slice(2, -2)}
        </strong>
      );
    }

    if (token.startsWith('~~') && token.endsWith('~~') && token.length >= 5) {
      return (
        <del key={idx} className="text-[#6B5E52] line-through">
          {token.slice(2, -2)}
        </del>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length >= 3) {
      return (
        <em key={idx} className="italic text-[#1F1A16]/90">
          {token.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const label = linkMatch[1];
      const href = linkMatch[2].trim();
      if (isSafeHttpUrl(href)) {
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#7A4E2D] underline underline-offset-2 hover:text-[#633D21] font-medium"
          >
            {label}
          </a>
        );
      }
      return <React.Fragment key={idx}>{label}</React.Fragment>;
    }

    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderTextBlocks(blockText: string, keyPrefix: string): React.ReactNode[] {
  const lines = blockText.split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      nodes.push(
        <hr key={`${keyPrefix}-hr-${i}`} className="my-3 border-[#1F1A16]/10" />
      );
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInlineMarkdown(headingMatch[2]);
      const cls =
        level === 1
          ? 'text-base sm:text-[17px] font-bold text-[#1F1A16] mt-3 mb-1'
          : level === 2
          ? 'text-[15px] font-bold text-[#1F1A16] mt-2.5 mb-1'
          : 'text-[14px] font-semibold text-[#7A4E2D] mt-2 mb-0.5';
      nodes.push(
        <div key={`${keyPrefix}-h-${i}`} className={cls}>
          {content}
        </div>
      );
      i += 1;
      continue;
    }

    // Blockquote lines
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      nodes.push(
        <div
          key={`${keyPrefix}-q-${i}`}
          className="my-2 rounded-xl border border-[#7A4E2D]/15 bg-[#F3EBDD]/45 px-3.5 py-2.5 text-[13.5px] text-[#1F1A16]/90 space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx} className="leading-[1.65]">
              {renderInlineMarkdown(ql)}
            </p>
          ))}
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      nodes.push(
        <ul key={`${keyPrefix}-ul-${i}`} className="my-1.5 space-y-1.5 pl-1">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 leading-[1.7]">
              <span
                aria-hidden="true"
                className="mt-[9px] h-1.5 w-1.5 rounded-full bg-[#7A4E2D] shrink-0"
              />
              <span className="min-w-0 flex-1">{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ num: string; body: string }> = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const m = lines[i].trim().match(/^(\d+)\.\s+(.*)$/);
        if (m) {
          items.push({ num: m[1], body: m[2] });
        }
        i += 1;
      }
      nodes.push(
        <ol key={`${keyPrefix}-ol-${i}`} className="my-1.5 space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-[1.7]">
              <span className="font-semibold text-[#7A4E2D] tabular-nums shrink-0 min-w-[1.25rem]">
                {item.num}.
              </span>
              <span className="min-w-0 flex-1">{renderInlineMarkdown(item.body)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (preserve intentional single line breaks inside consecutive text lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trimEnd());
      i += 1;
    }

    nodes.push(
      <p key={`${keyPrefix}-p-${i}`} className="leading-[1.72] break-words">
        {paraLines.map((pl, pIdx) => (
          <React.Fragment key={pIdx}>
            {pIdx > 0 && <br />}
            {renderInlineMarkdown(pl)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return nodes;
}

export const AiMarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const normalized = (content || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return null;

  // Split out fenced code blocks ```lang ... ```
  const segments = normalized.split(/(```[\w-]*\n[\s\S]*?```|```[\s\S]*?```)/g);

  return (
    <div
      className="space-y-2 text-[14px] text-[#1F1A16] break-words"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      {segments.map((seg, idx) => {
        if (!seg) return null;
        if (seg.startsWith('```') && seg.endsWith('```') && seg.length >= 6) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang =
            firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline >= 0
              ? inner.slice(firstNewline + 1).replace(/\n$/, '')
              : inner.trim();
          return <CodeBlock key={`cb-${idx}`} language={lang} code={code} />;
        }
        return (
          <React.Fragment key={`txt-${idx}`}>
            {renderTextBlocks(seg, `seg-${idx}`)}
          </React.Fragment>
        );
      })}
    </div>
  );
};
