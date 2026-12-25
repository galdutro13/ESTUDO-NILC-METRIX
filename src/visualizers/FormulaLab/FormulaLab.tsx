import { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { MetricRecord } from '../../schema/metric.schema';
import {
  analyzeFleschText,
  classifyFleschBand,
  computeDaleChallAdapted,
  computeFleschPt,
  computeGunningFogPt,
  tokenizePortugueseWords,
} from '../../engine/readability';
import {
  buildHonoreSingularitySeries,
  buildLengthBiasSeries,
  computeHonoreParametric,
  simulateHeapsPoint,
} from '../../engine/lexicalDiversity';
import {
  SENTENCE_LENGTH_CUTOFFS,
  classifySentenceLengthBuckets,
  computeSentenceDispersion,
  computeSentenceLengthStats,
  simulateAbbreviationSplit,
} from '../../engine/descriptiveMetrics';
import { computeCrossEntropyStats } from '../../engine/cohesionMetrics';
import { formatPtNumber } from '../../engine/formatters';

interface FormulaLabProps {
  metric: MetricRecord;
}

const LONG_PT_ESSAY_EXCERPT = `A leitura compreensiva exige integrar informação lexical, estrutura sintática e conhecimento prévio sobre o mundo. Quando um leitor enfrenta um texto extenso em português, muitas palavras funcionais se repetem constantemente: artigos definidos, preposições curtas, conjunções frequentes e pronomes pessoais reaparecem a cada frase. Por isso, enquanto o total de palavras do texto cresce linearmente, o número de palavras inéditas cresce cada vez mais devagar, seguindo o padrão clássico descrito pela Lei de Heaps. Se medirmos a diversidade lexical pela fórmula ingênua de types divididos por tokens, um artigo científico completo parecerá menos rico do que um parágrafo curto escrito pelo mesmo pesquisador. O estudante de processamento de linguagem natural precisa perceber esse efeito estatístico antes de comparar redações, notícias, entrevistas clínicas ou documentos jurídicos de extensões diferentes. Ao adotar uma janela deslizante fixa de cem palavras, como faz a implementação MATTR no código oficial do NILC-Metrix, cada trecho local passa a contribuir igualmente para a média final, eliminando a queda artificial provocada pelo aumento do documento. Ainda assim, textos com menos de cem palavras não atingem a janela completa e permanecem sensíveis à variação de tamanho. Da mesma maneira, a ausência de lematização faz com que verbos conjugados em tempos distintos e substantivos no singular ou no plural sejam contados como formas lexicais separadas. Essa característica morfológica do português brasileiro diferencia os valores típicos observados em nossa língua daqueles relatados em estudos clássicos do inglês, exigindo cautela metodológica na interpretação de qualquer tabela comparativa entre idiomas ou gêneros textuais distintos.`;

const SHORT_JARGON_TRAP_TEXT =
  'O réu tem dolo. O juiz vê nexo. A lei fixa o ônus. O ato gera risco. O bem vai a hasta.';

function FleschFormulaLab({ metric }: { metric: MetricRecord }) {
  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];

  const [asl, setAsl] = useState<number>(18);
  const [asw, setAsw] = useState<number>(2.2);
  const [sandboxText, setSandboxText] = useState<string>(sampleLow.rawText);
  const [trapActive, setTrapActive] = useState(false);

  const sliderScore = computeFleschPt(asl, asw);
  const sliderBand = classifyFleschBand(sliderScore);
  const catalogSyllables = useMemo(() => {
    const syllables = new Map<string, string[]>();
    for (const sample of [sampleLow, sampleHigh]) {
      for (const { tokens } of sample.annotations.sentences) {
        for (const token of tokens) {
          if (token.syllables) syllables.set(token.text, token.syllables);
        }
      }
    }
    return syllables;
  }, [sampleLow, sampleHigh]);
  const liveAnalysis = useMemo(
    () => analyzeFleschText(sandboxText, catalogSyllables),
    [sandboxText, catalogSyllables]
  );

  // Geometria do mapa de calor ASL x ASW (SVG + d3-scale)
  const width = 520;
  const height = 260;
  const pad = { top: 20, right: 24, bottom: 38, left: 52 };
  const xScale = scaleLinear().domain([4, 42]).range([pad.left, width - pad.right]);
  const yScale = scaleLinear().domain([1.3, 3.8]).range([height - pad.bottom, pad.top]);

  const gridCells = useMemo(() => {
    const cells: Array<{ x: number; y: number; w: number; h: number; fill: string }> = [];
    const nx = 19;
    const ny = 15;
    const dx = (42 - 4) / nx;
    const dy = (3.8 - 1.3) / ny;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const cx = 4 + (i + 0.5) * dx;
        const cy = 1.3 + (j + 0.5) * dy;
        const val = computeFleschPt(cx, cy);
        let fill = 'var(--color-flesch-very-hard)'; // muito difícil (<25)
        if (val >= 75) fill = 'var(--color-flesch-easy)'; // muito fácil
        else if (val >= 50) fill = 'var(--color-flesch-moderate)'; // fácil
        else if (val >= 25) fill = 'var(--color-flesch-hard)'; // difícil
        cells.push({
          x: xScale(4 + i * dx),
          y: yScale(1.3 + (j + 1) * dy),
          w: xScale(4 + (i + 1) * dx) - xScale(4 + i * dx) + 0.6,
          h: yScale(1.3 + j * dy) - yScale(1.3 + (j + 1) * dy) + 0.6,
          fill,
        });
      }
    }
    return cells;
  }, [xScale, yScale]);

  const applyPresetText = (text: string, isTrap: boolean) => {
    setTrapActive(isTrap);
    setSandboxText(text);
    const res = analyzeFleschText(text, catalogSyllables);
    setAsl(Math.min(42, Math.max(4, Math.round(res.asl))));
    setAsw(Math.min(3.8, Math.max(1.3, Number(res.asw.toFixed(3)))));
  };

  return (
    <div className="space-y-6">
      {/* Parte 1: Sliders + Mapa de zonas ASL x ASW */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-rule bg-paper p-4">
            <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Flesch PT-BR calculado nos controles
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="font-code text-3xl font-bold text-ink">
                {formatPtNumber(sliderScore, 2)}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  sliderBand.tone === 'low'
                    ? 'bg-teal-100 dark:bg-teal-900/65 text-teal-900 dark:text-teal-100'
                    : sliderBand.tone === 'mid'
                      ? 'bg-amber-100 dark:bg-amber-900/65 text-amber-900 dark:text-amber-100'
                      : 'bg-rose-100 dark:bg-rose-900/65 text-rose-900 dark:text-rose-100'
                }`}
              >
                {sliderBand.labelPt}
              </span>
            </div>
            <p className="mt-2 font-code text-xs text-ink-muted">
              248,835 − 1,015×({asl}) − 84,6×({formatPtNumber(asw, 3)}) ={' '}
              <strong>{formatPtNumber(sliderScore, 2)}</strong>
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm">
                <label htmlFor="flesch-asl" className="font-medium text-ink">
                  Palavras por sentença (ASL)
                </label>
                <span className="font-code font-semibold text-atlas-teal">{asl}</span>
              </div>
              <input
                id="flesch-asl"
                type="range"
                min={4}
                max={42}
                step={1}
                value={asl}
                onChange={(e) => setAsl(Number(e.target.value))}
                className="mt-1 w-full accent-atlas-teal"
              />
              <p className="text-xs text-ink-muted">
                Contribuição na equação: <code className="font-code">−{formatPtNumber(1.015 * asl, 2)}</code> pts
              </p>
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <label htmlFor="flesch-asw" className="font-medium text-ink">
                  Sílabas por palavra (ASW)
                </label>
                <span className="font-code font-semibold text-atlas-rose">
                  {formatPtNumber(asw, 3)}
                </span>
              </div>
              <input
                id="flesch-asw"
                type="range"
                min={1.3}
                max={3.8}
                step={0.001}
                value={asw}
                onChange={(e) => setAsw(Number(e.target.value))}
                className="mt-1 w-full accent-atlas-rose"
              />
              <p className="text-xs text-ink-muted">
                Contribuição na equação: <code className="font-code">−{formatPtNumber(84.6 * asw, 2)}</code> pts (peso 83× maior por unidade!)
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-xl border border-rule bg-paper-card p-3">
            <div className="mb-1 flex items-center justify-between text-xs text-ink-muted">
              <span className="font-medium text-ink">
                Superfície de resposta (ASL × ASW) — Martins et al. (1996)
              </span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-flesch-easy" /> ≥75
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-flesch-moderate" /> 50–75
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-flesch-hard" /> 25–50
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-flesch-very-hard" /> &lt;25
                </span>
              </div>
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
              {gridCells.map((c, idx) => (
                <rect
                  key={idx}
                  x={c.x}
                  y={c.y}
                  width={c.w}
                  height={c.h}
                  fill={c.fill}
                  opacity={0.75}
                />
              ))}

              {/* Eixos */}
              <line
                x1={pad.left}
                y1={height - pad.bottom}
                x2={width - pad.right}
                y2={height - pad.bottom}
                stroke="var(--color-ink)"
                strokeWidth={1}
              />
              <line
                x1={pad.left}
                y1={pad.top}
                x2={pad.left}
                y2={height - pad.bottom}
                stroke="var(--color-ink)"
                strokeWidth={1}
              />

              {[10, 20, 30, 40].map((tick) => (
                <g key={tick} transform={`translate(${xScale(tick)}, ${height - pad.bottom})`}>
                  <line y2={5} stroke="var(--color-ink)" />
                  <text y={18} textAnchor="middle" className="fill-ink-muted text-[10px]">
                    {tick}
                  </text>
                </g>
              ))}
              {[1.5, 2.0, 2.5, 3.0, 3.5].map((tick) => (
                <g key={tick} transform={`translate(${pad.left}, ${yScale(tick)})`}>
                  <line x2={-5} stroke="var(--color-ink)" />
                  <text
                    x={-9}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-ink-muted text-[10px]"
                  >
                    {tick.toFixed(1)}
                  </text>
                </g>
              ))}

              <text
                x={(pad.left + width - pad.right) / 2}
                y={height - 6}
                textAnchor="middle"
                className="fill-ink text-[11px] font-medium"
              >
                Palavras por sentença (ASL)
              </text>
              <text
                transform={`translate(14, ${(pad.top + height - pad.bottom) / 2}) rotate(-90)`}
                textAnchor="middle"
                className="fill-ink text-[11px] font-medium"
              >
                Sílabas / palavra (ASW)
              </text>

              {/* Marcadores dos Textos A e B */}
              <circle
                cx={xScale(sampleLow.computedMetrics.asl)}
                cy={yScale(sampleLow.computedMetrics.asw)}
                r={6}
                fill="var(--color-atlas-teal)"
                stroke="var(--color-paper-card)"
                strokeWidth={2}
              />
              <text
                x={xScale(sampleLow.computedMetrics.asl) + 9}
                y={yScale(sampleLow.computedMetrics.asw) + 3}
                className="fill-atlas-teal text-[10px] font-semibold"
              >
                Texto A (88,5)
              </text>

              <circle
                cx={xScale(Math.min(42, sampleHigh.computedMetrics.asl))}
                cy={yScale(Math.min(3.8, sampleHigh.computedMetrics.asw))}
                r={6}
                fill="var(--color-atlas-rose)"
                stroke="var(--color-paper-card)"
                strokeWidth={2}
              />
              <text
                x={xScale(Math.min(42, sampleHigh.computedMetrics.asl)) - 8}
                y={yScale(Math.min(3.8, sampleHigh.computedMetrics.asw)) + 15}
                textAnchor="end"
                className="fill-atlas-rose text-[10px] font-semibold"
              >
                Texto B (−100,9)
              </text>

              {/* Ponto interativo atual */}
              <line
                x1={xScale(asl)}
                y1={pad.top}
                x2={xScale(asl)}
                y2={height - pad.bottom}
                stroke="var(--color-ink)"
                strokeDasharray="3 3"
                strokeOpacity={0.5}
              />
              <line
                x1={pad.left}
                y1={yScale(asw)}
                x2={width - pad.right}
                y2={yScale(asw)}
                stroke="var(--color-ink)"
                strokeDasharray="3 3"
                strokeOpacity={0.5}
              />
              <circle
                cx={xScale(asl)}
                cy={yScale(asw)}
                r={7}
                fill="var(--color-ink)"
                stroke="var(--color-paper-card)"
                strokeWidth={2.5}
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Parte 2: Laboratório de texto editável + Armadilha do jargão curto */}
      <div className="rounded-xl border border-rule bg-paper p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-ink">
            Teste ao vivo (sílabas do catálogo nos exemplos e estimativa para palavras novas)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPresetText(sampleLow.rawText, false)}
              className="rounded-md border border-rule bg-paper-card px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
            >
              Carregar Texto A
            </button>
            <button
              type="button"
              onClick={() => applyPresetText(sampleHigh.rawText, false)}
              className="rounded-md border border-rule bg-paper-card px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
            >
              Carregar Texto B
            </button>
            <button
              type="button"
              onClick={() => applyPresetText(SHORT_JARGON_TRAP_TEXT, true)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                trapActive
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/65'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Armadilha: Jargão curto
            </button>
          </div>
        </div>

        <textarea
          value={sandboxText}
          onChange={(e) => {
            setTrapActive(false);
            setSandboxText(e.target.value);
          }}
          rows={3}
          aria-label="Texto em português para teste ao vivo de Flesch"
          className="w-full rounded-lg border border-rule-strong bg-paper-card p-3 text-sm text-ink focus:border-atlas-teal focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
            Sentenças (S): <strong className="font-code">{liveAnalysis.sentences}</strong>
          </span>
          <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
            Palavras (W): <strong className="font-code">{liveAnalysis.words}</strong>
          </span>
          <span className="rounded-md bg-paper-card border border-rule px-2.5 py-1">
            Sílabas (Σ): <strong className="font-code">{liveAnalysis.syllables}</strong>
          </span>
          <span className="rounded-md bg-ink px-2.5 py-1 text-on-ink">
            Flesch ao vivo:{' '}
            <strong className="font-code">{formatPtNumber(liveAnalysis.score, 2)}</strong> (
            {liveAnalysis.band.labelPt})
          </span>
        </div>

        {/* Destaque silábico das primeiras 24 palavras */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {liveAnalysis.tokenizedSentences
            .flatMap((s) => s.tokens)
            .slice(0, 28)
            .map((tok, i) => (
              <span
                key={i}
                className={`rounded border px-2 py-0.5 font-code text-xs ${
                  tok.syllables.length >= 4
                    ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100'
                    : tok.syllables.length === 1
                      ? 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/55 text-teal-900 dark:text-teal-100'
                      : 'border-rule bg-paper-card text-ink-body'
                }`}
              >
                {tok.syllables.join('·')}
                <sup className="ml-0.5 text-[9px] opacity-70">{tok.syllables.length}</sup>
              </span>
            ))}
        </div>
      </div>
    </div>
  );
}

function TtrLengthBiasLab() {
  const allTokens = useMemo(() => tokenizePortugueseWords(LONG_PT_ESSAY_EXCERPT), []);
  const maxN = allTokens.length;

  const [prefixN, setPrefixN] = useState<number>(Math.min(190, maxN));
  const [windowW, setWindowW] = useState<number>(100);

  const series = useMemo(
    () => buildLengthBiasSeries(allTokens, windowW, 5),
    [allTokens, windowW]
  );

  const currentPoint = useMemo(() => {
    const exact = buildLengthBiasSeries(allTokens.slice(0, prefixN), windowW, prefixN);
    return exact[exact.length - 1];
  }, [allTokens, prefixN, windowW]);

  const width = 560;
  const height = 250;
  const pad = { top: 20, right: 24, bottom: 38, left: 48 };
  const xScale = scaleLinear().domain([20, maxN]).range([pad.left, width - pad.right]);
  const yScale = scaleLinear().domain([0.45, 1.0]).range([height - pad.bottom, pad.top]);

  const classicPath =
    line<(typeof series)[number]>()
      .x((d) => xScale(d.n))
      .y((d) => yScale(d.classicTtr))(series) ?? '';

  const mattrPath =
    line<(typeof series)[number]>()
      .x((d) => xScale(d.n))
      .y((d) => yScale(d.mattr))(series) ?? '';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="ttr-n" className="font-medium text-ink">
              Comprimento do recorte (N tokens do mesmo texto)
            </label>
            <span className="font-code font-semibold text-ink">{prefixN}</span>
          </div>
          <input
            id="ttr-n"
            type="range"
            min={20}
            max={maxN}
            step={5}
            value={prefixN}
            onChange={(e) => setPrefixN(Number(e.target.value))}
            className="mt-1 w-full accent-ink"
          />
        </div>

        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="ttr-w" className="font-medium text-ink">
              Janela móvel MATTR (w) — padrão NILC-Metrix: 100
            </label>
            <span className="font-code font-semibold text-atlas-teal">{windowW}</span>
          </div>
          <input
            id="ttr-w"
            type="range"
            min={20}
            max={140}
            step={10}
            value={windowW}
            onChange={(e) => setWindowW(Number(e.target.value))}
            className="mt-1 w-full accent-atlas-teal"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-rose-900 dark:text-rose-100">
            TTR Clássica (V / N)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-rose-900 dark:text-rose-100">
            {formatPtNumber(currentPoint.classicTtr, 4)}
          </div>
          <div className="text-xs text-rose-800 dark:text-rose-200">
            {currentPoint.v} types / {currentPoint.n} tokens
          </div>
        </div>
        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/55 p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-teal-900 dark:text-teal-100">
            NILC-Metrix real (MATTR w={windowW})
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-teal-900 dark:text-teal-100">
            {formatPtNumber(currentPoint.mattr, 4)}
          </div>
          <div className="text-xs text-teal-800 dark:text-teal-200">
            {prefixN <= windowW
              ? 'N ≤ w: coincide com TTR clássica!'
              : `Estabilizada em ${prefixN - windowW + 1} janelas móveis`}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Divergência (MATTR − TTR)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            +{formatPtNumber(currentPoint.mattr - currentPoint.classicTtr, 4)}
          </div>
          <div className="text-xs text-ink-muted">
            Viés de comprimento neutralizado
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-ink">
            Decaimento da TTR clássica vs. Estabilização da MATTR no mesmo texto contínuo
          </span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-rose-800 dark:text-rose-200 font-medium">
              <span className="h-0.5 w-4 bg-rose-600 dark:bg-plot-rose inline-block" /> TTR Clássica (V/N)
            </span>
            <span className="inline-flex items-center gap-1.5 text-teal-800 dark:text-teal-200 font-medium">
              <span className="h-0.5 w-4 bg-teal-700 dark:bg-atlas-teal inline-block" /> MATTR (NILC-Metrix)
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {[0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={yScale(tick)}
                x2={width - pad.right}
                y2={yScale(tick)}
                stroke="var(--color-plot-grid)"
              />
              <text
                x={pad.left - 8}
                y={yScale(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-muted text-[10px]"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Limiar N = w */}
          {windowW <= maxN && (
            <g>
              <line
                x1={xScale(windowW)}
                y1={pad.top}
                x2={xScale(windowW)}
                y2={height - pad.bottom}
                stroke="var(--color-atlas-teal)"
                strokeDasharray="4 4"
                strokeOpacity={0.6}
              />
              <text
                x={xScale(windowW) + 5}
                y={pad.top + 12}
                className="fill-atlas-teal text-[10px] font-medium"
              >
                Limiar N = w ({windowW})
              </text>
            </g>
          )}

          <path d={classicPath} fill="none" stroke="var(--color-plot-rose)" strokeWidth={2.5} />
          <path d={mattrPath} fill="none" stroke="var(--color-atlas-teal)" strokeWidth={2.5} />

          {/* Cursor vertical N atual */}
          <line
            x1={xScale(prefixN)}
            y1={pad.top}
            x2={xScale(prefixN)}
            y2={height - pad.bottom}
            stroke="var(--color-ink)"
            strokeWidth={1.5}
          />
          <circle
            cx={xScale(prefixN)}
            cy={yScale(currentPoint.classicTtr)}
            r={5}
            fill="var(--color-plot-rose)"
            stroke="var(--color-paper-card)"
            strokeWidth={2}
          />
          <circle
            cx={xScale(prefixN)}
            cy={yScale(currentPoint.mattr)}
            r={5}
            fill="var(--color-atlas-teal)"
            stroke="var(--color-paper-card)"
            strokeWidth={2}
          />

          <line
            x1={pad.left}
            y1={height - pad.bottom}
            x2={width - pad.right}
            y2={height - pad.bottom}
            stroke="var(--color-ink)"
          />
          {[40, 80, 120, 160, 200].filter((t) => t <= maxN).map((tick) => (
            <g key={tick} transform={`translate(${xScale(tick)}, ${height - pad.bottom})`}>
              <line y2={5} stroke="var(--color-ink)" />
              <text y={18} textAnchor="middle" className="fill-ink-muted text-[10px]">
                {tick}
              </text>
            </g>
          ))}
          <text
            x={(pad.left + width - pad.right) / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-ink text-[11px] font-medium"
          >
            Número de tokens (N)
          </text>
        </svg>
      </div>
    </div>
  );
}

function BrunetComparisonLab({ metric }: { metric: MetricRecord }) {
  const [tokensN, setTokensN] = useState(120);
  const [richness, setRichness] = useState(0.75);

  const current = useMemo(() => simulateHeapsPoint(tokensN, richness), [tokensN, richness]);
  const curve = useMemo(() => {
    const pts = [];
    for (let n = 30; n <= 800; n += 15) {
      pts.push(simulateHeapsPoint(n, richness));
    }
    return pts;
  }, [richness]);

  const width = 560;
  const height = 240;
  const pad = { top: 20, right: 24, bottom: 38, left: 48 };
  const xScale = scaleLinear().domain([20, 800]).range([pad.left, width - pad.right]);
  const yScale = scaleLinear().domain([5, 18]).range([height - pad.bottom, pad.top]);

  const brunetPath =
    line<(typeof curve)[number]>()
      .x((d) => xScale(d.n))
      .y((d) => yScale(d.brunet))(curve) ?? '';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="brunet-n" className="font-medium text-ink">
              Comprimento simulado (N tokens)
            </label>
            <span className="font-code font-semibold text-ink">{tokensN}</span>
          </div>
          <input
            id="brunet-n"
            type="range"
            min={30}
            max={800}
            step={10}
            value={tokensN}
            onChange={(e) => setTokensN(Number(e.target.value))}
            className="mt-1 w-full accent-ink"
          />
        </div>
        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="brunet-k" className="font-medium text-ink">
              Riqueza lexical (Lei de Heaps)
            </label>
            <span className="font-code font-semibold text-atlas-amber">
              {Math.round(richness * 100)}%
            </span>
          </div>
          <input
            id="brunet-k"
            type="range"
            min={0.45}
            max={0.95}
            step={0.05}
            value={richness}
            onChange={(e) => setRichness(Number(e.target.value))}
            className="mt-1 w-full accent-atlas-amber"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/55 p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-amber-900 dark:text-amber-100">
            Índice de Brunet (W)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-amber-950 dark:text-amber-100">
            {formatPtNumber(current.brunet, 3)}
          </div>
          <div className="text-xs text-amber-800 dark:text-amber-200">Menor W = vocabulário mais rico</div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Vocabulário estimado (V / N)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {current.v} / {current.n}
          </div>
          <div className="text-xs text-ink-muted">
            TTR clássica equivalente: {formatPtNumber(current.classicTtr, 3)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Expoente V^(−0,165)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-teal">
            {formatPtNumber(Math.pow(current.v, -0.165), 4)}
          </div>
          <div className="text-xs text-ink-muted">
            Mais types V → expoente menor → W menor
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-ink">
            Curva W(N) simulada + pontos reais dos Golden Snapshots do NILC-Metrix
          </span>
          <button
            type="button"
            onClick={() => {
              setTokensN(120);
              setRichness(0.75);
            }}
            className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Resetar
          </button>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {[6, 9, 12, 15, 18].map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={yScale(tick)}
                x2={width - pad.right}
                y2={yScale(tick)}
                stroke="var(--color-plot-grid)"
              />
              <text
                x={pad.left - 8}
                y={yScale(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-muted text-[10px]"
              >
                {tick}
              </text>
            </g>
          ))}

          <path d={brunetPath} fill="none" stroke="var(--color-atlas-amber)" strokeWidth={2.5} />

          {/* Golden benchmarks reais do NILC-Metrix */}
          {metric.officialBenchmarks.map((bm) => {
            const cx = xScale(Math.min(800, Math.max(20, bm.wordCount)));
            const cy = yScale(Math.min(18, Math.max(5, bm.officialValue)));
            return (
              <g key={bm.id}>
                <circle cx={cx} cy={cy} r={5} fill="var(--color-atlas-teal)" stroke="var(--color-paper-card)" strokeWidth={1.5} />
                <text
                  x={cx + 7}
                  y={cy - 4}
                  className="fill-atlas-teal text-[9px] font-medium"
                >
                  {bm.id} ({formatPtNumber(bm.officialValue, 1)})
                </text>
              </g>
            );
          })}

          <circle
            cx={xScale(current.n)}
            cy={yScale(Math.min(18, Math.max(5, current.brunet)))}
            r={6.5}
            fill="var(--color-ink)"
            stroke="var(--color-paper-card)"
            strokeWidth={2}
          />

          <line
            x1={pad.left}
            y1={height - pad.bottom}
            x2={width - pad.right}
            y2={height - pad.bottom}
            stroke="var(--color-ink)"
          />
          {[100, 300, 500, 700].map((tick) => (
            <g key={tick} transform={`translate(${xScale(tick)}, ${height - pad.bottom})`}>
              <line y2={5} stroke="var(--color-ink)" />
              <text y={18} textAnchor="middle" className="fill-ink-muted text-[10px]">
                {tick}
              </text>
            </g>
          ))}
          <text
            x={(pad.left + width - pad.right) / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-ink text-[11px] font-medium"
          >
            Total de palavras (N) — note a deriva suave mesmo com a normalização de Brunet
          </text>
        </svg>
      </div>
    </div>
  );
}

function WpsOutlierLab({ metric }: { metric: MetricRecord }) {
  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];

  const [baseMode, setBaseMode] = useState<'balanced' | 'outlier'>('outlier');
  const [outlierLen, setOutlierLen] = useState<number>(43);
  const [abbreviationBug, setAbbreviationBug] = useState<boolean>(false);

  const rawLengths = useMemo(() => {
    if (baseMode === 'balanced') {
      return sampleLow.annotations.sentences.map((s) => s.tokens.length);
    }
    return [7, 8, 9, outlierLen, 2];
  }, [baseMode, outlierLen, sampleLow]);

  const effectiveLengths = useMemo(
    () =>
      abbreviationBug
        ? simulateAbbreviationSplit(
            rawLengths,
            rawLengths.indexOf(Math.max(...rawLengths))
          )
        : rawLengths,
    [rawLengths, abbreviationBug]
  );

  const stats = useMemo(
    () => computeSentenceLengthStats(effectiveLengths),
    [effectiveLengths]
  );

  const width = 560;
  const height = 240;
  const pad = { top: 24, right: 24, bottom: 38, left: 44 };
  const maxVal = Math.max(65, ...effectiveLengths);
  const yScale = scaleLinear().domain([0, maxVal]).range([height - pad.bottom, pad.top]);
  const barGap = 14;
  const plotW = width - pad.left - pad.right;
  const barW = Math.min(
    72,
    (plotW - barGap * (effectiveLengths.length + 1)) / Math.max(effectiveLengths.length, 1)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setBaseMode('balanced');
              setAbbreviationBug(false);
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              baseMode === 'balanced'
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Texto A (Homogêneo: 7,0)
          </button>
          <button
            type="button"
            onClick={() => setBaseMode('outlier')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              baseMode === 'outlier'
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Cenário com Outlier ({sampleHigh.computedMetrics.maxSentenceLen} palavras)
          </button>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100 sm:text-sm">
          <input
            type="checkbox"
            checked={abbreviationBug}
            onChange={(e) => setAbbreviationBug(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>Simular quebra falsa em abreviação (&quot;Dr.&quot; / &quot;C.&quot;)</span>
        </label>
      </div>

      {baseMode === 'outlier' && (
        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="wps-outlier" className="font-medium text-ink">
              Comprimento da sentença outlier (S4) — mantendo S1, S2, S3 e S5 fixas
            </label>
            <span className="font-code font-semibold text-atlas-rose">
              {outlierLen} palavras
            </span>
          </div>
          <input
            id="wps-outlier"
            type="range"
            min={6}
            max={65}
            step={1}
            value={outlierLen}
            onChange={(e) => setOutlierLen(Number(e.target.value))}
            className="mt-1 w-full accent-atlas-rose"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            words_per_sentence (Média)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(stats.mean, 2)}
          </div>
        </div>
        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/55 p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-teal-900 dark:text-teal-100">
            Mediana (robusta)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-teal-950 dark:text-teal-100">
            {formatPtNumber(stats.median, 1)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Desvio-padrão (std)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-amber">
            {formatPtNumber(stats.std, 2)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Totais (W / S)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {stats.words} / {stats.sentences}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-ink">
            Distribuição de palavras por sentença: Média vs. Mediana
          </span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-rose-800 dark:text-rose-200 font-medium">
              <span className="h-0.5 w-4 bg-rose-600 dark:bg-plot-rose inline-block" /> Média ({formatPtNumber(stats.mean, 1)})
            </span>
            <span className="inline-flex items-center gap-1.5 text-teal-800 dark:text-teal-200 font-medium">
              <span className="h-0.5 w-4 bg-teal-700 dark:bg-atlas-teal inline-block" /> Mediana ({formatPtNumber(stats.median, 1)})
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {[0, 15, 30, 45, 60].map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={yScale(tick)}
                x2={width - pad.right}
                y2={yScale(tick)}
                stroke="var(--color-plot-grid)"
              />
              <text
                x={pad.left - 8}
                y={yScale(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-muted text-[10px]"
              >
                {tick}
              </text>
            </g>
          ))}

          {effectiveLengths.map((len, i) => {
            const totalBarsW =
              effectiveLengths.length * barW + (effectiveLengths.length - 1) * barGap;
            const startX = pad.left + (plotW - totalBarsW) / 2;
            const x = startX + i * (barW + barGap);
            const y = yScale(len);
            const h = height - pad.bottom - y;
            const isOutlier = len >= 25;
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(2, h)}
                  rx={6}
                  fill={isOutlier ? 'var(--color-atlas-rose)' : 'var(--color-ink)'}
                  opacity={0.85}
                />
                <text
                  x={x + barW / 2}
                  y={y - 6}
                  textAnchor="middle"
                  className="font-code text-[10px] font-bold fill-ink"
                >
                  {len}
                </text>
                <text
                  x={x + barW / 2}
                  y={height - pad.bottom + 16}
                  textAnchor="middle"
                  className="font-code text-[10px] fill-ink-muted"
                >
                  S{i + 1}
                </text>
              </g>
            );
          })}

          {/* Linha da Média */}
          <line
            x1={pad.left}
            y1={yScale(stats.mean)}
            x2={width - pad.right}
            y2={yScale(stats.mean)}
            stroke="var(--color-plot-rose)"
            strokeWidth={2}
            strokeDasharray="6 3"
          />
          {/* Linha da Mediana */}
          <line
            x1={pad.left}
            y1={yScale(stats.median)}
            x2={width - pad.right}
            y2={yScale(stats.median)}
            stroke="var(--color-atlas-teal)"
            strokeWidth={2}
          />
          <line
            x1={pad.left}
            y1={height - pad.bottom}
            x2={width - pad.right}
            y2={height - pad.bottom}
            stroke="var(--color-ink)"
          />
        </svg>
      </div>
    </div>
  );
}

function HonoreSingularityLab({ metric }: { metric: MetricRecord }) {
  const [nTokens, setNTokens] = useState<number>(100);
  const [hapaxPct, setHapaxPct] = useState<number>(85);
  const [useGuard, setUseGuard] = useState<boolean>(true);

  const hapaxRatio = hapaxPct / 100;
  const current = useMemo(
    () => computeHonoreParametric(nTokens, hapaxRatio, useGuard),
    [nTokens, hapaxRatio, useGuard]
  );
  const series = useMemo(() => buildHonoreSingularitySeries(nTokens), [nTokens]);

  const width = 560;
  const height = 250;
  const pad = { top: 20, right: 24, bottom: 38, left: 56 };
  const xScale = scaleLinear().domain([0.2, 1.0]).range([pad.left, width - pad.right]);
  const yCap = Math.max(3000, Math.min(6000, (100 * Math.log10(nTokens)) / 0.04));
  const yScale = scaleLinear().domain([0, yCap]).range([height - pad.bottom, pad.top]);

  const smoothPoints = series.filter((pt) => !pt.guardTriggered && pt.score <= yCap);
  const guardPoint = series.find((pt) => pt.guardTriggered);
  const curvePath =
    line<{ hapaxRatio: number; score: number }>()
      .x((d) => xScale(d.hapaxRatio))
      .y((d) => yScale(Math.min(yCap, d.score)))(smoothPoints) ?? '';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="rounded-xl border border-ink/15 bg-panel p-4 text-white">
            <div className="text-xs uppercase tracking-wide text-stone-300">
              Estatística de Honoré (R)
            </div>
            <div className="mt-1 font-code text-3xl font-bold">
              {Number.isFinite(current.score) ? formatPtNumber(current.score, 2) : '∞ (divisão por 0)'}
            </div>
            <p className="mt-1 font-code text-xs text-stone-300">
              100 × log₁₀({nTokens}) / {formatPtNumber(current.divisor, 3)}
              {current.guardTriggered ? '  ← GUARDA OFICIAL divisor=0,1!' : ''}
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-rule bg-paper p-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-ink">
                <label htmlFor="honore-n">Total de palavras (N)</label>
                <span className="font-code font-bold">{nTokens}</span>
              </div>
              <input
                id="honore-n"
                type="range"
                min={10}
                max={800}
                step={2}
                value={nTokens}
                onChange={(e) => setNTokens(Number(e.target.value))}
                className="mt-1 w-full accent-ink"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-ink">
                <label htmlFor="honore-ratio">Fração de hapax legomena (V₁ / V)</label>
                <span className="font-code font-bold text-atlas-rose">
                  {formatPtNumber(hapaxRatio, 2)}
                </span>
              </div>
              <input
                id="honore-ratio"
                type="range"
                min={20}
                max={100}
                step="any"
                value={hapaxPct}
                onChange={(e) => setHapaxPct(Number(e.target.value))}
                className="mt-1 w-full accent-atlas-rose"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setNTokens(12);
                  setHapaxPct(100 * (10 / 11));
                  setUseGuard(true);
                }}
                className="rounded-lg border border-rule bg-paper-card px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
              >
                10/11 hapax (N=12)
              </button>
              <button
                type="button"
                onClick={() => {
                  setNTokens(12);
                  setHapaxPct(100);
                  setUseGuard(true);
                }}
                className="rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 px-2.5 py-1 text-xs font-semibold text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/65"
              >
                Golden menino_colou (V₁=V, N=12)
              </button>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-body">
              <input
                type="checkbox"
                checked={useGuard}
                onChange={(e) => setUseGuard(e.target.checked)}
                className="h-3.5 w-3.5 accent-ink"
              />
              <span>
                Aplicar guarda oficial NILC-Metrix (
                <code className="font-code">if divisor == 0: divisor = 0.1</code>)
              </span>
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-7">
          <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
            <span className="font-semibold text-ink">
              Assíntota de Honoré (V₁/V → 1) e salto descontínuo em V₁ = V
            </span>
            <span className="font-code text-rose-700 dark:text-rose-300">● salto divisor = 0,1</span>
          </div>
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <line
              x1={pad.left}
              y1={height - pad.bottom}
              x2={width - pad.right}
              y2={height - pad.bottom}
              stroke="var(--color-ink)"
            />
            <line
              x1={pad.left}
              y1={pad.top}
              x2={pad.left}
              y2={height - pad.bottom}
              stroke="var(--color-ink)"
            />
            {[0.2, 0.4, 0.6, 0.8, 1.0].map((tick) => (
              <text
                key={tick}
                x={xScale(tick)}
                y={height - pad.bottom + 16}
                textAnchor="middle"
                className="fill-ink-muted font-code text-[10px]"
              >
                {tick.toFixed(1)}
              </text>
            ))}
            <path d={curvePath} fill="none" stroke="var(--color-atlas-blue)" strokeWidth={2.5} />
            {guardPoint && (
              <g>
                <line
                  x1={xScale(0.96)}
                  y1={yScale(Math.min(yCap, computeHonoreParametric(nTokens, 0.96, true).score))}
                  x2={xScale(1.0)}
                  y2={yScale(Math.min(yCap, guardPoint.score))}
                  stroke="var(--color-plot-rose)"
                  strokeWidth={1.8}
                  strokeDasharray="4 3"
                />
                <circle
                  cx={xScale(1.0)}
                  cy={yScale(Math.min(yCap, guardPoint.score))}
                  r={6}
                  fill="var(--color-plot-rose)"
                  stroke="var(--color-paper-card)"
                  strokeWidth={2}
                />
              </g>
            )}
            {Number.isFinite(current.score) && (
              <circle
                cx={xScale(hapaxRatio)}
                cy={yScale(Math.min(yCap, current.score))}
                r={7}
                fill="var(--color-ink)"
                stroke="var(--color-paper-card)"
                strokeWidth={2}
              />
            )}
            <text
              x={width / 2}
              y={height - 4}
              textAnchor="middle"
              className="fill-ink-muted text-[11px]"
            >
              Razão V₁ / V (fração de palavras usadas uma única vez)
            </text>
          </svg>
          {current.guardTriggered && (
            <div className="mt-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/55 p-2.5 text-xs text-rose-950 dark:text-rose-100">
              <strong>Salto não-monotônico ativo:</strong> em <code>tokens.py:301-302</code>,
              como <code>1 - V₁/V == 0</code>, o NILC-Metrix substitui o divisor por{' '}
              <strong>0,1</strong> — derrubando R para o mesmo nível de <code>V₁/V = 0,90</code>!
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-ink-muted">
            <span>Benchmarks reais:</span>
            {metric.officialBenchmarks.slice(0, 4).map((bm) => (
              <span key={bm.id} className="rounded bg-paper border border-rule px-2 py-0.5 font-code">
                {bm.id}: <strong>{formatPtNumber(bm.officialValue, 1)}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DaleChallFormulaLab({ metric }: { metric: MetricRecord }) {
  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];

  const [pdw, setPdw] = useState<number>(18);
  const [asl, setAsl] = useState<number>(15);
  const [duelIdx, setDuelIdx] = useState<0 | 1>(1);

  const sliderRes = useMemo(() => computeDaleChallAdapted(pdw, asl), [pdw, asl]);
  const duelSample = duelIdx === 0 ? sampleLow : sampleHigh;
  const duelFlesch = duelSample.computedMetrics.fleschContrast ?? 0;

  const width = 520;
  const height = 225;
  const pad = { top: 18, right: 20, bottom: 36, left: 48 };
  const xScale = scaleLinear().domain([0, 60]).range([pad.left, width - pad.right]);
  const yScale = scaleLinear().domain([0, 15]).range([height - pad.bottom, pad.top]);

  const leftLine = `M ${xScale(0)} ${yScale(computeDaleChallAdapted(0, asl).score)} L ${xScale(5)} ${yScale(computeDaleChallAdapted(5, asl).score)}`;
  const rightLine = `M ${xScale(5.01)} ${yScale(computeDaleChallAdapted(5.01, asl).score)} L ${xScale(60)} ${yScale(computeDaleChallAdapted(60, asl).score)}`;

  return (
    <div className="space-y-5">
      {/* Duelo direto Dale-Chall vs Flesch */}
      <div className="rounded-xl border border-rule bg-paper p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink">
            Duelo ao vivo: Dale-Chall (familiaridade lexical) vs. Flesch (sílabas)
          </span>
          <div className="flex flex-wrap gap-2">
            {([0, 1] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setDuelIdx(idx);
                  const s = idx === 0 ? sampleLow : sampleHigh;
                  setPdw(s.computedMetrics.pdwPercent ?? 0);
                  setAsl(s.computedMetrics.asl ?? 7);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  duelIdx === idx
                    ? 'bg-ink text-on-ink'
                    : 'bg-paper-card border border-rule text-ink-body hover:bg-paper-muted'
                }`}
              >
                {idx === 0 ? 'Palavras longas familiares' : 'Jargão jurídico curto'}
              </button>
            ))}
          </div>
        </div>

        <blockquote className="rounded-lg border border-rule bg-paper-card p-3 font-editorial text-sm text-ink">
          “{duelSample.rawText}”
        </blockquote>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-atlas-teal/30 bg-paper-card p-3">
            <div className="text-[11px] font-semibold uppercase text-atlas-teal">
              dalechall_adapted (maior = mais difícil)
            </div>
            <div className="mt-0.5 font-code text-2xl font-bold text-ink">
              {formatPtNumber(duelSample.oracleScore, 2)}
            </div>
            <div className="text-[11px] text-ink-muted">
              PDW = {formatPtNumber(duelSample.computedMetrics.pdwPercent ?? 0, 1)}% · ASL ={' '}
              {formatPtNumber(duelSample.computedMetrics.asl ?? 0, 2)}
            </div>
          </div>
          <div className="rounded-lg border border-atlas-rose/30 bg-paper-card p-3">
            <div className="text-[11px] font-semibold uppercase text-atlas-rose">
              flesch no mesmo texto (maior = mais fácil!)
            </div>
            <div className="mt-0.5 font-code text-2xl font-bold text-ink">
              {formatPtNumber(duelFlesch, 2)}
            </div>
            <div className="text-[11px] text-ink-muted">
              {duelIdx === 1
                ? 'Flesch acha "muito fácil" (>100), mas Dale-Chall condena como pós-graduação!'
                : 'Flesch penaliza sílabas longas ("cozinheira", "chocolate"), mas Dale-Chall vê vocabulário elementar!'}
            </div>
          </div>
        </div>
      </div>

      {/* Sliders + Degrau descontínuo em PDW = 5% */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="rounded-xl border border-ink/15 bg-panel p-4 text-white">
            <div className="text-xs uppercase tracking-wide text-stone-300">
              Dale-Chall calculado nos sliders
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-code text-3xl font-bold">
                {formatPtNumber(sliderRes.score, 2)}
              </span>
              <span className="text-xs text-amber-300">{sliderRes.band.labelPt}</span>
            </div>
            <p className="mt-1 font-code text-[11px] text-stone-300">
              0,1579×{formatPtNumber(pdw, 1)} + 0,0496×{formatPtNumber(asl, 1)}
              {sliderRes.appliedThresholdBonus ? ' + 3,6365 (PDW > 5%)' : ' + 0 (PDW ≤ 5%)'}
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-rule bg-paper p-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-ink">
                <label htmlFor="dc-pdw">% Palavras não-familiares (PDW)</label>
                <span className="font-code font-bold text-atlas-rose">
                  {formatPtNumber(pdw, 1)}%
                </span>
              </div>
              <input
                id="dc-pdw"
                type="range"
                min={0}
                max={60}
                step={0.5}
                value={pdw}
                onChange={(e) => setPdw(Number(e.target.value))}
                className="mt-1 w-full accent-atlas-rose"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-ink">
                <label htmlFor="dc-asl">Palavras por sentença (ASL)</label>
                <span className="font-code font-bold">{formatPtNumber(asl, 1)}</span>
              </div>
              <input
                id="dc-asl"
                type="range"
                min={4}
                max={40}
                step={0.5}
                value={asl}
                onChange={(e) => setAsl(Number(e.target.value))}
                className="mt-1 w-full accent-ink"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPdw(4.5)}
                className="rounded border border-rule bg-paper-card px-2 py-1 text-xs hover:bg-paper-muted"
              >
                PDW = 4,5% (sem salto)
              </button>
              <button
                type="button"
                onClick={() => setPdw(5.5)}
                className="rounded border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 px-2 py-1 text-xs font-semibold text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/65"
              >
                PDW = 5,5% (+3,6365!)
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-7">
          <div className="mb-2 text-xs font-semibold text-ink">
            Degrau descontínuo de +3,6365 em PDW = 5% (ASL = {formatPtNumber(asl, 1)})
          </div>
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <line x1={pad.left} y1={height - pad.bottom} x2={width - pad.right} y2={height - pad.bottom} stroke="var(--color-ink)" />
            <line x1={pad.left} y1={pad.top} x2={pad.left} y2={height - pad.bottom} stroke="var(--color-ink)" />
            <line
              x1={xScale(5)}
              y1={pad.top}
              x2={xScale(5)}
              y2={height - pad.bottom}
              stroke="var(--color-plot-rose)"
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
            <path d={leftLine} fill="none" stroke="var(--color-atlas-teal)" strokeWidth={2.8} />
            <path d={rightLine} fill="none" stroke="var(--color-atlas-blue)" strokeWidth={2.8} />
            <circle
              cx={xScale(pdw)}
              cy={yScale(Math.min(15, sliderRes.score))}
              r={6.5}
              fill="var(--color-atlas-rose)"
              stroke="var(--color-paper-card)"
              strokeWidth={2}
            />
            {[0, 5, 20, 40, 60].map((t) => (
              <text
                key={t}
                x={xScale(t)}
                y={height - pad.bottom + 15}
                textAnchor="middle"
                className="fill-ink-muted font-code text-[10px]"
              >
                {t}%
              </text>
            ))}
            <text
              x={xScale(5) + 6}
              y={pad.top + 14}
              className="fill-rose-700 dark:fill-rose-300 font-code text-[10px] font-bold"
            >
              salto +3,6365 em PDW &gt; 5%
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

function KenLmCrossEntropyLab({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [normalizeByTokens, setNormalizeByTokens] = useState(false);

  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];
  const activeSample = sampleIdx === 0 ? sampleLow : sampleHigh;

  const statsLow = useMemo(
    () => computeCrossEntropyStats(sampleLow.annotations.sentences),
    [sampleLow]
  );
  const statsHigh = useMemo(
    () => computeCrossEntropyStats(sampleHigh.annotations.sentences),
    [sampleHigh]
  );
  const activeStats = sampleIdx === 0 ? statsLow : statsHigh;
  const activeScore = normalizeByTokens
    ? activeStats.tokenEntropyMean
    : activeStats.charEntropyMean;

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
                ? 'Texto A (Ordem canônica · 0,470)'
                : 'Texto B (Ordem embaralhada · 0,762)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/55 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 sm:text-sm">
          <input
            type="checkbox"
            checked={normalizeByTokens}
            onChange={(e) => setNormalizeByTokens(e.target.checked)}
            className="h-4 w-4 accent-amber-700 dark:accent-atlas-amber"
          />
          <span>Dividir por palavras/tokens em vez de caracteres (syntax.py:279)</span>
        </label>
      </div>

      <blockquote className="rounded-xl border border-rule bg-paper p-3.5 font-editorial text-sm text-ink">
        “{activeSample.rawText}”
      </blockquote>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-4 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            {normalizeByTokens
              ? 'Entropia por palavra (−log₁₀P / tokens)'
              : 'cross_entropy oficial (−log₁₀P / chars)'}
          </div>
          <div className="mt-1 font-code text-3xl font-bold">
            {formatPtNumber(activeScore, 3)}
          </div>
          <div className="mt-1 text-[11px] text-teal-300">
            {normalizeByTokens
              ? `Oficial por caracteres: ${formatPtNumber(activeStats.charEntropyMean, 3)}`
              : `Por palavra (padrão PLN): ${formatPtNumber(activeStats.tokenEntropyMean, 3)}`}
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Contraste LSA bag-of-words (A vs. B)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-purple">
            1,000
          </div>
          <div className="text-[11px] text-ink-muted">
            Mesmas 22 palavras → cosseno LSA idêntico, mas KenLM sobe{' '}
            <strong>
              {formatPtNumber(normalizeByTokens
                ? statsHigh.tokenEntropyMean / statsLow.tokenEntropyMean
                : statsHigh.charEntropyMean / statsLow.charEntropyMean, 2)}×
            </strong>
            !
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Normalização em syntax.py:279
          </div>
          <div className="mt-1 font-code text-xl font-bold text-atlas-amber">
            {activeSample.computedMetrics.totalChars} chars vs.{' '}
            {activeSample.computedMetrics.totalWords} tokens
          </div>
          <div className="text-[11px] text-ink-muted">
            Fator de diluição ≈{' '}
            {formatPtNumber(
              (activeSample.computedMetrics.totalChars ?? 1) /
                Math.max(activeSample.computedMetrics.totalWords ?? 1, 1),
              2
            )}
            × letras+espaços/token
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Decomposição por sentença (KenLM 3-gram)
        </div>
        <div className="space-y-2.5">
          {activeStats.perSentence.map((s) => {
            const val = normalizeByTokens ? s.tokenEntropy : s.charEntropy;
            const maxRef = normalizeByTokens ? 8.5 : 1.25;
            const pct = Math.min(100, (val / maxRef) * 100);
            return (
              <div
                key={s.sentenceIndex}
                className="rounded-lg border border-rule-soft bg-paper p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-code font-bold text-ink">
                    S{s.sentenceIndex + 1} · log₁₀P = {formatPtNumber(s.logProb, 3)}
                  </span>
                  <span className="font-code text-ink-muted">
                    {s.charLength} chars · {s.wordCount} tokens →{' '}
                    <strong className="text-ink">{formatPtNumber(val, 3)}</strong>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-paper-muted">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all ${
                      sampleIdx === 0 ? 'bg-atlas-teal' : 'bg-atlas-rose'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SentenceDispersionLab({ metric }: { metric: MetricRecord }) {
  const [bimodalShift, setBimodalShift] = useState<number>(30);
  const [useSampleDdof, setUseSampleDdof] = useState<boolean>(false);

  const lengths = useMemo(() => {
    const d1 = Math.round(bimodalShift / 3);
    const d2 = Math.round(bimodalShift / 3);
    const d3 = bimodalShift - d1 - d2;
    return [14 - d1, 15 - d2, 16 - d3, 15 + bimodalShift];
  }, [bimodalShift]);

  const stats = useMemo(() => computeSentenceDispersion(lengths), [lengths]);
  const activeStd = useSampleDdof ? stats.stdSample : stats.stdPop;
  const otherStd = useSampleDdof ? stats.stdPop : stats.stdSample;
  const pctDiff = activeStd > 0 ? ((otherStd - activeStd) / activeStd) * 100 : 0;

  const width = 540;
  const height = 235;
  const pad = { top: 22, right: 24, bottom: 36, left: 44 };
  const yScale = scaleLinear().domain([0, 50]).range([height - pad.bottom, pad.top]);
  const barW = 72;
  const barGap = 28;
  const totalW = lengths.length * barW + (lengths.length - 1) * barGap;
  const startX = pad.left + (width - pad.left - pad.right - totalW) / 2;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setBimodalShift(0)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              bimodalShift === 0
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Texto A (Cadenciado: [14, 15, 16, 15])
          </button>
          <button
            type="button"
            onClick={() => setBimodalShift(30)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              bimodalShift === 30
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Texto B (Alta dispersão · [4, 5, 6, 45])
          </button>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/55 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100">
          <input
            type="checkbox"
            checked={useSampleDdof}
            onChange={(e) => setUseSampleDdof(e.target.checked)}
            className="h-4 w-4 accent-amber-700 dark:accent-atlas-amber"
          />
          <span>Alternar para ddof=1 (amostral R/pandas/Excel) em vez de np.std (ddof=0)</span>
        </label>
      </div>

      <div>
        <div className="flex justify-between text-sm">
          <label htmlFor="disp-shift" className="font-medium text-ink">
            Concentração em S4 (transfere palavras de S1–S3 para S4 mantendo Média = 15,0 fixa)
          </label>
          <span className="font-code font-semibold text-atlas-rose">
            [{lengths.join(', ')}]
          </span>
        </div>
        <input
          id="disp-shift"
          type="range"
          min={0}
          max={30}
          step={1}
          value={bimodalShift}
          onChange={(e) => setBimodalShift(Number(e.target.value))}
          className="mt-1 w-full accent-atlas-rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            {useSampleDdof
              ? 'Desvio amostral (ddof=1 · S−1)'
              : 'sentence_length_std (np.std ddof=0)'}
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(activeStd, 2)}
          </div>
          <div className="text-[11px] text-amber-300">
            {useSampleDdof ? 'Oficial ddof=0' : 'Amostral ddof=1'}: {formatPtNumber(otherStd, 2)}{' '}
            ({pctDiff > 0 ? '+' : ''}{formatPtNumber(pctDiff, 1)}%)
          </div>
        </div>

        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/55 p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-teal-900 dark:text-teal-100">
            words_per_sentence (CONGELADA!)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-teal-950 dark:text-teal-100">
            {formatPtNumber(stats.mean, 2)}
          </div>
          <div className="text-[11px] text-teal-800 dark:text-teal-200">
            60 palavras ÷ 4 sentenças em toda a faixa!
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Amplitude (mín – máx) · CV
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-ink">
            {stats.min}–{stats.max}{' '}
            <span className="text-xs font-normal text-ink-muted">
              (CV {formatPtNumber(stats.cv, 2)})
            </span>
          </div>
          <div className="text-[11px] text-ink-muted">
            Golden menino_colou (1 frase): {formatPtNumber(metric.officialBenchmarks[0]?.officialValue ?? 0, 2)}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-ink">
            Comprimentos das 4 sentenças e faixa Média ± 1σ
          </span>
          <span className="font-code text-teal-800 dark:text-teal-200">
            Média fixa = 15,0 · σ = {formatPtNumber(activeStd, 2)}
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          <rect
            x={pad.left}
            y={yScale(Math.min(50, stats.mean + activeStd))}
            width={width - pad.left - pad.right}
            height={Math.max(
              2,
              yScale(Math.max(0, stats.mean - activeStd)) -
                yScale(Math.min(50, stats.mean + activeStd))
            )}
            fill="var(--color-atlas-amber)"
            opacity={0.14}
          />
          {[0, 15, 30, 45].map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={yScale(tick)}
                x2={width - pad.right}
                y2={yScale(tick)}
                stroke="var(--color-plot-grid)"
              />
              <text
                x={pad.left - 8}
                y={yScale(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-muted text-[10px]"
              >
                {tick}
              </text>
            </g>
          ))}
          {lengths.map((len, i) => {
            const x = startX + i * (barW + barGap);
            const y = yScale(len);
            const h = height - pad.bottom - y;
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(2, h)}
                  rx={6}
                  fill={Math.abs(len - stats.mean) > 10 ? 'var(--color-atlas-rose)' : 'var(--color-ink)'}
                  opacity={0.86}
                />
                <text
                  x={x + barW / 2}
                  y={y - 6}
                  textAnchor="middle"
                  className="font-code text-[11px] font-bold fill-ink"
                >
                  {len}
                </text>
                <text
                  x={x + barW / 2}
                  y={height - pad.bottom + 16}
                  textAnchor="middle"
                  className="font-code text-[10px] fill-ink-muted"
                >
                  S{i + 1}
                </text>
              </g>
            );
          })}
          <line
            x1={pad.left}
            y1={yScale(stats.mean)}
            x2={width - pad.right}
            y2={yScale(stats.mean)}
            stroke="var(--color-atlas-teal)"
            strokeWidth={2.2}
            strokeDasharray="6 3"
          />
          <line
            x1={pad.left}
            y1={height - pad.bottom}
            x2={width - pad.right}
            y2={height - pad.bottom}
            stroke="var(--color-ink)"
          />
        </svg>
      </div>
    </div>
  );
}

function GunningFogTripleLab({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [minSyllables, setMinSyllables] = useState<number>(3);

  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];
  const activeSample = sampleIdx === 0 ? sampleLow : sampleHigh;

  const catalogSyllables = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of [sampleLow, sampleHigh]) {
      for (const sent of s.annotations.sentences) {
        for (const tok of sent.tokens) {
          if (tok.syllables) map.set(tok.text, tok.syllables);
        }
      }
    }
    return map;
  }, [sampleLow, sampleHigh]);

  const fogRes = useMemo(
    () => computeGunningFogPt(activeSample.rawText, minSyllables, catalogSyllables),
    [activeSample.rawText, minSyllables, catalogSyllables]
  );

  const daleChallContrast = sampleIdx === 0 ? 11.28 : 0.496;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSampleIdx(1)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              sampleIdx === 1
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Texto B (Cena escolar · trissílabas cotidianas)
          </button>
          <button
            type="button"
            onClick={() => setSampleIdx(0)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              sampleIdx === 0
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Texto A (Jargão jurídico curto)
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMinSyllables(3)}
            className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
              minSyllables === 3
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-rule bg-paper-card text-ink hover:bg-paper-muted'
            }`}
          >
            ≥ 3 sílabas (oficial inglês)
          </button>
          <button
            type="button"
            onClick={() => setMinSyllables(4)}
            className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
              minSyllables === 4
                ? 'border-teal-600 bg-teal-700 text-white'
                : 'border-rule bg-paper-card text-ink hover:bg-paper-muted'
            }`}
          >
            ≥ 4 sílabas (adaptado PT-BR)
          </button>
        </div>
      </div>

      <div>
        <div className="flex justify-between text-sm">
          <label htmlFor="fog-min-syl" className="font-medium text-ink">
            Corte silábico de &quot;palavra complexa&quot; (oficial{' '}
            <code className="font-code text-xs">guten.py:5197</code> = 3)
          </label>
          <span className="font-code font-semibold text-atlas-rose">
            ≥ {minSyllables} sílabas ({fogRes.complexCount}/{fogRes.words} ={' '}
            {formatPtNumber(fogRes.complexPct, 1)}%)
          </span>
        </div>
        <input
          id="fog-min-syl"
          type="range"
          min={2}
          max={5}
          step={1}
          value={minSyllables}
          onChange={(e) => setMinSyllables(Number(e.target.value))}
          className="mt-1 w-full accent-atlas-rose"
        />
      </div>

      {/* Duelo Triplo Categoria #14 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-4 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            gunning_fox (corte ≥ {minSyllables} síl.)
          </div>
          <div className="mt-1 font-code text-3xl font-bold">
            {formatPtNumber(fogRes.fog, 2)}
          </div>
          <div className="text-[11px] text-amber-300">
            0,4 × ({formatPtNumber(fogRes.asl, 2)} + {formatPtNumber(fogRes.complexPct, 1)}%)
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            flesch PT-BR (↑ mais fácil)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-teal">
            {formatPtNumber(fogRes.fleschContrast, 2)}
          </div>
          <div className="text-[11px] text-ink-muted">
            {sampleIdx === 0
              ? 'Enganado junto com Gunning Fog (>100!)'
              : 'Penalizado, porém recalibrado (+42 pts)'}
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            dalechall_adapted (↑ mais difícil)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-blue">
            {formatPtNumber(daleChallContrast, 2)}
          </div>
          <div className="text-[11px] text-ink-muted">
            {sampleIdx === 0
              ? 'Pós-graduação: captura jargão curto!'
              : 'Elementar: vocabulário 100% familiar!'}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Palavras classificadas como &quot;complexas&quot; (≥ {minSyllables} sílabas · CECI)
          </span>
          <span>
            Complexas: <strong>{fogRes.complexCount}</strong> / {fogRes.words}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {fogRes.tokens.map((tok, i) => (
            <span
              key={i}
              className={`rounded-md border px-2 py-1 font-code text-xs ${
                tok.isComplex
                  ? 'border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100 font-semibold'
                  : 'border-rule bg-paper text-ink-muted'
              }`}
            >
              {tok.syllables.join('·')}
              <sup className="ml-0.5 text-[9px] opacity-75">{tok.syllables.length}</sup>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function SentenceThresholdCliffLab({ metric }: { metric: MetricRecord }) {
  const sampleLow = metric.contrastingExamples.samples[0];
  const sampleHigh = metric.contrastingExamples.samples[1];
  const baseLow = useMemo(
    () => sampleLow.annotations.sentences.map((s) => s.tokens.length),
    [sampleLow]
  );
  const baseHigh = useMemo(
    () => sampleHigh.annotations.sentences.map((s) => s.tokens.length),
    [sampleHigh]
  );

  const [useCrossed, setUseCrossed] = useState(false);
  const [deltaWords, setDeltaWords] = useState(0);

  const effectiveLengths = useMemo(() => {
    const base = useCrossed ? baseHigh : baseLow;
    return base.map((l) => Math.max(3, l + deltaWords));
  }, [useCrossed, baseLow, baseHigh, deltaWords]);

  const buckets = useMemo(
    () => classifySentenceLengthBuckets(effectiveLengths),
    [effectiveLengths]
  );

  const width = 560;
  const height = 220;
  const pad = { top: 20, right: 24, bottom: 38, left: 48 };
  const xScale = scaleLinear().domain([0, 26]).range([pad.left, width - pad.right]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setUseCrossed(false);
              setDeltaWords(0);
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              !useCrossed && deltaWords === 0
                ? 'bg-ink text-on-ink'
                : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
            }`}
          >
            Texto A ([14, 15, 15] → 0%)
          </button>
          <button
            type="button"
            onClick={() => {
              setUseCrossed(true);
              setDeltaWords(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
              useCrossed && deltaWords === 0
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/65'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            Texto B ([16, 16, 17] → 100%)
          </button>
        </div>
      </div>

      <div>
        <div className="flex justify-between text-sm">
          <label htmlFor="cliff-delta" className="font-medium text-ink">
            Deslocar comprimento de todas as frases (Δ palavras)
          </label>
          <span className="font-code font-semibold text-ink">
            [{effectiveLengths.join(', ')}] (média {formatPtNumber(buckets.mean, 2)})
          </span>
        </div>
        <input
          id="cliff-delta"
          type="range"
          min={-6}
          max={6}
          step={1}
          value={deltaWords}
          onChange={(e) => setDeltaWords(Number(e.target.value))}
          className="mt-1 w-full accent-atlas-rose"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-rule bg-paper p-3">
          <div className="text-[10px] uppercase tracking-wide text-ink-muted">
            Curtas (≤ 11 · &lt;11,763)
          </div>
          <div className="mt-1 font-code text-xl font-bold text-atlas-teal">
            {formatPtNumber(buckets.shortRatio * 100, 1)}%
          </div>
          <div className="text-[10px] text-ink-muted">{buckets.shortCount} sentença(s)</div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3">
          <div className="text-[10px] uppercase tracking-wide text-ink-muted">
            Médias-curtas (12–13)
          </div>
          <div className="mt-1 font-code text-xl font-bold text-atlas-blue">
            {formatPtNumber(buckets.mediumShortRatio * 100, 1)}%
          </div>
          <div className="text-[10px] text-ink-muted">{buckets.mediumShortCount} sentença(s)</div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3">
          <div className="text-[10px] uppercase tracking-wide text-ink-muted">
            Médias-longas (14–15)
          </div>
          <div className="mt-1 font-code text-xl font-bold text-atlas-amber">
            {formatPtNumber(buckets.mediumLongRatio * 100, 1)}%
          </div>
          <div className="text-[10px] text-ink-muted">{buckets.mediumLongCount} sentença(s)</div>
        </div>
        <div className="rounded-xl border border-ink/15 bg-panel p-3 text-white">
          <div className="text-[10px] uppercase tracking-wide text-stone-300">
            long_sentence_ratio (≥ 16)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(buckets.veryLongRatio, 3)}
          </div>
          <div className="text-[10px] text-amber-300">
            {formatPtNumber(buckets.veryLongRatio * 100, 0)}% muito longas
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Os 3 cortes decimais oficiais (guten.py:3355): 11,763 · 13,027 · 15,908
          </span>
          <span className="font-code text-rose-700 dark:text-rose-300">
            Precipício entre 15 e 16 palavras!
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {/* Zonas das 4 faixas */}
          <rect x={xScale(0)} y={pad.top} width={xScale(SENTENCE_LENGTH_CUTOFFS.CURTA) - xScale(0)} height={height - pad.top - pad.bottom} fill="var(--color-atlas-teal)" opacity={0.1} />
          <rect x={xScale(SENTENCE_LENGTH_CUTOFFS.CURTA)} y={pad.top} width={xScale(SENTENCE_LENGTH_CUTOFFS.MEDIA) - xScale(SENTENCE_LENGTH_CUTOFFS.CURTA)} height={height - pad.top - pad.bottom} fill="var(--color-atlas-blue)" opacity={0.13} />
          <rect x={xScale(SENTENCE_LENGTH_CUTOFFS.MEDIA)} y={pad.top} width={xScale(SENTENCE_LENGTH_CUTOFFS.LONGA) - xScale(SENTENCE_LENGTH_CUTOFFS.MEDIA)} height={height - pad.top - pad.bottom} fill="var(--color-atlas-amber)" opacity={0.15} />
          <rect x={xScale(SENTENCE_LENGTH_CUTOFFS.LONGA)} y={pad.top} width={xScale(26) - xScale(SENTENCE_LENGTH_CUTOFFS.LONGA)} height={height - pad.top - pad.bottom} fill="var(--color-atlas-rose)" opacity={0.14} />

          {/* Linhas de corte (11,763 alinhada à esquerda e 13,027 à direita para 0 sobreposição) */}
          {[
            { v: SENTENCE_LENGTH_CUTOFFS.CURTA, lbl: '11,763', anchor: 'end' as const, dx: -3 },
            { v: SENTENCE_LENGTH_CUTOFFS.MEDIA, lbl: '13,027', anchor: 'start' as const, dx: 3 },
            { v: SENTENCE_LENGTH_CUTOFFS.LONGA, lbl: '15,908', anchor: 'middle' as const, dx: 0 },
          ].map((c) => (
            <g key={c.lbl}>
              <line
                x1={xScale(c.v)}
                y1={pad.top}
                x2={xScale(c.v)}
                y2={height - pad.bottom}
                stroke={c.v === SENTENCE_LENGTH_CUTOFFS.LONGA ? 'var(--color-plot-rose)' : 'var(--color-ink-subtle)'}
                strokeWidth={c.v === SENTENCE_LENGTH_CUTOFFS.LONGA ? 2 : 1.2}
                strokeDasharray="4 3"
              />
              <text
                x={xScale(c.v) + c.dx}
                y={pad.top - 5}
                textAnchor={c.anchor}
                className="font-code text-[9px] fill-ink-muted"
              >
                {c.lbl}
              </text>
            </g>
          ))}

          {/* Barras horizontais das 3 sentenças */}
          {effectiveLengths.map((len, i) => {
            const y = pad.top + 18 + i * 48;
            const isVeryLong = len >= SENTENCE_LENGTH_CUTOFFS.LONGA;
            const barWidth = Math.max(4, xScale(Math.min(26, len)) - xScale(0));
            return (
              <g key={i}>
                <text
                  x={pad.left - 8}
                  y={y + 15}
                  textAnchor="end"
                  className="font-code text-[11px] font-bold fill-ink"
                >
                  S{i + 1}
                </text>
                <rect
                  x={xScale(0)}
                  y={y}
                  width={barWidth}
                  height={24}
                  rx={5}
                  fill={isVeryLong ? 'var(--color-atlas-rose)' : 'var(--color-atlas-amber)'}
                  opacity={0.88}
                />
                <text
                  x={xScale(Math.min(26, len)) + 6}
                  y={y + 16}
                  className="font-code text-[10px] font-bold fill-ink"
                >
                  {len} pal.
                </text>
              </g>
            );
          })}

          <line
            x1={pad.left}
            y1={height - pad.bottom}
            x2={width - pad.right}
            y2={height - pad.bottom}
            stroke="var(--color-ink)"
          />
          {[0, 5, 10, 15, 20, 25].map((tick) => (
            <text
              key={tick}
              x={xScale(tick)}
              y={height - pad.bottom + 15}
              textAnchor="middle"
              className="font-code text-[10px] fill-ink-muted"
            >
              {tick}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function FormulaLab({ metric }: FormulaLabProps) {
  const preset = metric.visualization.interactivePreset;

  if (preset === 'flesch-pt-surface') {
    return <FleschFormulaLab metric={metric} />;
  }
  if (preset === 'ttr-length-bias') {
    return <TtrLengthBiasLab />;
  }
  if (preset === 'wps-outlier-splitter') {
    return <WpsOutlierLab metric={metric} />;
  }
  if (preset === 'honore-hapax-singularity') {
    return <HonoreSingularityLab metric={metric} />;
  }
  if (preset === 'dalechall-jargon-vs-flesch') {
    return <DaleChallFormulaLab metric={metric} />;
  }
  if (preset === 'kenlm-char-vs-token') {
    return <KenLmCrossEntropyLab metric={metric} />;
  }
  if (preset === 'sentence-dispersion-ddof') {
    return <SentenceDispersionLab metric={metric} />;
  }
  if (preset === 'gunning-fog-triple-duel') {
    return <GunningFogTripleLab metric={metric} />;
  }
  if (preset === 'sentence-threshold-cliff') {
    return <SentenceThresholdCliffLab metric={metric} />;
  }
  return <BrunetComparisonLab metric={metric} />;
}
