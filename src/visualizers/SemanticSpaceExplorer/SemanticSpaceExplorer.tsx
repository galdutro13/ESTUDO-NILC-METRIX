import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { MetricRecord } from '../../schema/metric.schema';
import {
  computeLsaAdjacentMean,
  computeLsaGivenness,
} from '../../engine/cohesionMetrics';
import { formatPtNumber } from '../../engine/formatters';

interface SemanticSpaceExplorerProps {
  metric: MetricRecord;
}

const SENTENCE_COLORS = ['var(--color-atlas-teal)', 'var(--color-atlas-blue)', 'var(--color-atlas-purple)', 'var(--color-atlas-rose)'];

function LsaGivennessExplorer({ metric }: SemanticSpaceExplorerProps) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [stepIdx, setStepIdx] = useState<number>(2); // S3 por padrão (índice 2)

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const baseSem = sample.annotations.semanticMatrix!;
  const sentences = sample.annotations.sentences.map((s) => s.text);

  const result = useMemo(
    () => computeLsaGivenness(baseSem.topicVectors),
    [baseSem.topicVectors]
  );

  // Calcula projeção 2D normalizada do vetor acumulado S0..S_{stepIdx-1}
  const activeStep = result.steps[Math.max(0, Math.min(stepIdx - 1, result.steps.length - 1))];
  const cumulative2D = useMemo(() => {
    let sx = 0;
    let sy = 0;
    for (let k = 0; k < stepIdx; k++) {
      sx += baseSem.projected2D[k].x;
      sy += baseSem.projected2D[k].y;
    }
    const norm = Math.sqrt(sx * sx + sy * sy) || 1;
    return { x: sx / norm, y: sy / norm };
  }, [baseSem.projected2D, stepIdx]);

  const target2D = baseSem.projected2D[stepIdx];
  const cx = 135;
  const cy = 135;
  const radius = 98;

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
                setStepIdx(2);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A (Retomada ancorada · 0,935)'
                : 'Texto B (Domínios ortogonais · 0,221)'}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5 text-xs">
          {[1, 2, 3].map((sIdx) => (
            <button
              key={sIdx}
              type="button"
              onClick={() => setStepIdx(sIdx)}
              className={`rounded-md px-2.5 py-1 font-code font-semibold ${
                stepIdx === sIdx ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
              }`}
            >
              Inspecionar S{sIdx + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-xs uppercase tracking-wide text-stone-300">
            lsa_givenness_mean (S1..S&#x1D62;&#x208B;&#x2081;)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(result.givennessMean, 4)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Contraste lsa_adj_mean (só vizinha)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-blue">
            {formatPtNumber(result.adjacentMean, 4)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Givenness / Novidade em S{stepIdx + 1}
          </div>
          <div className="mt-1 font-code text-xl font-bold text-atlas-purple">
            {formatPtNumber(activeStep.givenness, 3)}{' '}
            <span className="text-xs font-normal text-ink-muted">
              (novo: {formatPtNumber(activeStep.novelty, 3)})
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-6 space-y-3">
          <div className="text-xs font-semibold text-ink">
            Progressão acumulada: Informação Dada vs. Novidade (S2 → S4)
          </div>
          {result.steps.map((st) => {
            const isSel = st.sentenceIndex === stepIdx;
            return (
              <button
                key={st.sentenceIndex}
                type="button"
                onClick={() => setStepIdx(st.sentenceIndex)}
                className={`w-full rounded-xl border p-3 text-left transition-all ${
                  isSel ? 'border-atlas-purple bg-purple-soft/40' : 'border-rule bg-paper'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-code font-bold text-ink">
                    S{st.sentenceIndex + 1} frente a S1..S{st.sentenceIndex}
                  </span>
                  <span className="font-code font-semibold text-atlas-purple">
                    givenness = {formatPtNumber(st.givenness, 3)} · adj ={' '}
                    {formatPtNumber(st.adjacentCosine, 3)}
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-rose-100 dark:bg-rose-900/65">
                  <div
                    style={{ width: `${Math.round(Math.max(0, st.givenness) * 100)}%` }}
                    className="h-full rounded-full bg-atlas-purple transition-all"
                  />
                </div>
                <p className="mt-1.5 text-xs text-ink-muted">{sentences[st.sentenceIndex]}</p>
              </button>
            );
          })}
          <div className="rounded-lg border border-rule-soft bg-paper p-2.5 text-xs text-ink-muted">
            <strong className="font-code text-ink">S1 (âncora inicial):</strong>{' '}
            {sentences[0]}
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-6 flex flex-col justify-between">
          <div className="text-xs font-semibold text-ink">
            Vetor da sentença S{stepIdx + 1} vs. Histórico Acumulado (S1..S{stepIdx})
          </div>
          <svg viewBox="0 0 270 270" className="mx-auto my-2 w-full max-w-[280px] h-auto">
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="var(--color-paper)"
              stroke="var(--color-rule)"
              strokeDasharray="4 4"
            />
            <line x1={cx - radius - 10} y1={cy} x2={cx + radius + 10} y2={cy} stroke="var(--color-rule)" />
            <line x1={cx} y1={cy - radius - 10} x2={cx} y2={cy + radius + 10} stroke="var(--color-rule)" />

            {/* Vetores individuais das sentenças */}
            {baseSem.projected2D.map((pt, idx) => {
              const tx = cx + pt.x * radius;
              const ty = cy - pt.y * radius;
              const isTarget = idx === stepIdx;
              const isPast = idx < stepIdx;
              const color = SENTENCE_COLORS[idx];
              return (
                <g key={idx}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={tx}
                    y2={ty}
                    stroke={color}
                    strokeWidth={isTarget ? 3.2 : 1.5}
                    opacity={isTarget ? 1 : isPast ? 0.55 : 0.2}
                  />
                  <circle
                    cx={tx}
                    cy={ty}
                    r={isTarget ? 6 : 3.8}
                    fill={color}
                    stroke="var(--color-paper-card)"
                    strokeWidth={1.5}
                  />
                  <text
                    x={cx + pt.x * (radius + 16)}
                    y={cy - pt.y * (radius + 16)}
                    dy="0.33em"
                    textAnchor="middle"
                    className="font-code text-[10.5px] font-bold"
                    fill={color}
                  >
                    S{idx + 1}
                  </text>
                </g>
              );
            })}

            {/* Vetor acumulado S1..S_{stepIdx} */}
            <line
              x1={cx}
              y1={cy}
              x2={cx + cumulative2D.x * radius}
              y2={cy - cumulative2D.y * radius}
              stroke="var(--color-ink)"
              strokeWidth={3}
              strokeDasharray="6 3"
            />
            <circle
              cx={cx + cumulative2D.x * radius}
              cy={cy - cumulative2D.y * radius}
              r={5.5}
              fill="var(--color-ink)"
              stroke="var(--color-paper-card)"
              strokeWidth={1.5}
            />
            {target2D && (
              <polygon
                points={`${cx},${cy} ${cx + cumulative2D.x * radius * 0.45},${cy - cumulative2D.y * radius * 0.45} ${cx + target2D.x * radius * 0.45},${cy - target2D.y * radius * 0.45}`}
                fill="var(--color-atlas-purple)"
                opacity={0.22}
              />
            )}
            <circle cx={cx} cy={cy} r={3} fill="var(--color-ink)" />
          </svg>
          <p className="text-xs text-ink-muted">
            A linha tracejada preta representa o vetor acumulado de{' '}
            <strong className="font-code">tokens[:{stepIdx}]</strong> (concatenação de{' '}
            {Array.from({ length: stepIdx }, (_, k) => `S${k + 1}`).join(' ∪ ')}, conforme{' '}
            <code className="font-code">lsa.py:265-270</code>).
          </p>
        </div>
      </div>
    </div>
  );
}

export function SemanticSpaceExplorer({ metric }: SemanticSpaceExplorerProps) {
  if (metric.visualization.interactivePreset === 'lsa-givenness-cumulative') {
    return <LsaGivennessExplorer metric={metric} />;
  }
  return <LsaAdjacentExplorer metric={metric} />;
}

function LsaAdjacentExplorer({ metric }: SemanticSpaceExplorerProps) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [selectedPair, setSelectedPair] = useState<[number, number]>([0, 1]);
  const [negationTrap, setNegationTrap] = useState(false);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const baseSem = sample.annotations.semanticMatrix!;

  const { sentences, topicVectors, projected2D } = useMemo(() => {
    const baseSents = sample.annotations.sentences.map((s) => s.text);
    if (negationTrap) {
      return {
        sentences: [
          'O telescópio espacial captou a luz de galáxias remotas.',
          'O telescópio espacial NÃO captou nenhuma luz de galáxias remotas.',
          baseSents[2],
          baseSents[3],
        ],
        topicVectors: [
          [0.91, 0.35, 0.18, 0.12],
          [0.90, 0.36, 0.20, 0.14], // Quase colinear: "não/nenhuma" quase não altera o vetor LSA!
          baseSem.topicVectors[2],
          baseSem.topicVectors[3],
        ],
        projected2D: [
          { sentenceIndex: 0, x: 0.95, y: 0.31 },
          { sentenceIndex: 1, x: 0.91, y: 0.41 },
          { sentenceIndex: 2, x: 0.78, y: 0.62 },
          baseSem.projected2D[3],
        ],
      };
    }
    return {
      sentences: baseSents,
      topicVectors: baseSem.topicVectors,
      projected2D: baseSem.projected2D,
    };
  }, [sample, baseSem, negationTrap]);

  const lsa = useMemo(() => computeLsaAdjacentMean(topicVectors), [topicVectors]);
  const [iSel, jSel] = selectedPair;
  const pairCos = lsa.matrix[iSel]?.[jSel] ?? 0;
  const angleDeg = (Math.acos(Math.min(1, Math.max(-1, pairCos))) * 180) / Math.PI;

  const p1 = projected2D[iSel];
  const p2 = projected2D[jSel];
  const cx = 135;
  const cy = 135;
  const radius = 98;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setNegationTrap(false);
                setSampleIdx(idx);
                setSelectedPair([0, 1]);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                !negationTrap && sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (Mesmo campo semântico)' : 'Texto B (Saltos desconexos)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100 sm:text-sm">
          <input
            type="checkbox"
            checked={negationTrap}
            onChange={(e) => {
              setNegationTrap(e.target.checked);
              setSelectedPair([0, 1]);
            }}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>Armadilha da negação (S2 contradiz S1)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-xs uppercase tracking-wide text-stone-300">
            lsa_adj_mean (pares adjacentes)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(lsa.adjacentMean, 4)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Par selecionado S{iSel + 1} ↔ S{jSel + 1}
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-purple">
            cos(θ) = {formatPtNumber(pairCos, 3)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Ângulo θ dos vetores em 4D
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {formatPtNumber(angleDeg, 1)}°
          </div>
        </div>
      </div>

      {/* Heatmap + Projeção 2D sincronizados */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Matriz de cosseno */}
        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
            <span className="font-semibold text-ink">
              Matriz de Similaridade (clique em um par)
            </span>
            <span>Borda roxa = pares adjacentes</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center font-code text-xs">
            <div />
            {sentences.map((_, col) => (
              <div key={col} className="py-1 font-semibold text-ink-muted">
                S{col + 1}
              </div>
            ))}

            {lsa.matrix.map((row, r) => (
              <div key={r} className="contents">
                <div className="flex items-center justify-center font-semibold text-ink-muted">
                  S{r + 1}
                </div>
                {row.map((val, c) => {
                  const isDiag = r === c;
                  const isAdj = Math.abs(r - c) === 1;
                  const isSelected =
                    (r === iSel && c === jSel) || (r === jSel && c === iSel);
                  const alpha = isDiag ? 0.08 : Math.max(0.12, val);
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={isDiag}
                      onClick={() => setSelectedPair([Math.min(r, c), Math.max(r, c)])}
                      style={{
                        backgroundColor: isDiag
                          ? 'var(--color-paper-muted)'
                          : `rgb(var(--matrix-rgb) / ${alpha * 0.72})`,
                      }}
                      className={`rounded-lg py-3 font-semibold transition-all ${
                        isDiag
                          ? 'text-stone-400 dark:text-ink-muted cursor-default'
                          : val > 0.65
                            ? 'text-white'
                            : 'text-ink'
                      } ${isAdj ? 'ring-2 ring-atlas-purple' : ''} ${
                        isSelected ? 'scale-105 ring-2 ring-ink ring-offset-1 dark:ring-offset-paper-card' : ''
                      }`}
                    >
                      {val.toFixed(2)}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-1.5 text-xs">
            {sentences.map((s, idx) => (
              <div
                key={idx}
                className={`rounded-lg border px-2.5 py-1.5 ${
                  idx === iSel || idx === jSel
                    ? 'border-ink bg-paper text-ink'
                    : 'border-transparent text-ink-muted'
                }`}
              >
                <span
                  style={{ backgroundColor: SENTENCE_COLORS[idx] }}
                  className="mr-2 inline-block h-2 w-2 rounded-full"
                />
                <strong className="font-code">S{idx + 1}:</strong> {s}
              </div>
            ))}
          </div>
        </div>

        {/* Plano vetorial 2D */}
        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-6 flex flex-col justify-between">
          <div className="text-xs font-semibold text-ink">
            Projeção 2D ilustrativa (os ângulos podem diferir dos calculados em 4D)
          </div>

          <svg viewBox="0 0 270 270" className="mx-auto my-2 w-full max-w-[280px] h-auto">
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="var(--color-paper)"
              stroke="var(--color-rule)"
              strokeDasharray="4 4"
            />
            <line x1={cx - radius - 10} y1={cy} x2={cx + radius + 10} y2={cy} stroke="var(--color-rule)" />
            <line x1={cx} y1={cy - radius - 10} x2={cx} y2={cy + radius + 10} stroke="var(--color-rule)" />

            {/* Arco angular entre p1 e p2 */}
            {p1 && p2 && (
              <polygon
                points={`${cx},${cy} ${cx + p1.x * radius * 0.45},${cy - p1.y * radius * 0.45} ${cx + p2.x * radius * 0.45},${cy - p2.y * radius * 0.45}`}
                fill="var(--color-atlas-purple)"
                opacity={0.22}
              />
            )}

            {projected2D.map((pt, idx) => {
              const tx = cx + pt.x * radius;
              const ty = cy - pt.y * radius;
              const isSelected = idx === iSel || idx === jSel;
              const color = SENTENCE_COLORS[idx];
              return (
                <g key={idx}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={tx}
                    y2={ty}
                    stroke={color}
                    strokeWidth={isSelected ? 3 : 1.6}
                    opacity={isSelected ? 1 : 0.4}
                  />
                  <circle
                    cx={tx}
                    cy={ty}
                    r={isSelected ? 6 : 4}
                    fill={color}
                    stroke="var(--color-paper-card)"
                    strokeWidth={1.5}
                  />
                  <text
                    x={cx + pt.x * (radius + 17)}
                    y={cy - pt.y * (radius + 17)}
                    dy="0.33em"
                    textAnchor="middle"
                    className="font-code text-[11px] font-bold"
                    fill={color}
                  >
                    S{idx + 1}
                  </text>
                </g>
              );
            })}

            <circle cx={cx} cy={cy} r={3} fill="var(--color-ink)" />
          </svg>

          {negationTrap ? (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/55 p-3 text-xs text-rose-950 dark:text-rose-100">
              <strong>Armadilha ativa:</strong> S1 e S2 afirmam o <em>oposto exato</em>, mas
              compartilham as mesmas palavras de conteúdo (&quot;telescópio, espacial, luz,
              galáxias, remotas&quot;). No espaço LSA, seus vetores ficam quase sobrepostos (
              <strong>cos(θ) = {formatPtNumber(lsa.matrix[0][1], 3)}</strong>)!
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Vetores apontando para a mesma direção formam ângulo pequeno (θ próximo de 0°,
              cosseno perto de 1). Domínios desconexos tendem à ortogonalidade (θ ≈ 90°, cosseno
              próximo de 0).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
