import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { MetricRecord } from '../../schema/metric.schema';
import { computeLexiconProfile } from '../../engine/lexiconProfile';
import {
  computeAgeOfAcquisitionMean,
  computeBrwacZipfMean,
  computeMinBrwacZipf,
  computeTepAmbiguity,
} from '../../engine/lexicalResources';
import { formatPtNumber, formatPtPercent } from '../../engine/formatters';

interface LexiconProfileBarProps {
  metric: MetricRecord;
}

function getScaleStyle(
  score: number,
  mode: 'concreteness' | 'zipf' | 'tep'
): { bg: string; border: string; text: string } {
  if (mode === 'tep') {
    // No TeP: poucos sentidos (1-2) = técnico/monossêmico; muitos (10+) = verbo leve hiperpolissêmico
    if (score >= 10) return { bg: '#FFE4E6', border: '#FB7185', text: '#881337' };
    if (score >= 5) return { bg: '#FEF3C7', border: '#F59E0B', text: '#78350F' };
    if (score >= 2) return { bg: '#DCFCE7', border: '#22C55E', text: '#14532D' };
    return { bg: '#DBEAFE', border: '#3B82F6', text: '#1E3A8A' };
  }
  if (score < 2.5) return { bg: '#FFE4E6', border: '#FB7185', text: '#881337' };
  if (score < 4.0) return { bg: '#FEF3C7', border: '#F59E0B', text: '#78350F' };
  if (score < 5.5) return { bg: '#DCFCE7', border: '#22C55E', text: '#14532D' };
  return { bg: '#CCFBF1', border: '#0D9488', text: '#134E4A' };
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
              {idx === 0
                ? 'Texto A (Frequente · Zipf 5,07)'
                : 'Texto B (Raro + 2 OOV · Zipf 2,57)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-950 sm:text-sm">
          <input
            type="checkbox"
            checked={excludeOov}
            onChange={(e) => setExcludeOov(e.target.checked)}
            className="h-4 w-4 accent-rose-700"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700" />
          <span>Excluir OOV do denominador (como faz concretude_mean)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Mínimo Zipf (gargalo)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#BE123C]">
            {formatPtNumber(current.minZipf, 2)}
          </div>
          <div className="text-[11px] text-[#4E5460]">Palavra mais rara / OOV</div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Termos OOV (= 0,0 no oficial)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#B45309]">
            {official.oovWords} / {official.totalContentWords}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-amber-900">
            Média linear bruta (Zipf sem log!)
          </div>
          <div className="mt-1 font-code text-xl font-bold text-amber-950">
            {formatPtNumber(current.linearRawMean, 0)}
          </div>
          <div className="text-[11px] text-amber-800">Dominada por 1 palavra comum</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4DEC9] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5460]">
          <span className="font-semibold text-[#181A1F]">
            Frequência Zipf (1–7) por palavra de conteúdo ({activeSample.labelPt})
          </span>
          <span>Passe o cursor para ver a contagem bruta estimada no BrWaC</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-[#6B7280]">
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
                  className="inline-flex flex-col items-center rounded-lg border border-dashed border-rose-500 bg-rose-50 px-2.5 py-1 text-sm font-semibold text-rose-950"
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
              {idx === 0
                ? 'Texto A (Cotidiano · 8,53 sentidos!)'
                : 'Texto B (Laudo técnico · 1,36 sentidos!)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-950 sm:text-sm">
          <input
            type="checkbox"
            checked={excludeLightVerbs}
            onChange={(e) => setExcludeLightVerbs(e.target.checked)}
            className="h-4 w-4 accent-rose-700"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700" />
          <span>Remover verbos leves hiperpolissêmicos (dar, fazer, passar, pegar)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Total de acepções no TeP 2.0
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#B45309]">
            {current.totalSenses}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Ocorrências com lema (incluindo OOV no TeP)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#181A1F]">
            {current.coveredWords + current.oovWords} ({current.oovWords} OOV)
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4DEC9] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5460]">
          <span className="font-semibold text-[#181A1F]">
            Número de sentidos (synsets) por palavra no TeP 2.0
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-[#DBEAFE] px-1.5 py-0.5 text-[#1E3A8A]">1 (monoss.)</span>
            <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[#14532D]">2–4</span>
            <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[#78350F]">5–9</span>
            <span className="rounded bg-[#FFE4E6] px-1.5 py-0.5 text-[#881337]">10+ (hiperpoliss.)</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-[#6B7280]">
                  {tok.text}
                </span>
              );
            }
            if (tok.lemma == null || !tok.lexiconScore) {
              return (
                <span
                  key={tok.id}
                  className="inline-flex flex-col items-center rounded-lg border border-dashed border-slate-400 bg-slate-100 px-2.5 py-1 text-sm text-slate-600"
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
                  isExcluded ? 'border-dashed border-stone-300 bg-stone-50 text-stone-400 line-through' : ''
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
    if (score <= 3.0) return { bg: '#CCFBF1', border: '#0D9488', text: '#134E4A' };
    if (score <= 4.5) return { bg: '#DCFCE7', border: '#22C55E', text: '#14532D' };
    if (score <= 5.5) return { bg: '#FEF3C7', border: '#F59E0B', text: '#78350F' };
    return { bg: '#FFE4E6', border: '#FB7185', text: '#881337' };
  };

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
              {idx === 0
                ? 'Texto A (Abstrato-precoce · AoA 2,76)'
                : 'Texto B (Concreto-tardio · AoA 5,86)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 bg-teal-50/70 px-3 py-1.5 text-xs font-medium text-teal-950">
            <input
              type="checkbox"
              checked={showConcreteness}
              onChange={(e) => setShowConcreteness(e.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            <span>Revelar Concretude lado a lado (dupla dissociação)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-950">
            <input
              type="checkbox"
              checked={imputeOov}
              onChange={(e) => setImputeOov(e.target.checked)}
              className="h-4 w-4 accent-rose-700"
            />
            <span>Imputar AoA = 7,0 para palavras OOV</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            concretude_mean no mesmo texto
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#0F766E]">
            {formatPtNumber(current.meanConcreteness, 2)} / 7
          </div>
          <div className="text-[11px] text-[#4E5460]">
            {sampleIdx === 0
              ? 'Baixa concretude, porém aquisição infantil!'
              : 'Altíssima concretude, porém aquisição tardia!'}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Cobertura do léxico (26.874 lemas)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#181A1F]">
            {current.coveredWords} / {current.totalContentWords}{' '}
            <span className="text-xs font-normal text-rose-700">({current.oovWords} OOV)</span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4DEC9] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5460]">
          <span className="font-semibold text-[#181A1F]">
            Faixa etária (AoA) {showConcreteness ? 'vs. Concretude (Conc)' : ''} por palavra de conteúdo
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-[#CCFBF1] px-1.5 py-0.5 text-[#134E4A]">1–3 (0–6a)</span>
            <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[#14532D]">3–4,5</span>
            <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[#78350F]">4,5–5,5</span>
            <span className="rounded bg-[#FFE4E6] px-1.5 py-0.5 text-[#881337]">5,5–7 (11+a)</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-[#6B7280]">
                  {tok.text}
                </span>
              );
            }
            const isOov = tok.lexiconScore === null || tok.lexiconScore === undefined;
            if (isOov) {
              return (
                <span
                  key={tok.id}
                  className="inline-flex flex-col items-center rounded-lg border border-dashed border-rose-500 bg-rose-50 px-2.5 py-1 text-sm font-semibold text-rose-950"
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DEC9] pb-4">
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
                  ? 'bg-[#181A1F] text-white'
                  : 'bg-[#F3EFE7] text-[#343944] hover:bg-[#E8E1D3]'
              }`}
            >
              {idx === 0
                ? 'Texto A (Sem gargalos · 3,733)'
                : 'Texto B (1 gargalo/OOV por frase · 0,733)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 bg-teal-50/70 px-3 py-1.5 text-xs font-medium text-teal-950">
            <input
              type="checkbox"
              checked={excludeOov}
              onChange={(e) => setExcludeOov(e.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            <span>Excluir OOV antes de calcular min(f)</span>
          </label>
          {sampleIdx === 0 && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-950">
              <input
                type="checkbox"
                checked={injectTypoOov}
                onChange={(e) => setInjectTypoOov(e.target.checked)}
                className="h-4 w-4 accent-rose-700"
              />
              <AlertTriangle className="h-3.5 w-3.5 text-rose-700" />
              <span>Injetar 1 erro ortográfico/OOV na S1</span>
            </label>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Contraste cw_freq_brwac (média geral)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#1D4ED8]">
            {formatPtNumber(current.cwMean, 3)}
          </div>
          <div className="text-[11px] text-[#4E5460]">
            A média geral mascara a palavra mais rara de cada frase!
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            {excludeOov ? 'Palavras OOV excluídas' : 'Palavras OOV zerando sentenças'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#BE123C]">
            {current.oovWords} OOV
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {sentences.map((sent, sIdx) => {
          const detail = current.perSentence[sIdx];
          return (
            <div key={sent.index} className="rounded-xl border border-[#E4DEC9] bg-white p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-code font-bold text-[#181A1F]">
                  Sentença S{sIdx + 1} · Gargalo: &quot;{detail?.bottleneckWord}&quot;
                </span>
                <span className="font-code text-[#BE123C]">
                  min(f) = <strong>{formatPtNumber(detail?.minZipf ?? 0, 2)}</strong>{' '}
                  <span className="text-[#4E5460]">
                    (média da frase: {formatPtNumber(detail?.sentenceMeanZipf ?? 0, 2)})
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {sent.tokens.map((tok) => {
                  if (!tok.isContentWord) {
                    return (
                      <span key={tok.id} className="px-1 py-1 text-sm text-[#6B7280]">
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
                            ? 'border-rose-600 bg-rose-100 text-rose-950 ring-2 ring-rose-500/40'
                            : 'border-dashed border-stone-400 bg-stone-100 text-stone-600'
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
                        borderColor: isBottleneck ? '#BE123C' : style.border,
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
    { label: '1,0 – 2,5 (Muito abstrato)', ratio: simulatedProfile.bands.b1_25, color: '#E11D48' },
    { label: '2,5 – 4,0 (Abstrato)', ratio: simulatedProfile.bands.b25_4, color: '#D97706' },
    { label: '4,0 – 5,5 (Moderado)', ratio: simulatedProfile.bands.b4_55, color: '#16A34A' },
    { label: '5,5 – 7,0 (Muito concreto)', ratio: simulatedProfile.bands.b55_7, color: '#0F766E' },
  ];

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
              {idx === 0
                ? 'Texto A (Concreto · 100% coberto)'
                : 'Texto B (Abstrato · 4 OOV)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#343944]">
          <input
            type="checkbox"
            checked={highlightOov}
            onChange={(e) => setHighlightOov(e.target.checked)}
            className="h-4 w-4 accent-[#BE123C]"
          />
          <span>Destacar palavras OOV</span>
        </label>
      </div>

      {/* Controles de simulação de viés OOV */}
      <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-rose-950">
            <input
              type="checkbox"
              checked={applyOovImputation}
              onChange={(e) => setApplyOovImputation(e.target.checked)}
              className="h-4 w-4 accent-rose-700"
            />
            <AlertTriangle className="h-4 w-4 text-rose-700" />
            <span>Incluir palavras OOV imputadas no denominador (testar viés de seleção)</span>
          </label>
          <span className="font-code text-xs text-rose-900">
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
          className="w-full accent-rose-700 disabled:opacity-40"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#181A1F]/15 bg-[#181A1F] p-3.5 text-white">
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
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Desvio-padrão (std)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#181A1F]">
            {formatPtNumber(simulatedProfile.std, 3)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            Cobertura do léxico
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#0F766E]">
            {formatPtPercent(officialProfile.coverageRate, 1)}
          </div>
          <div className="text-[11px] text-[#4E5460]">
            {officialProfile.coveredWords} de {officialProfile.totalContentWords} palavras de
            conteúdo
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-[#4E5460]">
            {applyOovImputation ? 'Termos OOV imputados' : 'Termos OOV ignorados'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-[#BE123C]">
            {officialProfile.oovWords}
          </div>
          <div className="text-[11px] text-[#4E5460]">Ausentes nas 26.874 entradas</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4DEC9] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5460]">
          <span className="font-semibold text-[#181A1F]">
            Mapa perceptual por palavra ({activeSample.labelPt})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#FFE4E6] px-1.5 py-0.5 text-[#881337]">1–2,5</span>
            <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[#78350F]">2,5–4</span>
            <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[#14532D]">4–5,5</span>
            <span className="rounded bg-[#CCFBF1] px-1.5 py-0.5 text-[#134E4A]">5,5–7</span>
            <span className="rounded border border-dashed border-slate-400 bg-slate-100 px-1.5 py-0.5 text-slate-700">
              OOV
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span key={tok.id} className="px-1 py-1 text-sm text-[#6B7280]">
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
                      ? 'border-rose-500 bg-slate-100 font-semibold text-slate-800'
                      : 'border-slate-300 bg-slate-50 text-slate-500'
                  }`}
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[10px] text-rose-700">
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

      <div className="rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-4 space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
          Distribuição nas 4 faixas oficiais do NILC-Metrix (guten.py)
        </div>
        {bands.map((b) => (
          <div key={b.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-[#181A1F]">{b.label}</span>
              <span className="font-code font-semibold text-[#181A1F]">
                {formatPtPercent(b.ratio, 1)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8E1D3]">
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
