import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { MetricRecord, SentenceAnnotation } from '../../schema/metric.schema';
import {
  computeAnaphoricCandidates,
  computeArgumentOverlap,
  computeStemOverlap,
} from '../../engine/cohesionMetrics';
import { formatPtNumber } from '../../engine/formatters';

interface CohesionArcViewerProps {
  metric: MetricRecord;
}

// IDs do Texto A. Os determinantes acompanham o gênero de cada substituto.
const SYNONYM_REPLACEMENTS: Record<number, string> = {
  6: 'O', 7: 'líquido', 8: 'do', 9: 'manancial',
  16: 'planta', 19: 'o', 20: 'recurso',
  28: 'analistas', 30: 'o', 31: 'suprimento',
};

const LEMMA_COLORS: Record<string, string> = {
  represa: 'var(--color-atlas-teal)',
  água: 'var(--color-atlas-blue)',
  estação: 'var(--color-atlas-purple)',
  técnicos: 'var(--color-atlas-amber)',
  médico: 'var(--color-atlas-teal)',
  paciente: 'var(--color-atlas-blue)',
  exame: 'var(--color-atlas-purple)',
};

function StemOverlapArcViewer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [matchBy, setMatchBy] = useState<'lemma' | 'exact'>('lemma');
  const [scopeMode, setScopeMode] = useState<'adjacent' | 'all'>('adjacent');

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const sentences = sample.annotations.sentences;

  const current = useMemo(
    () =>
      computeStemOverlap(
        sentences.map((s) => s.tokens),
        scopeMode,
        matchBy
      ),
    [sentences, scopeMode, matchBy]
  );
  const exactBaseline = useMemo(
    () =>
      computeStemOverlap(
        sentences.map((s) => s.tokens),
        scopeMode,
        'exact'
      ),
    [sentences, scopeMode]
  );

  const linkedTokenIds = useMemo(() => {
    const map = new Map<number, string>();
    for (const l of current.links) {
      map.set(l.fromTokenId, l.sharedLemma);
      map.set(l.toTokenId, l.sharedLemma);
    }
    return map;
  }, [current.links]);

  const uniqueLemmas = Array.from(new Set(current.links.map((l) => l.sharedLemma)));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSampleIdx(idx)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (Flexões morfológicas)' : 'Texto B (Sinônimos)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMatchBy('lemma')}
              className={`rounded-md px-2.5 py-1 font-medium ${
                matchBy === 'lemma' ? 'bg-atlas-teal text-on-ink' : 'text-ink-muted'
              }`}
            >
              Lema DELAF ({scopeMode === 'all' ? 'stem_ovl' : 'adj_stem_ovl'})
            </button>
            <button
              type="button"
              onClick={() => setMatchBy('exact')}
              className={`rounded-md px-2.5 py-1 font-medium ${
                matchBy === 'exact' ? 'bg-atlas-rose text-on-ink' : 'text-ink-muted'
              }`}
            >
              Forma exata (sem lematizar)
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScopeMode('adjacent')}
              className={`rounded-md px-2 py-1 font-medium ${
                scopeMode === 'adjacent' ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
              }`}
            >
              Adjacentes
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`rounded-md px-2 py-1 font-medium ${
                scopeMode === 'all' ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
              }`}
            >
              Todos
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-xs uppercase tracking-wide text-stone-300">
            {matchBy === 'lemma'
              ? `${scopeMode === 'all' ? 'stem_ovl' : 'adj_stem_ovl'} (lemas DELAF)`
              : 'Apenas forma exata'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.score, 3)}
          </div>
          <div className="text-[11px] text-teal-300">
            {current.matches} coincidências / {current.pairs} pares
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Arcos recuperados pela lematização
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-teal">
            +{Math.max(0, current.matches - exactBaseline.matches)}
          </div>
          <div className="text-[11px] text-ink-muted">
            Forma exata no mesmo texto: {formatPtNumber(exactBaseline.score, 3)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Lemas compartilhados
          </div>
          <div className="mt-1 font-code text-sm font-bold text-ink">
            {uniqueLemmas.length > 0 ? uniqueLemmas.join(', ') : 'Nenhum (0)'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {sentences.map((sent) => (
            <div key={sent.index} className="rounded-xl border border-rule bg-paper-card p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <span className="rounded bg-paper-muted px-2 py-0.5 font-code text-ink">
                  S{sent.index + 1}
                </span>
                <span>Palavras de conteúdo com lema DELAF (sem POS)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sent.tokens.map((tok) => {
                  const shared = linkedTokenIds.get(tok.id);
                  const color = shared ? LEMMA_COLORS[shared] ?? 'var(--color-atlas-teal)' : undefined;
                  return (
                    <span
                      key={tok.id}
                      style={{ color }}
                      className={`inline-flex flex-col items-center rounded-md border px-2 py-0.5 text-sm ${
                        color
                          ? 'border-current bg-current/[9.4%] font-semibold'
                          : tok.isContentWord
                            ? 'border-dashed border-stone-300 dark:border-rule bg-stone-50 dark:bg-paper text-ink'
                            : 'border-transparent text-ink-subtle'
                      }`}
                    >
                      <span>{tok.text}</span>
                      {tok.isContentWord && (
                        <span className="font-code text-[9.5px] opacity-80">
                          {matchBy === 'lemma' ? `→ ${tok.lemma ?? tok.text}` : tok.text.toLowerCase()}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4 lg:col-span-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Arcos entre sentenças ({matchBy === 'lemma' ? 'por lema' : 'forma exata'})
          </div>
          <svg viewBox="0 0 220 220" className="mt-2 w-full h-auto">
            {sentences.map((sent, i) => {
              const cy = 36 + i * 72;
              return (
                <g key={sent.index}>
                  <circle cx={40} cy={cy} r={16} fill="var(--color-ink)" />
                  <text
                    x={40}
                    y={cy}
                    dy="0.35em"
                    textAnchor="middle"
                    className="fill-on-ink font-code text-xs font-bold"
                  >
                    S{i + 1}
                  </text>
                </g>
              );
            })}
            {current.links.map((link, idx) => {
              const y1 = 36 + link.fromSentence * 72;
              const y2 = 36 + link.toSentence * 72;
              const offset = 68 + (link.toSentence - link.fromSentence) * 34 + (idx % 3) * 20;
              const color = LEMMA_COLORS[link.sharedLemma] ?? 'var(--color-atlas-teal)';
              return (
                <g key={`${link.fromTokenId}-${link.toTokenId}-${idx}`}>
                  <path
                    d={`M 56 ${y1} C ${offset} ${y1}, ${offset} ${y2}, 56 ${y2}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={2.4}
                    strokeDasharray={link.kind === 'global' ? '4 3' : undefined}
                  />
                  <text
                    x={Math.min(206, offset + 4)}
                    y={(y1 + y2) / 2}
                    dy="0.32em"
                    className="font-code text-[10px] font-semibold"
                    fill={color}
                  >
                    {link.sharedLemma}
                  </text>
                </g>
              );
            })}
            {current.links.length === 0 && (
              <text x={138} y={110} textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-xs font-medium">
                0 arcos detectados!
              </text>
            )}
          </svg>
          <p className="mt-2 text-xs text-ink-muted">
            {matchBy === 'exact' && sampleIdx === 0
              ? 'Sem lematizar, "médica/médicos", "paciente/pacientes" e "exames/exame" ficam invisíveis (0,000).'
              : sampleIdx === 1
                ? 'Mesmo com lematizador DELAF, sinônimos ("doutora" ↔ "especialistas") ainda zeram a métrica.'
                : `O lematizador DELAF (sem POS) recupera ${current.matches} elos flexionados em ${current.pairs} pares ${scopeMode === 'all' ? 'possíveis' : 'adjacentes'} (${formatPtNumber(current.score, 3)}).`}
          </p>
        </div>
      </div>
    </div>
  );
}

function AnaphoricCandidatesViewer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [windowSize, setWindowSize] = useState<5 | 1>(5);
  const [deduplicate, setDeduplicate] = useState(false);
  const [selectedPronounId, setSelectedPronounId] = useState<number | null>(null);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const sentences = sample.annotations.sentences;

  const official = useMemo(
    () => computeAnaphoricCandidates(sentences, { windowSize: 5, deduplicate: false }),
    [sentences]
  );
  const current = useMemo(
    () => computeAnaphoricCandidates(sentences, { windowSize, deduplicate }),
    [sentences, windowSize, deduplicate]
  );

  const activePronoun =
    current.perPronoun.find((p) => p.tokenId === selectedPronounId) ??
    current.perPronoun[current.perPronoun.length - 1] ??
    null;

  const activeLinks = useMemo(() => {
    if (!activePronoun) return current.links;
    return current.links.filter((l) => l.toTokenId === activePronoun.tokenId);
  }, [current.links, activePronoun]);

  const candidateTokenMap = useMemo(() => {
    const map = new Map<number, { isDuplicate: boolean }>();
    for (const l of activeLinks) {
      map.set(l.fromTokenId, { isDuplicate: l.isDuplicate });
    }
    return map;
  }, [activeLinks]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSampleIdx(idx);
                setSelectedPronounId(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A (Referente único · 1,000)'
                : 'Texto B (Teste oficial anaphoras.py · 5,667)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWindowSize(5)}
              className={`rounded-md px-2.5 py-1 font-medium ${
                windowSize === 5 ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
              }`}
            >
              5 sentenças (anaphoric_refs)
            </button>
            <button
              type="button"
              onClick={() => setWindowSize(1)}
              className={`rounded-md px-2.5 py-1 font-medium ${
                windowSize === 1 ? 'bg-atlas-teal text-on-ink' : 'text-ink-muted'
              }`}
            >
              1 sentença (adjacent_refs)
            </button>
          </div>
        </div>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-xs font-medium text-rose-950 dark:text-rose-100 sm:text-sm">
        <input
          type="checkbox"
          checked={deduplicate}
          onChange={(e) => setDeduplicate(e.target.checked)}
          className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
        />
        <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
        <span>Eliminar candidatos repetidos (correção da crítica oficial de anaphoras.py:290)</span>
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            {windowSize === 5 ? 'anaphoric_refs' : 'adjacent_refs'}{' '}
            {deduplicate ? '(deduplicado)' : '(oficial)'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.score, 3)}
          </div>
          {(deduplicate || windowSize === 1) && (
            <div className="text-[11px] text-amber-300">
              Oficial 5 frases s/ dedup: {formatPtNumber(official.score, 3)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Candidatos somados / Pronomes
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-purple">
            {current.totalCandidates} / {current.pronounCount}
          </div>
          <div className="text-[11px] text-ink-muted">
            {deduplicate
              ? `${current.duplicateCandidates} duplicata(s) removida(s)`
              : `${current.duplicateCandidates} repetição(ões) contada(s) em dobro`}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Inspecionar pronome anafórico
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {current.perPronoun.map((p) => (
              <button
                key={p.tokenId}
                type="button"
                onClick={() => setSelectedPronounId(p.tokenId)}
                className={`rounded-md border px-2 py-0.5 font-code text-xs font-semibold ${
                  activePronoun?.tokenId === p.tokenId
                    ? 'border-atlas-purple bg-atlas-purple text-on-ink'
                    : 'border-rule bg-paper-card text-ink hover:bg-paper-muted'
                }`}
              >
                S{p.sentenceIndex + 1}: {p.text} ({p.category}) → {p.candidateCount}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {sentences.map((sent) => (
            <div key={sent.index} className="rounded-xl border border-rule bg-paper-card p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <span className="rounded bg-paper-muted px-2 py-0.5 font-code text-ink">
                  S{sent.index + 1}
                </span>
                <span>
                  Substantivos DELAF compatíveis e pronomes das 26 regexes
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sent.tokens.map((tok) => {
                  const isAnaphor = tok.highlightTag === 'anaphor';
                  const isSelectedPron = activePronoun?.tokenId === tok.id;
                  const candInfo = candidateTokenMap.get(tok.id);
                  if (isAnaphor) {
                    return (
                      <button
                        key={tok.id}
                        type="button"
                        onClick={() => setSelectedPronounId(tok.id)}
                        title={tok.morphNote}
                        className={`inline-flex flex-col items-center rounded-md border px-2 py-0.5 text-sm font-bold transition-all ${
                          isSelectedPron
                            ? 'border-atlas-purple bg-atlas-purple text-on-ink ring-2 ring-purple-400/50'
                            : 'border-purple-400 dark:border-purple-600 bg-purple-50 dark:bg-purple-950/55 text-purple-950 dark:text-purple-100'
                        }`}
                      >
                        <span>{tok.text}</span>
                        <span className="font-code text-[9.5px] opacity-85">
                          PRO · {tok.genderNumber}
                        </span>
                      </button>
                    );
                  }
                  if (candInfo) {
                    return (
                      <span
                        key={tok.id}
                        title={tok.morphNote ?? `Candidato DELAF (${tok.genderNumber})`}
                        className={`inline-flex flex-col items-center rounded-md border px-2 py-0.5 text-sm font-semibold ${
                          candInfo.isDuplicate
                            ? 'border-dashed border-rose-500 bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100'
                            : 'border-teal-400 dark:border-teal-600 bg-teal-50 dark:bg-teal-950/55 text-teal-950 dark:text-teal-100'
                        }`}
                      >
                        <span>{tok.text}</span>
                        <span className="font-code text-[9.5px] opacity-85">
                          N · {tok.genderNumber}
                          {candInfo.isDuplicate ? ' · dup!' : ''}
                        </span>
                      </span>
                    );
                  }
                  return (
                    <span
                      key={tok.id}
                      className="rounded px-1 py-0.5 text-sm text-ink-subtle"
                    >
                      {tok.text}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4 lg:col-span-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Arcos para {activePronoun ? `"${activePronoun.text}" (S${activePronoun.sentenceIndex + 1})` : 'pronomes'}
          </div>
          <svg viewBox="0 0 220 260" className="w-full h-auto">
            {sentences.map((sent, i) => {
              const cy = 34 + i * 62;
              const isTarget = activePronoun?.sentenceIndex === i;
              return (
                <g key={sent.index}>
                  <circle
                    cx={36}
                    cy={cy}
                    r={16}
                    fill={isTarget ? 'var(--color-atlas-purple)' : 'var(--color-ink)'}
                  />
                  <text
                    x={36}
                    y={cy}
                    dy="0.35em"
                    textAnchor="middle"
                    className="fill-on-ink font-code text-xs font-bold"
                  >
                    S{i + 1}
                  </text>
                </g>
              );
            })}
            {activeLinks.map((link, idx) => {
              const y1 = 34 + link.fromSentence * 62;
              const y2 = 34 + link.toSentence * 62;
              const rank = activeLinks.slice(0, idx).filter(
                (other) => other.fromSentence === link.fromSentence
              ).length;
              const offset = 64 + (link.toSentence - link.fromSentence) * 28 + rank * 22;
              const color = link.isDuplicate
                ? 'var(--color-atlas-rose)'
                : 'var(--color-atlas-teal)';
              return (
                <path
                  key={`${link.fromTokenId}-${link.toTokenId}-${idx}`}
                  d={`M 52 ${y1} C ${offset} ${y1}, ${offset} ${y2}, 52 ${y2}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={link.isDuplicate ? 1.8 : 2.1}
                  strokeDasharray={link.isDuplicate ? '4 3' : undefined}
                  opacity={0.85}
                />
              );
            })}
            {activeLinks.length === 0 && (
              <text
                x={135}
                y={130}
                textAnchor="middle"
                className="fill-rose-700 dark:fill-rose-300 text-xs font-medium"
              >
                0 candidatos na janela!
              </text>
            )}
          </svg>
          <p className="text-xs text-ink-muted">
            {activeLinks.length > 0
              ? `Candidatos capturados (${activeLinks.length}): ${activeLinks.map((l) => l.nounText).join(', ')}.`
              : `Nenhum substantivo compatível encontrado na janela de ${windowSize} sentença(s).`}
          </p>
        </div>
      </div>
    </div>
  );
}

export function CohesionArcViewer({ metric }: CohesionArcViewerProps) {
  if (metric.visualization.interactivePreset === 'stem-lemma-overlap') {
    return <StemOverlapArcViewer metric={metric} />;
  }
  if (metric.visualization.interactivePreset === 'anaphora-5sent-candidates') {
    return <AnaphoricCandidatesViewer metric={metric} />;
  }
  return <ArgumentOverlapArcViewer metric={metric} />;
}

function ArgumentOverlapArcViewer({ metric }: CohesionArcViewerProps) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [scopeMode, setScopeMode] = useState<'adjacent' | 'all'>('adjacent');
  const [replaceWithSynonyms, setReplaceWithSynonyms] = useState(false);

  const sample = metric.contrastingExamples.samples[sampleIdx];

  const effectiveSentences: SentenceAnnotation[] = useMemo(() => {
    return sample.annotations.sentences.map((sent) => {
      if (sampleIdx === 0 && replaceWithSynonyms) {
        return {
          ...sent,
          tokens: sent.tokens.map((tok) => {
            const replacement = SYNONYM_REPLACEMENTS[tok.id];
            return replacement ? { ...tok, text: replacement } : tok;
          }),
        };
      }
      return sent;
    });
  }, [sample, sampleIdx, replaceWithSynonyms]);

  const result = useMemo(
    () =>
      computeArgumentOverlap(
        effectiveSentences.map((s) => s.tokens),
        scopeMode
      ),
    [effectiveSentences, scopeMode]
  );

  // Conjunto de token IDs ligados por pelo menos um arco
  const linkedTokenIds = useMemo(() => {
    const map = new Map<number, string>();
    for (const l of result.links) {
      map.set(l.fromTokenId, l.sharedLemma);
      map.set(l.toTokenId, l.sharedLemma);
    }
    return map;
  }, [result.links]);

  const uniqueLemmas = Array.from(new Set(result.links.map((l) => l.sharedLemma)));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSampleIdx(idx);
                if (idx === 1) setReplaceWithSynonyms(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (Repetição explícita)' : 'Texto B (Sinônimos e elipse)'}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setScopeMode('adjacent')}
            className={`rounded-md px-2.5 py-1 font-medium ${
              scopeMode === 'adjacent' ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
            }`}
          >
            Adjacentes (adj_arg_ovl)
          </button>
          <button
            type="button"
            onClick={() => setScopeMode('all')}
            className={`rounded-md px-2.5 py-1 font-medium ${
              scopeMode === 'all' ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
            }`}
          >
            Todos os pares (arg_ovl)
          </button>
        </div>
      </div>

      {sampleIdx === 0 && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
          <input
            type="checkbox"
            checked={replaceWithSynonyms}
            onChange={(e) => setReplaceWithSynonyms(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>
            Simular substituição por sinônimos (&quot;represa&quot;→&quot;manancial&quot;,
            &quot;água&quot;→&quot;líquido/recurso&quot;, &quot;técnicos&quot;→&quot;analistas&quot;)
          </span>
        </label>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Coincidências literais (matches)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-purple">
            {result.matches}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Pares de sentenças avaliados
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {result.pairs}
          </div>
        </div>
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-xs uppercase tracking-wide text-stone-300">
            {scopeMode === 'adjacent' ? 'adj_arg_ovl' : 'arg_ovl'} (matches / pares)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(result.score, 3)}
          </div>
        </div>
      </div>

      {/* Visualização em duas colunas: Sentenças anotadas + Diagrama SVG de arcos interfrasais */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {effectiveSentences.map((sent) => (
            <div
              key={sent.index}
              className="rounded-xl border border-rule bg-paper-card p-3.5"
            >
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <span className="rounded bg-paper-muted px-2 py-0.5 font-code text-ink">
                  S{sent.index + 1}
                </span>
                <span>
                  Argumentos (substantivos/pronomes):{' '}
                  {sent.tokens.filter((t) => t.highlightTag === 'arg').length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sent.tokens.map((tok) => {
                  const shared = linkedTokenIds.get(tok.id);
                  const isArg = tok.highlightTag === 'arg';
                  const color = shared ? LEMMA_COLORS[shared] ?? 'var(--color-atlas-purple)' : undefined;

                  return (
                    <span
                      key={tok.id}
                      style={{ color }}
                      className={`rounded-md border px-2 py-0.5 text-sm ${
                        color
                          ? 'border-current bg-current/[9.4%] font-semibold'
                          : isArg
                            ? 'border-dashed border-stone-400 dark:border-rule-strong bg-stone-50 dark:bg-paper text-ink'
                            : 'border-transparent text-ink-muted'
                      }`}
                    >
                      {tok.text}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Coluna direita: Diagrama de arcos entre sentenças */}
        <div className="rounded-xl border border-rule bg-paper p-4 lg:col-span-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Fluxo de arcos entre sentenças
          </div>
          <svg viewBox="0 0 220 260" className="mt-2 w-full h-auto">
            {effectiveSentences.map((sent, i) => {
              const cy = 34 + i * 64;
              return (
                <g key={sent.index}>
                  <circle cx={40} cy={cy} r={16} fill="var(--color-ink)" />
                  <text
                    x={40}
                    y={cy}
                    dy="0.35em"
                    textAnchor="middle"
                    className="fill-on-ink font-code text-xs font-bold"
                  >
                    S{i + 1}
                  </text>
                </g>
              );
            })}

            {result.links.map((link, idx) => {
              const y1 = 34 + link.fromSentence * 64;
              const y2 = 34 + link.toSentence * 64;
              const span = link.toSentence - link.fromSentence;
              const offset = 62 + span * 32 + (idx % 3) * 18;
              const color = LEMMA_COLORS[link.sharedLemma] ?? 'var(--color-atlas-purple)';
              return (
                <g key={`${link.fromTokenId}-${link.toTokenId}-${idx}`}>
                  <path
                    d={`M 56 ${y1} C ${offset} ${y1}, ${offset} ${y2}, 56 ${y2}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={link.kind === 'adjacent' ? 2.4 : 1.7}
                    strokeDasharray={link.kind === 'global' ? '4 3' : undefined}
                  />
                  <text
                    x={Math.min(208, offset + 4)}
                    y={(y1 + y2) / 2}
                    dy="0.32em"
                    className="font-code text-[10px] font-semibold"
                    fill={color}
                  >
                    {link.sharedLemma}
                  </text>
                </g>
              );
            })}

            {result.links.length === 0 && (
              <text
                x={135}
                y={130}
                textAnchor="middle"
                className="fill-rose-700 dark:fill-rose-300 text-xs font-medium"
              >
                0 arcos literais!
              </text>
            )}
          </svg>

          {uniqueLemmas.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {uniqueLemmas.map((lem) => (
                <span
                  key={lem}
                  style={{
                    borderColor: LEMMA_COLORS[lem] ?? 'var(--color-atlas-purple)',
                    color: LEMMA_COLORS[lem] ?? 'var(--color-atlas-purple)',
                  }}
                  className="rounded-full border bg-paper-card px-2 py-0.5 font-code text-[11px] font-medium"
                >
                  {lem}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-rose-900 dark:text-rose-100">
              Nenhuma forma idêntica repetida entre pares — apesar de o texto permanecer
              semanticamente coerente para leitores humanos.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
