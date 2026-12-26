import { useMemo, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Eraser,
  Sparkles,
} from 'lucide-react';
import type { MetricRecord } from '../../schema/metric.schema';
import {
  LIVE_MAX_CHARS,
  LIVE_METRIC_META,
  LIVE_TRAP_PRESETS,
  analyzeLiveText,
  isLiveAnalyzableMetric,
  type LiveMetricId,
  type LiveTextAnalysis,
} from '../../engine/liveTextAnalyzer';
import {
  CONNECTIVE_SUBTYPE_LABEL,
  type ConnectiveSubtype,
} from '../../engine/connectivesEngine';
import { formatPtNumber } from '../../engine/formatters';
import { RichInline } from '../common/RichProse';

export const DEFAULT_LIVE_STARTER_TEXT =
  'A leitura crítica exige atenção às palavras e às frases. Embora um texto pareça simples, nós percebemos que ele traz termos longos, mas finalmente fica claro com bons exemplos. Além disso, eu noto que o ritmo do texto muda logo após cada revisão.';

interface LiveTextSandboxProps {
  metric: MetricRecord;
  /** Permite ao FleschFormulaLab sincronizar seus sliders ASL/ASW ao trocar de texto. */
  onAnalysisChange?: (analysis: LiveTextAnalysis) => void;
  /** Usa o Texto A do exemplo como texto inicial (preservando comportamento de Flesch). */
  startWithSampleLow?: boolean;
}

interface HighlightSpan {
  start: number;
  end: number;
  className: string;
  title?: string;
  tag?: string;
}

function renderHighlightedSegments(
  rawText: string,
  spans: HighlightSpan[]
): React.ReactNode[] {
  if (!rawText) return [];
  const sorted = [...spans]
    .filter((s) => s.start >= 0 && s.end > s.start && s.end <= rawText.length)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < sorted.length; i++) {
    const span = sorted[i];
    if (span.start < cursor) continue;
    if (span.start > cursor) {
      nodes.push(
        <span key={`t-${cursor}`}>{rawText.slice(cursor, span.start)}</span>
      );
    }
    nodes.push(
      <mark
        key={`m-${i}-${span.start}`}
        title={span.title}
        className={`rounded px-1 py-0.5 font-medium ${span.className}`}
      >
        {rawText.slice(span.start, span.end)}
        {span.tag && (
          <sup className="ml-0.5 font-code text-[9px] font-bold opacity-80">
            {span.tag}
          </sup>
        )}
      </mark>
    );
    cursor = span.end;
  }

  if (cursor < rawText.length) {
    nodes.push(<span key={`t-end`}>{rawText.slice(cursor)}</span>);
  }
  return nodes;
}

export function LiveTextSandbox({
  metric,
  onAnalysisChange,
  startWithSampleLow = false,
}: LiveTextSandboxProps) {
  const inRouter = useInRouterContext();
  if (!isLiveAnalyzableMetric(metric.id)) return null;

  return (
    <LiveTextSandboxInner
      metric={metric}
      metricId={metric.id}
      inRouter={inRouter}
      onAnalysisChange={onAnalysisChange}
      startWithSampleLow={startWithSampleLow}
    />
  );
}

function LiveTextSandboxInner({
  metric,
  metricId,
  inRouter,
  onAnalysisChange,
  startWithSampleLow,
}: {
  metric: MetricRecord;
  metricId: LiveMetricId;
  inRouter: boolean;
  onAnalysisChange?: (analysis: LiveTextAnalysis) => void;
  startWithSampleLow: boolean;
}) {
  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];
  const meta = LIVE_METRIC_META[metricId];
  const trap = LIVE_TRAP_PRESETS[metricId];
  const isFlesch = metricId === 'flesch';

  const [sandboxText, setSandboxText] = useState<string>(
    startWithSampleLow ? sampleLow.rawText : DEFAULT_LIVE_STARTER_TEXT
  );
  const [trapActive, setTrapActive] = useState(false);
  const [showAllSentences, setShowAllSentences] = useState(false);

  const catalogSyllables = useMemo(() => {
    const syllables = new Map<string, string[]>();
    if (meta.group === 'readability') {
      for (const sample of [sampleLow, sampleHigh]) {
        for (const { tokens } of sample.annotations.sentences) {
          for (const token of tokens) {
            if (token.syllables) syllables.set(token.text, token.syllables);
          }
        }
      }
    }
    return syllables;
  }, [meta.group, sampleLow, sampleHigh]);

  const analysis = useMemo(
    () => analyzeLiveText(sandboxText, { catalogSyllables }),
    [sandboxText, catalogSyllables]
  );

  const applyText = (text: string, isTrap: boolean) => {
    setTrapActive(isTrap);
    setSandboxText(text);
    if (onAnalysisChange) {
      onAnalysisChange(analyzeLiveText(text, { catalogSyllables }));
    }
  };

  const mainScore = analysis.scores[metricId];
  const hasContent = analysis.wordCount > 0;

  return (
    <div
      className="rounded-xl border border-rule bg-paper p-4 sm:p-5 space-y-4"
      data-testid={`live-sandbox-${metricId}`}
    >
      {/* Cabeçalho + botões de carregamento rápido */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Sparkles className="h-4 w-4 text-atlas-teal" />
              Teste seu próprio texto ao vivo
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/55 px-2.5 py-0.5 text-[11px] font-semibold text-teal-900 dark:text-teal-100">
              <CheckCircle2 className="h-3 w-3" />
              {meta.tierLabelPt}
            </span>
          </div>
          <p className="text-xs text-ink-muted">
            Cole ou edite qualquer texto em português para observar como{' '}
            <code className="font-code text-ink">{metric.audit.officialSlug}</code> reage em
            tempo real no navegador.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyText(sampleLow.rawText, false)}
            className="rounded-md border border-rule bg-paper-card px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
          >
            {isFlesch ? 'Carregar Texto A' : 'Usar Exemplo A'}
          </button>
          <button
            type="button"
            onClick={() => applyText(sampleHigh.rawText, false)}
            className="rounded-md border border-rule bg-paper-card px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
          >
            {isFlesch ? 'Carregar Texto B' : 'Usar Exemplo B'}
          </button>
          <button
            type="button"
            onClick={() => applyText(trap.text, true)}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${
              trapActive
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/65'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {trap.buttonLabelPt}
          </button>
          <button
            type="button"
            onClick={() => applyText('', false)}
            className="inline-flex items-center gap-1 rounded-md border border-rule bg-paper-card px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink hover:bg-paper-muted"
            aria-label="Limpar texto do laboratório"
          >
            <Eraser className="h-3.5 w-3.5" />
            Limpar
          </button>
        </div>
      </div>

      {trapActive && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/45 px-3 py-2 text-xs text-rose-950 dark:text-rose-100">
          <strong>Armadilha ativa:</strong> <RichInline text={trap.explanationPt} />
        </div>
      )}

      {/* Caixa de texto editável */}
      <div className="space-y-1.5">
        <textarea
          value={sandboxText}
          onChange={(e) => {
            setTrapActive(false);
            const next = e.target.value;
            setSandboxText(next);
            if (onAnalysisChange) {
              onAnalysisChange(analyzeLiveText(next, { catalogSyllables }));
            }
          }}
          rows={3}
          placeholder="Cole ou digite aqui seu próprio texto em português brasileiro..."
          aria-label={`Texto em português para teste ao vivo de ${metric.audit.officialSlug}`}
          className="w-full rounded-lg border border-rule-strong bg-paper-card p-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-atlas-teal focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span>
            {analysis.charCount.toLocaleString('pt-BR')} /{' '}
            {LIVE_MAX_CHARS.toLocaleString('pt-BR')} caracteres
            {analysis.truncated && (
              <strong className="ml-1.5 text-atlas-rose">
                (texto truncado em {LIVE_MAX_CHARS.toLocaleString('pt-BR')} caracteres para manter fluidez)
              </strong>
            )}
          </span>
          {inRouter && hasContent && (
            <Link
              to="/analisar"
              state={{ text: sandboxText }}
              className="inline-flex items-center gap-1 font-semibold text-atlas-teal hover:underline"
            >
              Ver todas as 13 métricas neste texto
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Faixa de KPIs ao vivo */}
      {!hasContent ? (
        <div className="rounded-lg border border-dashed border-rule bg-paper-card p-4 text-center text-xs text-ink-muted">
          Digite ou cole ao menos uma palavra em português para calcular{' '}
          <code className="font-code text-ink">{metric.audit.officialSlug}</code> ao vivo.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
              Sentenças (S):{' '}
              <strong className="font-code text-ink">{analysis.sentenceCount}</strong>
            </span>
            <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
              Palavras (W):{' '}
              <strong className="font-code text-ink">{analysis.wordCount}</strong>
            </span>

            {meta.group === 'readability' && metricId !== 'dalechall_adapted' && (
              <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
                Sílabas (Σ):{' '}
                <strong className="font-code text-ink">
                  {analysis.readability.syllablesTotal}
                </strong>
              </span>
            )}

            {meta.group === 'diversity' && (
              <>
                <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
                  Únicas (V):{' '}
                  <strong className="font-code text-ink">{analysis.diversity.v}</strong>
                </span>
                <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
                  Hapax (V₁):{' '}
                  <strong className="font-code text-ink">{analysis.diversity.v1}</strong>
                </span>
              </>
            )}

            {meta.group === 'pronouns' && (
              <>
                <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
                  1ª pessoa (eu/nós):{' '}
                  <strong className="font-code text-ink">
                    {analysis.pronouns.firstPersonCount}
                  </strong>
                </span>
                <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
                  Total pronomes pessoais:{' '}
                  <strong className="font-code text-ink">
                    {analysis.pronouns.totalPersonalCount}
                  </strong>
                </span>
              </>
            )}

            {meta.group === 'connectives' && (
              <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
                Ocorrências:{' '}
                <strong className="font-code text-ink">
                  {metricId === 'conn_ratio'
                    ? analysis.connectives.all.count
                    : metricId === 'add_neg_conn_ratio'
                      ? analysis.connectives.additiveNeg.count
                      : analysis.connectives.temporalPos.count}
                </strong>
              </span>
            )}

            <span className="rounded-md bg-ink px-3 py-1 text-on-ink">
              {metricId === 'flesch' ? 'Flesch ao vivo: ' : `${metric.audit.officialSlug} ao vivo: `}
              <strong className="font-code">
                {formatPtNumber(mainScore, meta.decimals)}
              </strong>
              {metricId === 'flesch' && ` (${analysis.readability.fleschBand.labelPt})`}
            </span>
          </div>

          {/* Painel diagnóstico visual específico por grupo */}
          <LiveDiagnosticStrip
            metricId={metricId}
            analysis={analysis}
            showAllSentences={showAllSentences}
            onToggleShowAllSentences={() => setShowAllSentences((s) => !s)}
          />

          <p className="text-[11px] leading-relaxed text-ink-muted">
            Em 8 dos 12 textos oficiais, a diferença absoluta ficou abaixo de 0,00005 nas 13
            métricas. Diferenças na contagem de palavras ou na divisão de frases, inclusive em
            iniciais e reticências, podem alterar bastante os resultados.
            {inRouter && (
              <Link to="/metodologia" className="ml-1 font-semibold text-atlas-teal hover:underline">
                Ver comparação com o NILC-Metrix
              </Link>
            )}
          </p>
        </>
      )}
    </div>
  );
}

function LiveDiagnosticStrip({
  metricId,
  analysis,
  showAllSentences,
  onToggleShowAllSentences,
}: {
  metricId: LiveMetricId;
  analysis: LiveTextAnalysis;
  showAllSentences: boolean;
  onToggleShowAllSentences: () => void;
}) {
  const meta = LIVE_METRIC_META[metricId];

  if (metricId === 'dalechall_adapted') {
    const { unfamiliar, unfamiliarPct, appliedThresholdBonus } = analysis.readability.daleChall;
    const spans = unfamiliar.map(({ start, end }) => ({
      start, end,
      className: 'rounded-sm bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-50',
      title: 'Fora da lista de formas familiares',
    }));
    return (
      <div className="space-y-3 rounded-lg border border-rule bg-paper-card p-3.5 text-sm text-ink-body">
        <p>
          <strong>{unfamiliar.length} de {analysis.wordCount}</strong> palavras fora da lista
          de formas familiares ({formatPtNumber(unfamiliarPct, 2)}%).
          {' '}Média de {formatPtNumber(analysis.readability.asl, 2)} palavras por sentença.
        </p>
        <div className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-paper p-3 leading-relaxed">
          {renderHighlightedSegments(analysis.rawText, spans)}
        </div>
        <p className="font-code text-xs">
          0,1579 × {formatPtNumber(unfamiliarPct, 2)} + 0,0496 × {formatPtNumber(analysis.readability.asl, 2)}
          {appliedThresholdBonus && ' + 3,6365'} ≈ {formatPtNumber(analysis.scores.dalechall_adapted, 3)}
        </p>
        <p className="text-xs text-ink-muted">
          {appliedThresholdBonus
            ? 'A proporção supera 5%, por isso o índice recebe o acréscimo de 3,6365.'
            : 'Com até 5% de palavras fora da lista, não há acréscimo.'}
          {' '}O destaque indica formas sem lema familiar no cruzamento do DELAF com a lista de
          Biderman, incluindo palavras ausentes do dicionário. Cada repetição conta separadamente.
        </p>
      </div>
    );
  }

  // 1. Leiturabilidade: chips silábicos CECI + contraste Flesch vs. Gunning Fog
  if (meta.group === 'readability') {
    const shown = analysis.readability.syllableTokens.slice(0, 32);
    const remaining = analysis.readability.syllableTokens.length - shown.length;
    return (
      <div className="space-y-3 rounded-lg border border-rule bg-paper-card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-3 text-ink-body">
            <span>
              ASL:{' '}
              <strong className="font-code text-ink">
                {formatPtNumber(analysis.readability.asl, 2)}
              </strong>
            </span>
            <span>
              ASW:{' '}
              <strong className="font-code text-ink">
                {formatPtNumber(analysis.readability.asw, 2)}
              </strong>
            </span>
            <span>
              ≥ 3 sílabas:{' '}
              <strong className="font-code text-ink">
                {analysis.readability.complex3Count} (
                {formatPtNumber(analysis.readability.complex3Pct, 1)}%)
              </strong>
            </span>
          </div>
          <div className="flex flex-wrap gap-2 font-code text-[11px]">
            <span className="rounded bg-paper border border-rule px-2 py-0.5 text-ink">
              Flesch: {formatPtNumber(analysis.readability.flesch, 2)}
            </span>
            <span className="rounded bg-paper border border-rule px-2 py-0.5 text-ink">
              Fog (≥3s): {formatPtNumber(analysis.readability.gunningFog, 2)}
            </span>
            {metricId === 'gunning_fox' && (
              <span className="rounded bg-teal-50 dark:bg-teal-950/55 border border-teal-300 dark:border-teal-700 px-2 py-0.5 text-teal-900 dark:text-teal-100">
                Fog adaptado (≥4s): {formatPtNumber(analysis.readability.gunningFogAt4, 2)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {shown.map((item, idx) => {
            const count = item.syllables.length;
            const highlightComplex =
              metricId === 'gunning_fox' ? count >= 3 : count >= 4;
            return (
              <span
                key={`${item.token.start}-${idx}`}
                className={`rounded border px-2 py-0.5 font-code text-xs ${
                  highlightComplex
                    ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100'
                    : count === 1
                      ? 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/55 text-teal-900 dark:text-teal-100'
                      : 'border-rule bg-paper text-ink-body'
                }`}
              >
                {item.syllables.join('·')}
                <sup className="ml-0.5 text-[9px] opacity-70">{count}</sup>
              </span>
            );
          })}
          {remaining > 0 && (
            <span className="self-center text-[11px] text-ink-muted">
              +{remaining} palavras
            </span>
          )}
        </div>
      </div>
    );
  }

  // 2. Estrutura sentencial: barras por sentença + Média/Mediana + ddof=0/1 + 4 faixas oficiais
  if (meta.group === 'sentences') {
    const allSents = analysis.doc.sentences;
    const maxLen = Math.max(...analysis.sentences.lengths, 16);
    const visible = showAllSentences ? allSents : allSents.slice(0, 10);
    const b = analysis.sentences.buckets;
    const disp = analysis.sentences.dispersion;

    const bucketStyle = (len: number) => {
      if (len < 11.763) {
        return {
          label: 'Curta (≤11)',
          bar: 'bg-teal-500',
          badge:
            'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/55 text-teal-900 dark:text-teal-100',
        };
      }
      if (len < 13.027) {
        return {
          label: 'Média (12–13)',
          bar: 'bg-sky-500',
          badge:
            'border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/55 text-sky-900 dark:text-sky-100',
        };
      }
      if (len < 15.908) {
        return {
          label: 'Longa (14–15)',
          bar: 'bg-amber-500',
          badge:
            'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/55 text-amber-900 dark:text-amber-100',
        };
      }
      return {
        label: 'Muito longa (≥16)',
        bar: 'bg-rose-500',
        badge:
          'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100',
      };
    };

    return (
      <div className="space-y-3 rounded-lg border border-rule bg-paper-card p-3.5">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            Média (WPS):{' '}
            <strong className="font-code text-ink">
              {formatPtNumber(analysis.sentences.stats.mean, 2)}
            </strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            Mediana:{' '}
            <strong className="font-code text-ink">
              {formatPtNumber(analysis.sentences.stats.median, 2)}
            </strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            σ populacional (ddof=0):{' '}
            <strong className="font-code text-ink">{formatPtNumber(disp.stdPop, 2)}</strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            s amostral (ddof=1):{' '}
            <strong className="font-code text-ink">
              {formatPtNumber(disp.stdSample, 2)}
            </strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            Muito longas (≥16):{' '}
            <strong className="font-code text-ink">
              {b.veryLongCount}/{b.totalSentences} ({formatPtNumber(b.veryLongRatio * 100, 1)}%)
            </strong>
          </span>
        </div>

        <div className="space-y-2">
          {visible.map((sent) => {
            const len = sent.words.length;
            const pct = Math.max(4, Math.round((len / maxLen) * 100));
            const st = bucketStyle(len);
            return (
              <div key={sent.index} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-ink-body" title={sent.text}>
                    <strong className="font-code text-ink">S{sent.index + 1}</strong> ·{' '}
                    {sent.text}
                  </span>
                  <span className="shrink-0 flex items-center gap-1.5">
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}>
                      {st.label}
                    </span>
                    <span className="font-code font-bold text-ink">{len} pal.</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-paper-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${st.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {allSents.length > 10 && (
          <button
            type="button"
            onClick={onToggleShowAllSentences}
            className="text-xs font-semibold text-atlas-teal hover:underline"
          >
            {showAllSentences
              ? 'Mostrar apenas as 10 primeiras sentenças'
              : `Ver todas as ${allSents.length} sentenças`}
          </button>
        )}
      </div>
    );
  }

  // 3. Diversidade lexical: MATTR vs TTR clássica, Brunet, Honoré + alerta V1=V + hapax chips
  if (meta.group === 'diversity') {
    const div = analysis.diversity;
    const shownWords = analysis.doc.words.slice(0, 40);
    const remaining = analysis.doc.words.length - shownWords.length;

    return (
      <div className="space-y-3 rounded-lg border border-rule bg-paper-card p-3.5">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            MATTR (w=100):{' '}
            <strong className="font-code text-ink">{formatPtNumber(div.mattr100, 3)}</strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            TTR clássica (V/N):{' '}
            <strong className="font-code text-ink">{formatPtNumber(div.classicTtr, 3)}</strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            Brunet W:{' '}
            <strong className="font-code text-ink">{formatPtNumber(div.brunet, 2)}</strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            Honoré R:{' '}
            <strong className="font-code text-ink">{formatPtNumber(div.honore, 2)}</strong>
          </span>
          <span className="rounded bg-paper border border-rule px-2 py-0.5">
            V₁/V:{' '}
            <strong className="font-code text-ink">
              {formatPtNumber(div.hapaxRatio * 100, 1)}%
            </strong>
          </span>
        </div>

        {div.honoreGuardTriggered && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 px-3 py-2 text-xs text-rose-950 dark:text-rose-100">
            <strong>Singularidade V₁ = V detectada!</strong> Nenhuma palavra se repetiu neste
            texto; em <code className="font-code">tokens.py:300-302</code> o NILC-Metrix ativa a
            guarda <code className="font-code">divisor = 0.1</code> para evitar divisão por zero.
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-500/80" />
              Hapax legomenon (freq = 1)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/80" />
              Palavra repetida (freq ≥ 2)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {shownWords.map((w, idx) => {
              const freq = div.wordFreq.get(w.lower) ?? 1;
              const isHapax = freq === 1;
              return (
                <span
                  key={`${w.start}-${idx}`}
                  className={`rounded border px-2 py-0.5 font-code text-xs ${
                    isHapax
                      ? 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/55 text-teal-900 dark:text-teal-100'
                      : 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/55 text-amber-950 dark:text-amber-100'
                  }`}
                >
                  {w.text}
                  <sup className="ml-0.5 text-[9px] opacity-75">×{freq}</sup>
                </span>
              );
            })}
            {remaining > 0 && (
              <span className="self-center text-[11px] text-ink-muted">
                +{remaining} tokens
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 4. Pronomes pessoais (first_person_pronouns) + alerta automático de "a gente"
  if (meta.group === 'pronouns') {
    const p = analysis.pronouns;
    const spans: HighlightSpan[] = p.spans.map((sp) => {
      if (sp.kind === 'first-person') {
        return {
          start: sp.startChar,
          end: sp.endChar,
          className:
            'bg-teal-100 dark:bg-teal-900/70 text-teal-950 dark:text-teal-50 border border-teal-400 dark:border-teal-600',
          title: 'Pronome pessoal de 1ª pessoa (entra no numerador e denominador)',
          tag: '1ªP',
        };
      }
      if (sp.kind === 'other-personal') {
        return {
          start: sp.startChar,
          end: sp.endChar,
          className:
            'bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-50 border border-amber-400 dark:border-amber-600',
          title: 'Outro pronome pessoal (entra apenas no denominador)',
          tag: '2ª/3ªP',
        };
      }
      return {
        start: sp.startChar,
        end: sp.endChar,
        className:
          'bg-rose-100 dark:bg-rose-950/75 text-rose-950 dark:text-rose-100 border border-dashed border-rose-400 dark:border-rose-600',
        title: '"a gente" é ignorado por FirstPersonPronouns em aic.py',
        tag: 'ignorado',
      };
    });

    return (
      <div className="space-y-3 rounded-lg border border-rule bg-paper-card p-3.5">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" />
            1ª pessoa (eu, nós)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            2ª/3ª pessoa (tu, você, ele, ela…)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-rose-500 bg-rose-200 dark:bg-rose-900" />
            "a gente" (ignorado em aic.py)
          </span>
        </div>

        <div className="rounded-lg border border-rule-soft bg-paper p-3 text-sm leading-relaxed text-ink whitespace-pre-wrap">
          {renderHighlightedSegments(analysis.rawText, spans)}
        </div>

        {p.aGenteCount > 0 && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 px-3 py-2 text-xs text-rose-950 dark:text-rose-100">
            <strong>Viés detectado:</strong> encontramos{' '}
            <strong className="font-code">{p.aGenteCount}</strong> ocorrência(s) de{' '}
            <em>"a gente"</em>. No código oficial (<code className="font-code">aic.py:150-172</code>
            ), essa forma não entra na contagem — se contasse como 1ª pessoa, o escore subiria para{' '}
            <strong className="font-code">
              {formatPtNumber(
                (p.firstPersonCount + p.aGenteCount) /
                  (p.totalPersonalCount + p.aGenteCount),
                3
              )}
            </strong>
            .
          </div>
        )}
      </div>
    );
  }

  // 5. Conectivos (conn_ratio, add_neg_conn_ratio, tmp_pos_conn_ratio)
  const groupRes =
    metricId === 'conn_ratio'
      ? analysis.connectives.all
      : metricId === 'add_neg_conn_ratio'
        ? analysis.connectives.additiveNeg
        : analysis.connectives.temporalPos;

  const connSpans: HighlightSpan[] = groupRes.displaySpans.map((m) => ({
    start: m.startChar,
    end: m.endChar,
    className: m.isHomographTrap
      ? 'bg-amber-100 dark:bg-amber-900/70 text-amber-950 dark:text-amber-50 border border-dashed border-amber-500'
      : 'bg-teal-100 dark:bg-teal-900/70 text-teal-950 dark:text-teal-50 border border-teal-400 dark:border-teal-600',
    title: m.isHomographTrap
      ? `Conectivo "${m.canonical}" · atenção: ${m.trapHintPt}`
      : `Conectivo oficial "${m.canonical}" (${m.flags
          .map((f) => CONNECTIVE_SUBTYPE_LABEL[f])
          .join(', ')})`,
    tag: m.isHomographTrap ? 'POS?' : m.canonical.includes(' ') ? 'multi' : undefined,
  }));

  const activeSubtypes = (
    Object.entries(analysis.connectives.countsBySubtype) as Array<[ConnectiveSubtype, number]>
  ).filter(([, count]) => count > 0);

  return (
    <div className="space-y-3 rounded-lg border border-rule bg-paper-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" />
            Conectivo oficial capturado
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-amber-500 bg-amber-200 dark:bg-amber-900" />
            Homógrafo sensível a ignore_pos=True
          </span>
        </div>
        <span className="font-code">
          {groupRes.count} ocorrência(s) / {analysis.wordCount} palavras
        </span>
      </div>

      <div className="rounded-lg border border-rule-soft bg-paper p-3 text-sm leading-relaxed text-ink whitespace-pre-wrap">
        {renderHighlightedSegments(analysis.rawText, connSpans)}
      </div>

      {metricId === 'conn_ratio' && activeSubtypes.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {activeSubtypes.map(([flag, count]) => (
            <span
              key={flag}
              className="rounded border border-rule bg-paper px-2 py-0.5 text-ink-body"
            >
              {CONNECTIVE_SUBTYPE_LABEL[flag]}:{' '}
              <strong className="font-code text-ink">{count}</strong>
            </span>
          ))}
        </div>
      )}

      {groupRes.homographMatches.length > 0 && (
        <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/55 px-3 py-2 text-xs text-amber-950 dark:text-amber-100">
          <strong>Atenção (ignore_pos=True):</strong> detectamos{' '}
          <strong className="font-code">{groupRes.homographMatches.length}</strong> ocorrência(s)
          de formas potencialmente ambíguas (
          {Array.from(new Set(groupRes.homographMatches.map((m) => `"${m.canonical}"`))).join(
            ', '
          )}
          ). Em <code className="font-code">connectives.py</code>, o NILC-Metrix conta essas formas
          mesmo quando não atuam como conectivos.
        </div>
      )}
    </div>
  );
}
