import { useMemo } from 'react';
import katex from 'katex';

interface FormulaRendererProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function FormulaRenderer({
  latex,
  displayMode = false,
  className = '',
}: FormulaRendererProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  if (displayMode) {
    return (
      <div
        className={`katex-display overflow-x-auto ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
        aria-label={`Fórmula matemática: ${latex}`}
      />
    );
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
      aria-label={latex}
    />
  );
}
