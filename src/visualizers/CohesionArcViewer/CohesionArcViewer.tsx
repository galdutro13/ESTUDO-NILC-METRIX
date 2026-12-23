import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { MetricRecord, SentenceAnnotation } from '../../schema/metric.schema';
import {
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
  represa: '#0F766E',
  água: '#1D4ED8',
  estação: '#7E22CE',
  técnicos: '#B45309',
  médico: '#0F766E',
  paciente: '#1D4ED8',
  exame: '#7E22CE',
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DEC9] pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSampleIdx(idx)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-[#181A1F] text-white'
                  : 'bg-[#F3EFE7] text-[#343944] hover:bg-[#E8E1D3]'
              }`}
            >
              {idx === 0 ? 'Texto A (Flexões morfológicas)' : 'Texto B (Sinônimos)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E4DEC9] bg-[#FAF8F4] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMatchBy('lemma')}
              className={`rounded-md px-2.5 py-1 font-medium ${
                matchBy === 'lemma' ? 'bg-[#0F766E] text-white' : 'text-[#4E5460]'
              }`}
            >
              Lema DELAF ({scopeMode === 'all' ? 'stem_ovl' : 'adj_stem_ovl'})
            </button>
            <button
              type="button"
              onClick={() => setMatchBy('exact')}
              className={`rounded-md px-2.5 py-1 font-medium ${
                matchBy === 'exact' ? 'bg-[#BE123C] text-white' : 'text-[#4E5460]'
              }`}
            >
              Forma exata (sem lematizar)
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-[#E4DEC9] bg-[#FAF8F4] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScopeMode('adjacent')}
              className={`rounded-md px-2 py-1 font-medium ${
                scopeMode === 'adjacent' ? 'bg-[#7E22CE] text-white' : 'text-[#4E5460]'
              }`}
            >
              Adjacentes
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`rounded-md px-2 py-1 font-medium ${
                scopeMode === 'all' ? 'bg-[#7E22CE] text-white' : 'text-[#4E5460]'
              }`}
            >
              Todos
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-xs uppercase tracking-wide text-[#4E5460]">
            Arcos recuperados pela lematização
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#0F766E]">
            +{Math.max(0, current.matches - exactBaseline.matches)}
          </div>
          <div className="text-[11px] text-[#4E5460]">
            Forma exata no mesmo texto: {formatPtNumber(exactBaseline.score, 3)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-xs uppercase tracking-wide text-[#4E5460]">
            Lemas compartilhados
          </div>
          <div className="mt-1 font-code text-sm font-bold text-[#181A1F]">
            {uniqueLemmas.length > 0 ? uniqueLemmas.join(', ') : 'Nenhum (0)'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {sentences.map((sent) => (
            <div key={sent.index} className="rounded-xl border border-[#E4DEC9] bg-white p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
                <span className="rounded bg-[#F3EFE7] px-2 py-0.5 font-code text-[#181A1F]">
                  S{sent.index + 1}
                </span>
                <span>Palavras de conteúdo com lema DELAF (sem POS)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sent.tokens.map((tok) => {
                  const shared = linkedTokenIds.get(tok.id);
                  const color = shared ? LEMMA_COLORS[shared] ?? '#0F766E' : undefined;
                  return (
                    <span
                      key={tok.id}
                      style={
                        color
                          ? { backgroundColor: `${color}18`, borderColor: color, color }
                          : undefined
                      }
                      className={`inline-flex flex-col items-center rounded-md border px-2 py-0.5 text-sm ${
                        color
                          ? 'font-semibold'
                          : tok.isContentWord
                            ? 'border-dashed border-stone-300 bg-stone-50 text-[#181A1F]'
                            : 'border-transparent text-[#6B7280]'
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

        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-4 lg:col-span-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
            Arcos entre sentenças ({matchBy === 'lemma' ? 'por lema' : 'forma exata'})
          </div>
          <svg viewBox="0 0 220 220" className="mt-2 w-full h-auto">
            {sentences.map((sent, i) => {
              const cy = 36 + i * 72;
              return (
                <g key={sent.index}>
                  <circle cx={40} cy={cy} r={16} fill="#181A1F" />
                  <text
                    x={40}
                    y={cy}
                    dy="0.35em"
                    textAnchor="middle"
                    className="fill-white font-code text-xs font-bold"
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
              const color = LEMMA_COLORS[link.sharedLemma] ?? '#0F766E';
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
              <text x={138} y={110} textAnchor="middle" className="fill-rose-700 text-xs font-medium">
                0 arcos detectados!
              </text>
            )}
          </svg>
          <p className="mt-2 text-xs text-[#4E5460]">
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

export function CohesionArcViewer({ metric }: CohesionArcViewerProps) {
  if (metric.visualization.interactivePreset === 'stem-lemma-overlap') {
    return <StemOverlapArcViewer metric={metric} />;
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DEC9] pb-4">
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
                  ? 'bg-[#181A1F] text-white'
                  : 'bg-[#F3EFE7] text-[#343944] hover:bg-[#E8E1D3]'
              }`}
            >
              {idx === 0 ? 'Texto A (Repetição explícita)' : 'Texto B (Sinônimos e elipse)'}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-[#E4DEC9] bg-[#FAF8F4] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setScopeMode('adjacent')}
            className={`rounded-md px-2.5 py-1 font-medium ${
              scopeMode === 'adjacent' ? 'bg-[#7E22CE] text-white' : 'text-[#4E5460]'
            }`}
          >
            Adjacentes (adj_arg_ovl)
          </button>
          <button
            type="button"
            onClick={() => setScopeMode('all')}
            className={`rounded-md px-2.5 py-1 font-medium ${
              scopeMode === 'all' ? 'bg-[#7E22CE] text-white' : 'text-[#4E5460]'
            }`}
          >
            Todos os pares (arg_ovl)
          </button>
        </div>
      </div>

      {sampleIdx === 0 && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-sm text-rose-950">
          <input
            type="checkbox"
            checked={replaceWithSynonyms}
            onChange={(e) => setReplaceWithSynonyms(e.target.checked)}
            className="h-4 w-4 accent-rose-700"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700" />
          <span>
            Simular substituição por sinônimos (&quot;represa&quot;→&quot;manancial&quot;,
            &quot;água&quot;→&quot;líquido/recurso&quot;, &quot;técnicos&quot;→&quot;analistas&quot;)
          </span>
        </label>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-xs uppercase tracking-wide text-[#4E5460]">
            Coincidências literais (matches)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#7E22CE]">
            {result.matches}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-xs uppercase tracking-wide text-[#4E5460]">
            Pares de sentenças avaliados
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#181A1F]">
            {result.pairs}
          </div>
        </div>
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
              className="rounded-xl border border-[#E4DEC9] bg-white p-3.5"
            >
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
                <span className="rounded bg-[#F3EFE7] px-2 py-0.5 font-code text-[#181A1F]">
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
                  const color = shared ? LEMMA_COLORS[shared] ?? '#7E22CE' : undefined;

                  return (
                    <span
                      key={tok.id}
                      style={
                        color
                          ? {
                              backgroundColor: `${color}18`,
                              borderColor: color,
                              color,
                            }
                          : undefined
                      }
                      className={`rounded-md border px-2 py-0.5 text-sm ${
                        color
                          ? 'font-semibold'
                          : isArg
                            ? 'border-dashed border-stone-400 bg-stone-50 text-[#181A1F]'
                            : 'border-transparent text-[#4E5460]'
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-4 lg:col-span-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
            Fluxo de arcos entre sentenças
          </div>
          <svg viewBox="0 0 220 260" className="mt-2 w-full h-auto">
            {effectiveSentences.map((sent, i) => {
              const cy = 34 + i * 64;
              return (
                <g key={sent.index}>
                  <circle cx={40} cy={cy} r={16} fill="#181A1F" />
                  <text
                    x={40}
                    y={cy}
                    dy="0.35em"
                    textAnchor="middle"
                    className="fill-white font-code text-xs font-bold"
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
              const color = LEMMA_COLORS[link.sharedLemma] ?? '#7E22CE';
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
                className="fill-rose-700 text-xs font-medium"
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
                    borderColor: LEMMA_COLORS[lem] ?? '#7E22CE',
                    color: LEMMA_COLORS[lem] ?? '#7E22CE',
                  }}
                  className="rounded-full border bg-white px-2 py-0.5 font-code text-[11px] font-medium"
                >
                  {lem}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-rose-900">
              Nenhuma forma idêntica repetida entre pares — apesar de o texto permanecer
              semanticamente coerente para leitores humanos.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
