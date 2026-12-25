import { Fragment } from 'react';
import { FormulaRenderer } from '../math/FormulaRenderer';

interface RichProseProps {
  text: string;
  className?: string;
}

/**
 * Renderizador leve para prosa pedagógica estruturada nos YAMLs:
 * suporta parágrafos (\n\n), **negrito**, *itálico*, `código` e matemática inline $...$.
 */
function renderInline(segment: string): React.ReactNode[] {
  const pattern = /(\$[^$]+\$|\*\*(?:(?!\*\*).)+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = segment.split(pattern);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      return <FormulaRenderer key={idx} latex={part.slice(1, -1)} />;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {renderInline(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {renderInline(part.slice(1, -1))}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-paper-muted px-1.5 py-0.5 font-code text-[0.86em] text-ink border border-rule"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function RichInline({ text, className = '' }: RichProseProps) {
  return <span className={className}>{renderInline(text)}</span>;
}

export function RichProse({ text, className = '' }: RichProseProps) {
  const paragraphs = text
    .trim()
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className={`space-y-3 leading-relaxed text-ink-body ${className}`}>
      {paragraphs.map((p, idx) => (
        p.startsWith('> [!WARNING] ') ? (
          <p key={idx} className="font-bold text-red-700 dark:text-red-400">
            {renderInline(p.slice('> [!WARNING] '.length))}
          </p>
        ) : (
          <p key={idx}>{renderInline(p)}</p>
        )
      ))}
    </div>
  );
}
