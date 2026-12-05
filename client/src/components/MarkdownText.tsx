import React, { useState } from 'react';

interface Props {
  text: string;
}

function renderInline(line: string): React.ReactNode[] {
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) {
      return <code key={i} className="inline-code">{p.slice(1, -1)}</code>;
    }
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) {
      return <strong key={i}>{p.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="code-block">
      <div className="code-block-head">
        <span>{lang || 'code'}</span>
        <button type="button" className="code-copy-btn" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export default function MarkdownText({ text }: Props) {
  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="md-body">
      {segments.map((seg, idx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const nl = inner.indexOf('\n');
          const lang = nl !== -1 ? inner.slice(0, nl).trim() : '';
          const code = nl !== -1 ? inner.slice(nl + 1) : inner;
          return <CodeBlock key={idx} lang={lang} code={code.trimEnd()} />;
        }
        const lines = seg.split('\n');
        return (
          <React.Fragment key={idx}>
            {lines.map((line, li) => {
              const trimmed = line.trim();
              if (trimmed.startsWith('### ')) {
                return <h4 key={li} className="md-h">{renderInline(trimmed.slice(4))}</h4>;
              }
              if (trimmed.startsWith('## ')) {
                return <h3 key={li} className="md-h">{renderInline(trimmed.slice(3))}</h3>;
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return <div key={li} className="md-li">• {renderInline(trimmed.slice(2))}</div>;
              }
              if (!trimmed) return <div key={li} className="md-spacer" />;
              return <p key={li} className="md-p">{renderInline(line)}</p>;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}
