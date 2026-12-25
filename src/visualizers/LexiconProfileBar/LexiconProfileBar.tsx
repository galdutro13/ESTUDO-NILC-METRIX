import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { MetricRecord } from '../../schema/metric.schema';
import { computeLexiconProfile } from '../../engine/lexiconProfile';
import {
  computeAgeOfAcquisitionMean,
  computeBrwacZipfMean,
  computeMinBrwacZipf,
  computeTepAmbiguity,
  computeVerbHypernyms,
} from '../../engine/lexicalResources';
import { formatPtNumber, formatPtPercent } from '../../engine/formatters';

interface LexiconProfileBarProps {
  metric: MetricRecord;
}

const SCALE_COLORS = {
  rose: { bg: 'var(--color-rose-soft)', border: 'var(--color-rose-edge)', text: 'var(--color-rose-label)' },
  amber: { bg: 'var(--color-amber-soft)', border: 'var(--color-amber-edge)', text: 'var(--color-amber-label)' },
  green: { bg: 'var(--color-green-soft)', border: 'var(--color-green-edge)', text: 'var(--color-green-label)' },
  blue: { bg: 'var(--color-blue-soft)', border: 'var(--color-blue-edge)', text: 'var(--color-blue-label)' },
  teal: { bg: 'var(--color-teal-soft)', border: 'var(--color-teal-edge)', text: 'var(--color-teal-label)' },
};

function getScaleStyle(
  score: number,
  mode: 'concreteness' | 'zipf' | 'tep'
): { bg: string; border: string; text: string } {
  if (mode === 'tep') {
    // No TeP: poucos sentidos (1-2) = técnico/monossêmico; muitos (10+) = verbo leve hiperpolissêmico
    if (score >= 10) return SCALE_COLORS.rose;
    if (score >= 5) return SCALE_COLORS.amber;
    if (score >= 2) return SCALE_COLORS.green;
    return SCALE_COLORS.blue;
  }
  if (score < 2.5) return SCALE_COLORS.rose;
  if (score < 4.0) return SCALE_COLORS.amber;
  if (score < 5.5) return SCALE_COLORS.green;
  return SCALE_COLORS.teal;
}

function BrwacZipfExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [excludeOov, setExcludeOov] = useState(false);

  const activeSample = metric.contrastingExamples.samples[sampleIdx];
  const activeTokens = useMemo(
    () => activeSample.annotations.sentences.flatMap((s) => s.tokens),
    [activeSample]
  );

  const official = useMemo(
    () => computeBrwacZipfMean(activeTokens, { excludeOov: false }),
    [activeTokens]
  );
  const current = useMemo(
    () => computeBrwacZipfMean(activeTokens, { excludeOov }),
    [activeTokens, excludeOov]
  );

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
              {idx === 0
                ? 'Texto A (Frequente · Zipf 5,07)'
                : 'Texto B (Raro + 2 OOV · Zipf 2,57)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100 sm:text-sm">
          <input
            type="checkbox"
            checked={excludeOov}
            onChange={(e) => setExcludeOov(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>Excluir OOV do denominador (como faz concretude_mean)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            cw_freq_brwac {excludeOov ? '(sem OOV)' : '(oficial: OOV = 0)'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.mean, 3)}
          </div>
          {excludeOov && official.oovWords > 0 && (
            <div className="text-[11px] text-teal-300">
              Δ vs. oficial: +{formatPtNumber(current.mean - official.mean, 3)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Mínimo Zipf (gargalo)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
            {formatPtNumber(current.minZipf, 2)}
          </div>
          <div className="text-[11px] text-ink-muted">Palavra mais rara / OOV</div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Termos OOV (= 0,0 no oficial)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-amber">
            {official.oovWords} / {official.totalContentWords}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/55 p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-amber-900 dark:text-amber-100">
            Média linear bruta (Zipf sem log!)
          </div>
          <div className="mt-1 font-code text-xl font-bold text-amber-950 dark:text-amber-100">
            {formatPtNumber(current.linearRawMean, 0)}
          </div>
          <div className="text-[11px] text-amber-800 dark:text-amber-200">Dominada por 1 palavra comum</div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Frequência Zipf (1–7) por palavra de conteúdo ({activeSample.labelPt})
          </span>
          <span>Passe o cursor para ver a contagem bruta estimada no BrWaC</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-ink-subtle">
                  {tok.text}
                </span>
              );
            }
            const isOov = tok.lexiconScore === null || tok.lexiconScore === undefined;
            if (isOov) {
              return (
                <span
                  key={tok.id}
                  title={`Chave "${tok.text.toLowerCase()}_${tok.pos}" ausente no BrWaC → recebe 0,0 no código oficial`}
                  className="inline-flex flex-col items-center rounded-lg border border-dashed border-rose-500 bg-rose-50 dark:bg-rose-950/55 px-2.5 py-1 text-sm font-semibold text-rose-950 dark:text-rose-100"
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[10px]">
                    {excludeOov ? 'OOV (excluída)' : 'OOV → 0,00'}
                  </span>
                </span>
              );
            }
            const style = getScaleStyle(tok.lexiconScore!, 'zipf');
            return (
              <span
                key={tok.id}
                style={{
                  backgroundColor: style.bg,
                  borderColor: style.border,
                  color: style.text,
                }}
                title={`Zipf: ${formatPtNumber(tok.lexiconScore!, 2)} · Freq. bruta estimada: ${formatPtNumber(tok.rawFreq ?? 0, 0)}`}
                className="inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-medium"
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px]">
                  Zipf {formatPtNumber(tok.lexiconScore!, 2)}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TepAmbiguityExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [excludeLightVerbs, setExcludeLightVerbs] = useState(false);

  const activeSample = metric.contrastingExamples.samples[sampleIdx];
  const activeTokens = useMemo(
    () => activeSample.annotations.sentences.flatMap((s) => s.tokens),
    [activeSample]
  );

  const official = useMemo(
    () => computeTepAmbiguity(activeTokens, { excludeLightVerbs: false }),
    [activeTokens]
  );
  const current = useMemo(
    () => computeTepAmbiguity(activeTokens, { excludeLightVerbs }),
    [activeTokens, excludeLightVerbs]
  );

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
              {idx === 0
                ? 'Texto A (Cotidiano · 8,53 sentidos!)'
                : 'Texto B (Laudo técnico · 1,36 sentidos!)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100 sm:text-sm">
          <input
            type="checkbox"
            checked={excludeLightVerbs}
            onChange={(e) => setExcludeLightVerbs(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>Remover verbos leves hiperpolissêmicos (dar, fazer, passar, pegar)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            content_words_ambiguity
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.meanSenses, 2)} sentidos
          </div>
          {excludeLightVerbs && current.excludedLightVerbs > 0 && (
            <div className="text-[11px] text-amber-300">
              Δ vs. oficial: {formatPtNumber(current.meanSenses - official.meanSenses, 2)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Total de acepções no TeP 2.0
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-amber">
            {current.totalSenses}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Ocorrências com lema (incluindo OOV no TeP)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {current.coveredWords + current.oovWords} ({current.oovWords} OOV)
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Número de sentidos (synsets) por palavra no TeP 2.0
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-blue-soft px-1.5 py-0.5 text-blue-label">1 (monoss.)</span>
            <span className="rounded bg-green-soft px-1.5 py-0.5 text-green-label">2–4</span>
            <span className="rounded bg-amber-soft px-1.5 py-0.5 text-amber-label">5–9</span>
            <span className="rounded bg-rose-soft px-1.5 py-0.5 text-rose-label">10+ (hiperpoliss.)</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-ink-subtle">
                  {tok.text}
                </span>
              );
            }
            if (tok.lemma == null || !tok.lexiconScore) {
              return (
                <span
                  key={tok.id}
                  className="inline-flex flex-col items-center rounded-lg border border-dashed border-slate-400 dark:border-rule-strong bg-slate-100 dark:bg-paper-muted px-2.5 py-1 text-sm text-slate-600 dark:text-ink-body"
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[10px]">{tok.lemma == null ? 'Sem lema · excluída' : 'OOV TeP · 0 sentidos'}</span>
                </span>
              );
            }
            const lemma = (tok.lemma ?? tok.text).toLowerCase();
            const isExcluded =
              excludeLightVerbs &&
              tok.pos === 'V' &&
              ['dar', 'fazer', 'passar', 'pegar', 'ser', 'ter', 'ir'].includes(lemma);
            const style = getScaleStyle(tok.lexiconScore!, 'tep');

            return (
              <span
                key={tok.id}
                style={
                  isExcluded
                    ? undefined
                    : {
                        backgroundColor: style.bg,
                        borderColor: style.border,
                        color: style.text,
                      }
                }
                className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-medium ${
                  isExcluded ? 'border-dashed border-stone-300 dark:border-rule bg-stone-50 dark:bg-paper text-stone-400 dark:text-ink-muted line-through' : ''
                }`}
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px]">
                  {tok.lexiconScore} {tok.lexiconScore === 1 ? 'sentido' : 'sentidos'}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AgeOfAcquisitionExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [showConcreteness, setShowConcreteness] = useState(true);
  const [imputeOov, setImputeOov] = useState(false);

  const activeSample = metric.contrastingExamples.samples[sampleIdx];
  const activeTokens = useMemo(
    () => activeSample.annotations.sentences.flatMap((s) => s.tokens),
    [activeSample]
  );

  const official = useMemo(
    () => computeAgeOfAcquisitionMean(activeTokens, { imputeOov: false }),
    [activeTokens]
  );
  const current = useMemo(
    () => computeAgeOfAcquisitionMean(activeTokens, { imputeOov, oovValue: 7.0 }),
    [activeTokens, imputeOov]
  );

  const aoaStyle = (score: number) => {
    // Em AoA: menor (1-3) = precoce/fácil (verde/teal); maior (5.5-7) = tardio/complexo (rosa)
    if (score <= 3.0) return SCALE_COLORS.teal;
    if (score <= 4.5) return SCALE_COLORS.green;
    if (score <= 5.5) return SCALE_COLORS.amber;
    return SCALE_COLORS.rose;
  };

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
              {idx === 0
                ? 'Texto A (Abstrato-precoce · AoA 2,76)'
                : 'Texto B (Concreto-tardio · AoA 5,86)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-teal-100">
            <input
              type="checkbox"
              checked={showConcreteness}
              onChange={(e) => setShowConcreteness(e.target.checked)}
              className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
            />
            <span>Revelar Concretude lado a lado (dupla dissociação)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={imputeOov}
              onChange={(e) => setImputeOov(e.target.checked)}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <span>Imputar AoA = 7,0 para palavras OOV</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            idade_aquisicao_mean (1–7)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.meanAoA, 3)}
          </div>
          {imputeOov && current.oovWords > 0 && (
            <div className="text-[11px] text-amber-300">
              Oficial (OOV excluído): {formatPtNumber(official.meanAoA, 3)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            concretude_mean no mesmo texto
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-teal">
            {formatPtNumber(current.meanConcreteness, 2)} / 7
          </div>
          <div className="text-[11px] text-ink-muted">
            {sampleIdx === 0
              ? 'Baixa concretude, porém aquisição infantil!'
              : 'Altíssima concretude, porém aquisição tardia!'}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Cobertura do léxico (26.874 lemas)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {current.coveredWords} / {current.totalContentWords}{' '}
            <span className="text-xs font-normal text-rose-700 dark:text-rose-300">({current.oovWords} OOV)</span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Faixa etária (AoA) {showConcreteness ? 'vs. Concretude (Conc)' : ''} por palavra de conteúdo
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-teal-soft px-1.5 py-0.5 text-teal-label">1–3 (0–6a)</span>
            <span className="rounded bg-green-soft px-1.5 py-0.5 text-green-label">3–4,5</span>
            <span className="rounded bg-amber-soft px-1.5 py-0.5 text-amber-label">4,5–5,5</span>
            <span className="rounded bg-rose-soft px-1.5 py-0.5 text-rose-label">5,5–7 (11+a)</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-ink-subtle">
                  {tok.text}
                </span>
              );
            }
            const isOov = tok.lexiconScore === null || tok.lexiconScore === undefined;
            if (isOov) {
              return (
                <span
                  key={tok.id}
                  className="inline-flex flex-col items-center rounded-lg border border-dashed border-rose-500 bg-rose-50 dark:bg-rose-950/55 px-2.5 py-1 text-sm font-semibold text-rose-950 dark:text-rose-100"
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[10px]">
                    {imputeOov ? 'OOV → AoA 7,0' : 'OOV (ignorado)'}
                  </span>
                </span>
              );
            }
            const style = aoaStyle(tok.lexiconScore!);
            return (
              <span
                key={tok.id}
                style={{ backgroundColor: style.bg, borderColor: style.border, color: style.text }}
                className="inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-medium"
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px]">
                  AoA {formatPtNumber(tok.lexiconScore!, 1)}
                  {showConcreteness && typeof tok.altScore === 'number'
                    ? ` · Conc ${formatPtNumber(tok.altScore, 1)}`
                    : ''}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MinBrwacBottleneckExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [excludeOov, setExcludeOov] = useState(false);
  const [injectTypoOov, setInjectTypoOov] = useState(false);

  const activeSample = metric.contrastingExamples.samples[sampleIdx];
  const sentences = useMemo(() => {
    return activeSample.annotations.sentences.map((s, sIdx) => {
      if (sampleIdx === 0 && injectTypoOov && sIdx === 0) {
        return {
          ...s,
          tokens: s.tokens.map((tok) =>
            tok.text === 'árvore'
              ? { ...tok, text: 'arvoree (erro)', lexiconScore: null, rawFreq: 0 }
              : tok
          ),
        };
      }
      return s;
    });
  }, [activeSample, sampleIdx, injectTypoOov]);

  const official = useMemo(
    () => computeMinBrwacZipf(sentences.map((s) => s.tokens), { excludeOov: false }),
    [sentences]
  );
  const current = useMemo(
    () => computeMinBrwacZipf(sentences.map((s) => s.tokens), { excludeOov }),
    [sentences, excludeOov]
  );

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
                if (idx === 1) setInjectTypoOov(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A (Sem gargalos · 3,733)'
                : 'Texto B (1 gargalo/OOV por frase · 0,733)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-teal-100">
            <input
              type="checkbox"
              checked={excludeOov}
              onChange={(e) => setExcludeOov(e.target.checked)}
              className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
            />
            <span>Excluir OOV antes de calcular min(f)</span>
          </label>
          {sampleIdx === 0 && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100">
              <input
                type="checkbox"
                checked={injectTypoOov}
                onChange={(e) => setInjectTypoOov(e.target.checked)}
                className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
              />
              <AlertTriangle className="h-3.5 w-3.5 text-rose-700 dark:text-rose-300" />
              <span>Injetar 1 erro ortográfico/OOV na S1</span>
            </label>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            min_cw_freq_brwac (média dos mínimos)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.meanOfMins, 3)}
          </div>
          {excludeOov && current.oovWords > 0 && (
            <div className="text-[11px] text-amber-300">
              Oficial (OOV=0): {formatPtNumber(official.meanOfMins, 3)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Contraste cw_freq_brwac (média geral)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-blue">
            {formatPtNumber(current.cwMean, 3)}
          </div>
          <div className="text-[11px] text-ink-muted">
            A média geral mascara a palavra mais rara de cada frase!
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            {excludeOov ? 'Palavras OOV excluídas' : 'Palavras OOV zerando sentenças'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
            {current.oovWords} OOV
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {sentences.map((sent, sIdx) => {
          const detail = current.perSentence[sIdx];
          return (
            <div key={sent.index} className="rounded-xl border border-rule bg-paper-card p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-code font-bold text-ink">
                  Sentença S{sIdx + 1} · Gargalo: &quot;{detail?.bottleneckWord}&quot;
                </span>
                <span className="font-code text-atlas-rose">
                  min(f) = <strong>{formatPtNumber(detail?.minZipf ?? 0, 2)}</strong>{' '}
                  <span className="text-ink-muted">
                    (média da frase: {formatPtNumber(detail?.sentenceMeanZipf ?? 0, 2)})
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {sent.tokens.map((tok) => {
                  if (!tok.isContentWord) {
                    return (
                      <span key={tok.id} className="px-1 py-1 text-sm text-ink-subtle">
                        {tok.text}
                      </span>
                    );
                  }
                  const isOov = tok.lexiconScore === null || tok.lexiconScore === undefined;
                  const isBottleneck =
                    detail &&
                    tok.text === detail.bottleneckWord &&
                    (isOov ? detail.bottleneckIsOov : tok.lexiconScore === detail.minZipf);

                  if (isOov) {
                    return (
                      <span
                        key={tok.id}
                        className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-semibold ${
                          isBottleneck
                            ? 'border-rose-600 bg-rose-100 dark:bg-rose-900/65 text-rose-950 dark:text-rose-100 ring-2 ring-rose-500/40'
                            : 'border-dashed border-stone-400 dark:border-rule-strong bg-stone-100 dark:bg-paper-muted text-stone-600 dark:text-ink-body'
                        }`}
                      >
                        <span>{tok.text}</span>
                        <span className="font-code text-[10px]">
                          {excludeOov ? 'OOV (excluída)' : 'OOV → 0,00 (MIN!)'}
                        </span>
                      </span>
                    );
                  }

                  const style = getScaleStyle(tok.lexiconScore!, 'zipf');
                  return (
                    <span
                      key={tok.id}
                      style={{
                        backgroundColor: style.bg,
                        borderColor: isBottleneck ? 'var(--color-atlas-rose)' : style.border,
                        color: style.text,
                      }}
                      className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-medium ${
                        isBottleneck ? 'ring-2 ring-rose-500 font-bold' : ''
                      }`}
                    >
                      <span>{tok.text}</span>
                      <span className="font-code text-[10px]">
                        Zipf {formatPtNumber(tok.lexiconScore!, 2)}
                        {isBottleneck ? ' · MIN' : ''}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WordnetHypernymsExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [excludeAuxiliaries, setExcludeAuxiliaries] = useState(false);
  const [selectedVerbId, setSelectedVerbId] = useState<number | null>(null);

  const activeSample = metric.contrastingExamples.samples[sampleIdx];
  const activeTokens = useMemo(
    () => activeSample.annotations.sentences.flatMap((s) => s.tokens),
    [activeSample]
  );

  const official = useMemo(
    () => computeVerbHypernyms(activeTokens),
    [activeTokens]
  );
  const current = useMemo(
    () => computeVerbHypernyms(activeTokens, { excludeAuxiliaries }),
    [activeTokens, excludeAuxiliaries]
  );

  const verbTokens = useMemo(
    () => activeTokens.filter((t) => t.pos === 'V' || t.pos === 'PCP'),
    [activeTokens]
  );

  const selectedVerb =
    verbTokens.find((t) => t.id === selectedVerbId) ??
    verbTokens.find((t) => (t.lexiconScore ?? 0) > 0) ??
    verbTokens[0] ??
    null;

  const depthStyle = (depth: number) => {
    if (depth >= 4) return SCALE_COLORS.teal;
    if (depth >= 2) return SCALE_COLORS.green;
    if (depth >= 1) return SCALE_COLORS.blue;
    return SCALE_COLORS.amber;
  };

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
                setSelectedVerbId(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A (Zero níveis · 0,000)'
                : 'Texto B (Verbos específicos · 1,833)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-teal-100 sm:text-sm">
          <input
            type="checkbox"
            checked={excludeAuxiliaries}
            onChange={(e) => setExcludeAuxiliaries(e.target.checked)}
            className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
          />
          <span>Excluir auxiliares das locuções verbais (simulação)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            hypernyms_verbs {excludeAuxiliaries ? '(simulação sem auxiliares)' : '(oficial)'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.mean, 3)} níveis
          </div>
          {excludeAuxiliaries && official.auxiliaryVerbs > 0 && (
            <div className="text-[11px] text-teal-300">
              Oficial (com auxiliares): {formatPtNumber(official.mean, 3)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Verbos / particípios cobertos na WordNet.Br
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {current.coveredVerbs}{' '}
            <span className="text-xs font-normal text-rose-700 dark:text-rose-300">
              ({current.oovVerbs} OOV omitido{current.oovVerbs === 1 ? '' : 's'})
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Auxiliares com 0 hiperônimos
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-amber">
            {official.auxiliaryVerbs}
          </div>
          <div className="text-[11px] text-ink-muted">
            {excludeAuxiliaries ? 'Excluídos na simulação' : 'Incluídos no cálculo oficial'}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Clique em um verbo para consultar o lema e os níveis de hiperônimos
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-amber-soft px-1.5 py-0.5 text-amber-label">0 níveis</span>
            <span className="rounded bg-blue-soft px-1.5 py-0.5 text-blue-label">1</span>
            <span className="rounded bg-green-soft px-1.5 py-0.5 text-green-label">2–3</span>
            <span className="rounded bg-teal-soft px-1.5 py-0.5 text-teal-label">4+ (específico)</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            const isVerb = tok.pos === 'V' || tok.pos === 'PCP';
            if (!isVerb) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-ink-subtle">
                  {tok.text}
                </span>
              );
            }
            const isAux = tok.highlightTag === 'verb-aux';
            const isOov = tok.lexiconScore === null || tok.lexiconScore === undefined;
            const isExcluded = excludeAuxiliaries && isAux;
            const isSelected = selectedVerb?.id === tok.id;

            if (isOov) {
              return (
                <button
                  key={tok.id}
                  type="button"
                  onClick={() => setSelectedVerbId(tok.id)}
                  className={`inline-flex flex-col items-center rounded-lg border border-dashed border-rose-500 bg-rose-50 dark:bg-rose-950/55 px-2.5 py-1 text-sm font-semibold text-rose-950 dark:text-rose-100 ${
                    isSelected ? 'ring-2 ring-ink' : ''
                  }`}
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[10px]">OOV (omitido)</span>
                </button>
              );
            }

            const style = depthStyle(tok.lexiconScore!);
            return (
              <button
                key={tok.id}
                type="button"
                onClick={() => setSelectedVerbId(tok.id)}
                style={
                  isExcluded
                    ? undefined
                    : {
                        backgroundColor: style.bg,
                        borderColor: style.border,
                        color: style.text,
                      }
                }
                className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-medium transition-all ${
                  isExcluded
                    ? 'border-dashed border-stone-300 dark:border-rule bg-stone-50 dark:bg-paper text-stone-400 dark:text-ink-muted line-through'
                    : ''
                } ${isSelected ? 'ring-2 ring-ink' : ''}`}
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px]">
                  {tok.lexiconScore} hiper.{isAux ? ' · AUX' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {selectedVerb && (
          <div className="rounded-xl border border-rule bg-paper p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                Forma verbal ·{' '}
                <code className="font-code text-atlas-teal">
                  {selectedVerb.text}
                </code>{' '}
                ({selectedVerb.pos})
              </span>
              <span className="font-code text-ink-muted">
                {selectedVerb.lexiconScore === null || selectedVerb.lexiconScore === undefined
                  ? 'Sem lema no DELAF (OOV)'
                  : `${selectedVerb.lemma} → hyper_levels = ${selectedVerb.lexiconScore}`}
              </span>
            </div>

            {selectedVerb.morphNote && (
              <p className="text-xs text-ink-muted">{selectedVerb.morphNote}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function LexiconProfileBar({ metric }: LexiconProfileBarProps) {
  const preset = metric.visualization.interactivePreset;
  if (preset === 'brwac-zipf-frequency') {
    return <BrwacZipfExplorer metric={metric} />;
  }
  if (preset === 'tep-ambiguity-paradox') {
    return <TepAmbiguityExplorer metric={metric} />;
  }
  if (preset === 'aoa-concreteness-dissociation') {
    return <AgeOfAcquisitionExplorer metric={metric} />;
  }
  if (preset === 'brwac-min-bottleneck') {
    return <MinBrwacBottleneckExplorer metric={metric} />;
  }
  if (preset === 'wordnet-verb-hypernyms') {
    return <WordnetHypernymsExplorer metric={metric} />;
  }

  return <ConcretenessProfileBar metric={metric} />;
}

function ConcretenessProfileBar({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [highlightOov, setHighlightOov] = useState(true);
  const [applyOovImputation, setApplyOovImputation] = useState(false);
  const [oovImputeValue, setOovImputeValue] = useState(2.0);

  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];
  const activeSample = metric.contrastingExamples.samples[sampleIdx];

  const tokensLow = useMemo(
    () => sampleLow.annotations.sentences.flatMap((s) => s.tokens),
    [sampleLow]
  );
  const tokensHigh = useMemo(
    () => sampleHigh.annotations.sentences.flatMap((s) => s.tokens),
    [sampleHigh]
  );
  const activeTokens = sampleIdx === 0 ? tokensLow : tokensHigh;

  const officialProfile = useMemo(
    () => computeLexiconProfile(activeTokens, { imputeOov: false }),
    [activeTokens]
  );
  const simulatedProfile = useMemo(
    () =>
      computeLexiconProfile(activeTokens, {
        imputeOov: applyOovImputation,
        oovValue: oovImputeValue,
      }),
    [activeTokens, applyOovImputation, oovImputeValue]
  );

  const bands = [
    { label: '1,0 – 2,5 (Muito abstrato)', ratio: simulatedProfile.bands.b1_25, color: 'var(--color-plot-rose)' },
    { label: '2,5 – 4,0 (Abstrato)', ratio: simulatedProfile.bands.b25_4, color: 'var(--color-plot-amber)' },
    { label: '4,0 – 5,5 (Moderado)', ratio: simulatedProfile.bands.b4_55, color: 'var(--color-atlas-green)' },
    { label: '5,5 – 7,0 (Muito concreto)', ratio: simulatedProfile.bands.b55_7, color: 'var(--color-atlas-teal)' },
  ];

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
              {idx === 0
                ? 'Texto A (Concreto · 100% coberto)'
                : 'Texto B (Abstrato · 4 OOV)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-body">
          <input
            type="checkbox"
            checked={highlightOov}
            onChange={(e) => setHighlightOov(e.target.checked)}
            className="h-4 w-4 accent-atlas-rose"
          />
          <span>Destacar palavras OOV</span>
        </label>
      </div>

      {/* Controles de simulação de viés OOV */}
      <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/55 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={applyOovImputation}
              onChange={(e) => setApplyOovImputation(e.target.checked)}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
            <span>Incluir palavras OOV imputadas no denominador (testar viés de seleção)</span>
          </label>
          <span className="font-code text-xs text-rose-900 dark:text-rose-100">
            Valor imputado: <strong>{formatPtNumber(oovImputeValue, 1)}</strong> / 7,0
          </span>
        </div>

        <input
          type="range"
          min={1.0}
          max={7.0}
          step={0.5}
          value={oovImputeValue}
          disabled={!applyOovImputation}
          onChange={(e) => setOovImputeValue(Number(e.target.value))}
          aria-label="Valor de concretude imputado para palavras fora do léxico"
          className="w-full accent-rose-700 dark:accent-atlas-rose disabled:opacity-40"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            concretude_mean {applyOovImputation ? '(imputada)' : '(oficial)'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(simulatedProfile.mean, 3)}
          </div>
          {applyOovImputation && officialProfile.oovWords > 0 && (
            <div className="text-[11px] text-rose-300">
              Δ vs. oficial: {formatPtNumber(simulatedProfile.mean - officialProfile.mean, 3)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Desvio-padrão (std)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {formatPtNumber(simulatedProfile.std, 3)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Cobertura do léxico
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-teal">
            {formatPtPercent(officialProfile.coverageRate, 1)}
          </div>
          <div className="text-[11px] text-ink-muted">
            {officialProfile.coveredWords} de {officialProfile.totalContentWords} palavras de
            conteúdo
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            {applyOovImputation ? 'Termos OOV imputados' : 'Termos OOV ignorados'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
            {officialProfile.oovWords}
          </div>
          <div className="text-[11px] text-ink-muted">Ausentes nas 26.874 entradas</div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Mapa perceptual por palavra ({activeSample.labelPt})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-rose-soft px-1.5 py-0.5 text-rose-label">1–2,5</span>
            <span className="rounded bg-amber-soft px-1.5 py-0.5 text-amber-label">2,5–4</span>
            <span className="rounded bg-green-soft px-1.5 py-0.5 text-green-label">4–5,5</span>
            <span className="rounded bg-teal-soft px-1.5 py-0.5 text-teal-label">5,5–7</span>
            <span className="rounded border border-dashed border-slate-400 dark:border-rule-strong bg-slate-100 dark:bg-paper-muted px-1.5 py-0.5 text-slate-700 dark:text-ink-body">
              OOV
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-ink-subtle">
                  {tok.text}
                </span>
              );
            }

            const isOov = tok.lexiconScore === null || tok.lexiconScore === undefined;
            if (isOov) {
              return (
                <span
                  key={tok.id}
                  title={`Lema "${tok.lemma ?? tok.text}" não encontrado no repositório psicolinguístico`}
                  className={`inline-flex flex-col items-center rounded-lg border border-dashed px-2.5 py-1 text-sm ${
                    highlightOov
                      ? 'border-rose-500 bg-slate-100 dark:bg-paper-muted font-semibold text-slate-800 dark:text-ink-body'
                      : 'border-slate-300 dark:border-rule bg-slate-50 dark:bg-paper text-slate-500 dark:text-ink-muted'
                  }`}
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[10px] text-rose-700 dark:text-rose-300">
                    {applyOovImputation ? `OOV → ${formatPtNumber(oovImputeValue, 1)}` : 'OOV'}
                  </span>
                </span>
              );
            }

            const style = getScaleStyle(tok.lexiconScore!, 'concreteness');
            return (
              <span
                key={tok.id}
                style={{
                  backgroundColor: style.bg,
                  borderColor: style.border,
                  color: style.text,
                }}
                title={`Lema: ${tok.lemma ?? tok.text} · Concretude: ${formatPtNumber(tok.lexiconScore!, 2)} / 7`}
                className="inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm font-medium"
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px] opacity-90">
                  {formatPtNumber(tok.lexiconScore!, 2)}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper p-4 space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Distribuição nas 4 faixas oficiais do NILC-Metrix (guten.py)
        </div>
        {bands.map((b) => (
          <div key={b.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-ink">{b.label}</span>
              <span className="font-code font-semibold text-ink">
                {formatPtPercent(b.ratio, 1)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-paper-hover">
              <div
                style={{ width: `${Math.round(b.ratio * 100)}%`, backgroundColor: b.color }}
                className="h-full rounded-full transition-all duration-300"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
