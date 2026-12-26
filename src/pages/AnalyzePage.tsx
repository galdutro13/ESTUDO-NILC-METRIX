import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eraser,
  Eye,
  Info,
  Sparkles,
} from 'lucide-react';
import { getMetricById } from '../content/catalog';
import { formatPtNumber } from '../engine/formatters';
import {
  LIVE_MAX_CHARS,
  LIVE_METRIC_IDS,
  LIVE_METRIC_META,
  analyzeLiveText,
  type LiveMetricId,
} from '../engine/liveTextAnalyzer';
import {
  CONNECTIVE_SUBTYPE_LABEL,
  CONNECTIVES_SOURCE,
  type ConnectiveSubtype,
} from '../engine/connectivesEngine';
import { DEFAULT_LIVE_STARTER_TEXT } from '../components/metric/LiveTextSandbox';
import { RichInline } from '../components/common/RichProse';

type HighlightLens =
  | 'connectives'
  | 'pronouns'
  | 'syllables'
  | 'sentences'
  | 'diversity';

const WORKBENCH_PRESETS = [
  {
    id: 'balanced',
    label: 'Texto didático (padrão)',
    text: DEFAULT_LIVE_STARTER_TEXT,
  },
  {
    id: 'jargon',
    label: 'Jargão jurídico curto',
    text: 'O réu tem dolo. O juiz vê nexo. A lei fixa o ônus. O ato gera risco. O bem vai a hasta.',
  },
  {
    id: 'informal-traps',
    label: 'Armadilhas ("a gente" + homógrafos)',
    text: 'A gente revisou o texto antes da reunião, mas ele disse que eu como rápido demais. Ainda assim, nós percebemos que o trem para na estação logo após o sinal.',
  },
  {
    id: 'academic',
    label: 'Prosa acadêmica longa',
    text: 'Embora a avaliação automática da legibilidade textual em português brasileiro dependa historicamente de índices superficiais baseados na extensão média das sentenças e na contagem silábica, pesquisas contemporâneas em linguística computacional demonstram que fenômenos morfossintáticos e discursivos alteram profundamente o esforço cognitivo do leitor. Além disso, a presença de orações subordinadas encaixadas e de vocabulário técnico especializado produz efeitos distintos conforme a escolaridade prévia do público-alvo. Entretanto, métricas leves de superfície permanecem úteis como linha de base transparente.',
  },
  {
    id: 'singularity',
    label: 'Sem repetições (V₁ = V)',
    text: 'Pesquisadores brasileiros avaliaram métricas linguísticas complexas durante seminário acadêmico interdisciplinar hoje.',
  },
];

interface LensSpan {
  start: number;
  end: number;
  className: string;
  title?: string;
  tag?: string;
}

function renderSpans(rawText: string, spans: LensSpan[]): React.ReactNode[] {
  if (!rawText) return [];
  const sorted = [...spans]
    .filter((s) => s.start >= 0 && s.end > s.start && s.end <= rawText.length)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const out: React.ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < sorted.length; i++) {
    const sp = sorted[i];
    if (sp.start < cursor) continue;
    if (sp.start > cursor) {
      out.push(<span key={`p-${cursor}`}>{rawText.slice(cursor, sp.start)}</span>);
    }
    out.push(
      <mark
        key={`m-${i}-${sp.start}`}
        title={sp.title}
        className={`rounded px-1 py-0.5 font-medium ${sp.className}`}
      >
        {rawText.slice(sp.start, sp.end)}
        {sp.tag && (
          <sup className="ml-0.5 font-code text-[9px] font-bold opacity-80">
            {sp.tag}
          </sup>
        )}
      </mark>
    );
    cursor = sp.end;
  }
  if (cursor < rawText.length) {
    out.push(<span key="p-end">{rawText.slice(cursor)}</span>);
  }
  return out;
}

export function AnalyzePage() {
  const location = useLocation();
  const routedText =
    typeof (location.state as { text?: unknown } | null)?.text === 'string'
      ? (location.state as { text: string }).text
      : null;

  const [rawText, setRawText] = useState<string>(
    routedText ?? DEFAULT_LIVE_STARTER_TEXT
  );
  const [lens, setLens] = useState<HighlightLens>('connectives');

  const analysis = useMemo(() => analyzeLiveText(rawText), [rawText]);
  const hasContent = analysis.wordCount > 0;

  const surfaceIds = LIVE_METRIC_IDS.filter(
    (id) => LIVE_METRIC_META[id].tier === 'surface'
  );
  const lexiconIds = LIVE_METRIC_IDS.filter(
    (id) => LIVE_METRIC_META[id].tier === 'light-lexicon'
  );

  const activeAlerts = useMemo(() => {
    const alerts: Array<{ metricId: LiveMetricId; title: string; detail: string }> = [];
    if (!hasContent) return alerts;
    if (analysis.diversity.honoreGuardTriggered) {
      alerts.push({
        metricId: 'honore',
        title: 'Guarda de singularidade em honore (V₁ = V)',
        detail:
          'Todas as palavras ocorreram apenas uma vez; o NILC-Metrix trocou divisor = 0 por 0,1 (`tokens.py:300-302`).',
      });
    }
    if (analysis.pronouns.aGenteCount > 0) {
      alerts.push({
        metricId: 'first_person_pronouns',
        title: `"a gente" ignorado (${analysis.pronouns.aGenteCount}×)`,
        detail:
          'FirstPersonPronouns conta apenas "eu" e "nós" em `aic.py:150-172`, desconsiderando "a gente" e sujeito nulo.',
      });
    }
    if (analysis.connectives.all.homographMatches.length > 0) {
      const unique = Array.from(
        new Set(analysis.connectives.all.homographMatches.map((m) => `"${m.canonical}"`))
      ).join(', ');
      alerts.push({
        metricId: 'conn_ratio',
        title: `Homógrafos sensíveis a ignore_pos=True (${unique})`,
        detail:
          'As métricas de conectivos fazem busca literal sem POS tagger, podendo contar verbos ou advérbios homógrafos.',
      });
    }
    if (analysis.sentenceCount === 1) {
      alerts.push({
        metricId: 'sentence_length_standard_deviation',
        title: 'Texto com 1 única sentença',
        detail:
          'O desvio-padrão populacional (`ddof=0`) é 0,00. O amostral (`ddof=1`) fica indefinido porque exige pelo menos duas sentenças.',
      });
    }
    return alerts;
  }, [analysis, hasContent]);

  const lensSpans = useMemo<LensSpan[]>(() => {
    if (!hasContent) return [];

    if (lens === 'connectives') {
      return analysis.connectives.all.displaySpans.map((m) => ({
        start: m.startChar,
        end: m.endChar,
        className: m.isHomographTrap
          ? 'bg-amber-100 dark:bg-amber-900/70 text-amber-950 dark:text-amber-50 border border-dashed border-amber-500'
          : 'bg-teal-100 dark:bg-teal-900/70 text-teal-950 dark:text-teal-50 border border-teal-400 dark:border-teal-600',
        title: `${m.canonical} (${m.flags.map((f) => CONNECTIVE_SUBTYPE_LABEL[f]).join(', ')})`,
        tag: m.isHomographTrap ? 'POS?' : m.canonical.includes(' ') ? 'multi' : undefined,
      }));
    }

    if (lens === 'pronouns') {
      return analysis.pronouns.spans.map((sp) => ({
        start: sp.startChar,
        end: sp.endChar,
        className:
          sp.kind === 'first-person'
            ? 'bg-teal-100 dark:bg-teal-900/70 text-teal-950 dark:text-teal-50 border border-teal-400'
            : sp.kind === 'other-personal'
              ? 'bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-50 border border-amber-400'
              : 'bg-rose-100 dark:bg-rose-950/75 text-rose-950 dark:text-rose-100 border border-dashed border-rose-500',
        tag:
          sp.kind === 'first-person'
            ? '1ªP'
            : sp.kind === 'other-personal'
              ? '2ª/3ªP'
              : 'ignorado',
      }));
    }

    if (lens === 'syllables') {
      return analysis.readability.syllableTokens
        .filter((t) => t.isComplex3)
        .map((t) => ({
          start: t.token.start,
          end: t.token.end,
          className: t.isComplex4
            ? 'bg-rose-100 dark:bg-rose-950/75 text-rose-950 dark:text-rose-100 border border-rose-400'
            : 'bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-50 border border-amber-400',
          title: `${t.syllables.join('·')} (${t.syllables.length} sílabas — CECI)`,
          tag: `${t.syllables.length}s`,
        }));
    }

    if (lens === 'sentences') {
      return analysis.doc.sentences.map((s) => {
        const len = s.words.length;
        const cls =
          len < 11.763
            ? 'bg-teal-50 dark:bg-teal-950/55 text-ink border-b-2 border-teal-500'
            : len < 13.027
              ? 'bg-sky-50 dark:bg-sky-950/55 text-ink border-b-2 border-sky-500'
              : len < 15.908
                ? 'bg-amber-50 dark:bg-amber-950/55 text-ink border-b-2 border-amber-500'
                : 'bg-rose-50 dark:bg-rose-950/55 text-ink border-b-2 border-rose-500';
        return {
          start: s.start,
          end: s.end,
          className: cls,
          title: `Sentença S${s.index + 1}: ${len} palavras`,
          tag: `S${s.index + 1}:${len}p`,
        };
      });
    }

    // diversity: hapax vs repeated
    return analysis.doc.words.map((w) => {
      const freq = analysis.diversity.wordFreq.get(w.lower) ?? 1;
      return {
        start: w.start,
        end: w.end,
        className:
          freq === 1
            ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100'
            : 'bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-50 border border-amber-400/70',
        title: freq === 1 ? 'Hapax legomenon (1 ocorrência)' : `Repetida (${freq} ocorrências)`,
        tag: freq > 1 ? `×${freq}` : undefined,
      };
    });
  }, [analysis, hasContent, lens]);

  const activeSubtypes = (
    Object.entries(analysis.connectives.countsBySubtype) as Array<
      [ConnectiveSubtype, number]
    >
  ).filter(([, c]) => c > 0);

  const renderMetricCard = (id: LiveMetricId) => {
    const metric = getMetricById(id);
    if (!metric) return null;
    const meta = LIVE_METRIC_META[id];
    const value = analysis.scores[id];

    let detail = '';
    if (id === 'flesch') detail = analysis.readability.fleschBand.labelPt;
    else if (id === 'dalechall_adapted')
      detail = `${analysis.readability.daleChall.unfamiliar.length}/${analysis.wordCount} fora da lista · ${formatPtNumber(analysis.readability.daleChall.unfamiliarPct, 2)}%`;
    else if (id === 'gunning_fox')
      detail = `${analysis.readability.complex3Count} pal. ≥3s · Fog ≥4s: ${formatPtNumber(
        analysis.readability.gunningFogAt4,
        2
      )}`;
    else if (id === 'words_per_sentence')
      detail = `Mediana: ${formatPtNumber(analysis.sentences.stats.median, 2)}`;
    else if (id === 'sentence_length_standard_deviation')
      detail = `ddof=1: ${formatPtNumber(analysis.sentences.dispersion.stdSample, 2)}`;
    else if (id === 'long_sentence_ratio')
      detail = `${analysis.sentences.buckets.veryLongCount}/${analysis.sentenceCount} frases ≥16 pal.`;
    else if (id === 'ttr')
      detail = `TTR clássica: ${formatPtNumber(analysis.diversity.classicTtr, 3)}`;
    else if (id === 'brunet') detail = `V = ${analysis.diversity.v} únicas`;
    else if (id === 'honore')
      detail = analysis.diversity.honoreGuardTriggered
        ? 'V₁ = V (guarda divisor=0,1!)'
        : `V₁ = ${analysis.diversity.v1} hapax`;
    else if (id === 'first_person_pronouns')
      detail = `${analysis.pronouns.firstPersonCount}/${analysis.pronouns.totalPersonalCount} pronomes`;
    else if (id === 'conn_ratio')
      detail = `${analysis.connectives.all.count} ocorrências (171 lista)`;
    else if (id === 'add_neg_conn_ratio')
      detail = `${analysis.connectives.additiveNeg.count} adversativos (10 lista)`;
    else if (id === 'tmp_pos_conn_ratio')
      detail = `${analysis.connectives.temporalPos.count} temporais (54 lista)`;

    return (
      <Link
        key={id}
        to={`/metrica/${id}`}
        className="group rounded-xl border border-rule bg-paper-card p-4 transition-all hover:border-ink hover:shadow-xs flex flex-col justify-between gap-2"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-code text-[11px] font-bold text-atlas-teal">{id}</div>
            <div className="text-xs font-semibold text-ink group-hover:text-atlas-teal leading-snug">
              {metric.audit.officialNamePt}
            </div>
          </div>
          <div className="font-code text-xl font-bold text-ink shrink-0">
            {hasContent ? formatPtNumber(value, meta.decimals) : '—'}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-rule-soft pt-2 text-[11px] text-ink-muted">
          <span className="truncate">{hasContent ? detail : 'Aguardando texto'}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-atlas-teal transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-rule pb-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-atlas-teal">
          <Sparkles className="h-3.5 w-3.5" />
          Laboratório · 13 Métricas em Tempo Real
        </div>
        <h1 className="font-editorial text-3xl font-bold text-ink sm:text-4xl">
          Analisar Meu Texto no Navegador
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          Cole ou redija qualquer texto em português brasileiro para calcular simultaneamente as{' '}
          <strong>13 métricas do NILC-Metrix viáveis 100% no navegador</strong> (9 de superfície,
          silabificação <code className="font-code">CECI</code> e pronomes, Dale-Chall e 3 de conectivos com a
          tabela oficial de <strong>{CONNECTIVES_SOURCE.count} expressões</strong>), sem enviar seus
          dados para nenhum servidor.
        </p>
      </header>

      {/* Entrada de texto + presets */}
      <section className="rounded-2xl border border-rule bg-paper-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-ink">Seu texto em Português Brasileiro</div>
          <div className="flex flex-wrap gap-1.5">
            {WORKBENCH_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setRawText(preset.text)}
                className="rounded-md border border-rule bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setRawText('')}
              className="inline-flex items-center gap-1 rounded-md border border-rule bg-paper px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <Eraser className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>
        </div>

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={5}
          placeholder="Cole ou digite aqui seu texto em português brasileiro para calcular as 13 métricas ao vivo..."
          aria-label="Texto em português para análise simultânea das 13 métricas"
          className="w-full rounded-xl border border-rule-strong bg-paper p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-atlas-teal focus:bg-paper-card focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-md border border-rule bg-paper px-2.5 py-1">
              Sentenças (S):{' '}
              <strong className="font-code text-ink">{analysis.sentenceCount}</strong>
            </span>
            <span className="rounded-md border border-rule bg-paper px-2.5 py-1">
              Palavras (W): <strong className="font-code text-ink">{analysis.wordCount}</strong>
            </span>
            <span className="rounded-md border border-rule bg-paper px-2.5 py-1">
              Sílabas (Σ):{' '}
              <strong className="font-code text-ink">{analysis.readability.syllablesTotal}</strong>
            </span>
            <span className="rounded-md border border-rule bg-paper px-2.5 py-1">
              Únicas (V): <strong className="font-code text-ink">{analysis.diversity.v}</strong>
            </span>
          </div>
          <span>
            {analysis.charCount.toLocaleString('pt-BR')} /{' '}
            {LIVE_MAX_CHARS.toLocaleString('pt-BR')} caracteres
          </span>
        </div>

        {analysis.truncated && (
          <p
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50/75 px-3 py-2 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/45 dark:text-amber-100"
          >
            <strong>Análise parcial.</strong> As métricas e os destaques consideram apenas os
            primeiros {LIVE_MAX_CHARS.toLocaleString('pt-BR')} caracteres. O texto completo continua
            no editor.
          </p>
        )}

        {activeAlerts.length > 0 && (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {activeAlerts.map((a) => (
              <div
                key={a.title}
                className="flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/75 dark:bg-amber-950/45 p-3 text-xs text-amber-950 dark:text-amber-100"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
                <div>
                  <div className="font-semibold">{a.title}</div>
                  <p className="mt-0.5 opacity-90">
                    <RichInline text={a.detail} />
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Painel das 13 métricas agrupadas por faixa */}
      <section className="space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold text-ink flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-atlas-teal" />
              Faixa 1 — 9 Métricas de Superfície, Silabificação CECI e Pronomes
            </h2>
            <span className="text-xs text-ink-muted">
              Zero dependências externas · cálculo instantâneo
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {surfaceIds.map(renderMetricCard)}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold text-ink flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-atlas-blue" />
              Faixa 2 — {lexiconIds.length} métricas com listas lexicais
            </h2>
            <span className="text-xs text-ink-muted">
              Vocabulário de Biderman e conectivos do NILC-Metrix
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {lexiconIds.map(renderMetricCard)}
          </div>
        </div>
      </section>

      {/* Lente visual unificada sobre o texto do usuário */}
      {hasContent && (
        <section className="rounded-2xl border border-rule bg-paper-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-editorial text-xl font-bold text-ink flex items-center gap-2">
              <Eye className="h-5 w-5 text-atlas-purple" />
              Lente Visual sobre o Seu Texto
            </h2>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lente de destaque">
              {(
                [
                  ['connectives', 'Conectivos (171)'],
                  ['pronouns', 'Pronomes 1ªP'],
                  ['syllables', 'Sílabas ≥3 (CECI)'],
                  ['sentences', 'Faixas de frase'],
                  ['diversity', 'Hapax vs. Repetidas'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={lens === id}
                  onClick={() => setLens(id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    lens === id
                      ? 'bg-ink text-on-ink'
                      : 'border border-rule bg-paper text-ink-body hover:bg-paper-muted'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-rule-soft bg-paper p-4 text-sm leading-relaxed text-ink whitespace-pre-wrap">
            {renderSpans(analysis.rawText, lensSpans)}
          </div>

          {lens === 'connectives' && activeSubtypes.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-xs">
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
        </section>
      )}

      {/* Transparência metodológica sobre as outras 21 métricas */}
      <section className="rounded-2xl border border-rule bg-paper-muted/60 p-5 text-xs leading-relaxed text-ink-body space-y-2">
        <div className="flex items-center gap-2 font-semibold text-ink text-sm">
          <Info className="h-4 w-4 text-atlas-teal" />
          Por que apenas 13 das 34 métricas aceitam texto arbitrário no navegador?
        </div>
        <p>
          O Atlas NILC-Metrix é hospedado como aplicação <strong>100% estática</strong> no GitHub
          Pages. As demais <strong>21 métricas publicadas</strong> dependem de recursos ainda indisponíveis no Atlas — etiquetador POS (<code className="font-code">nlpnet</code>),
          lematizador <code className="font-code">DELAF</code>, léxicos extensos ou licenciados
          (BrWaC, TeP 2.0, WordNet.Br, LIWC, normas psicolinguísticas), parsers sintáticos (
          <code className="font-code">LX-Parser</code>, <code className="font-code">MaltParser</code>
          , <code className="font-code">PALAVRAS</code>) ou modelos de centenas de MB (LSA SVD e
          KenLM). Por isso, elas permanecem com laboratórios guiados pré-anotados de alta precisão
          em{' '}
          <Link to="/explorar" className="font-semibold text-atlas-teal underline">
            Explorar Catálogo
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
