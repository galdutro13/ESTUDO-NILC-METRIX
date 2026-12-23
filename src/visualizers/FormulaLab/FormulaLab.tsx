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
  tokenizePortugueseWords,
} from '../../engine/readability';
import {
  buildHonoreSingularitySeries,
  buildLengthBiasSeries,
  computeHonoreParametric,
  simulateHeapsPoint,
} from '../../engine/lexicalDiversity';
import {
  computeSentenceLengthStats,
  simulateAbbreviationSplit,
} from '../../engine/descriptiveMetrics';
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
  return <BrunetComparisonLab metric={metric} />;
}
