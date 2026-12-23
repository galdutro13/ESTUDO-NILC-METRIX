import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Code2,
  FlaskConical,
  GitCompare,
  Lightbulb,
  Scale,
  Sigma,
} from 'lucide-react';
import type { MetricRecord } from '../../schema/metric.schema';
import {
  DEPENDENCY_LABEL,
  DIFFICULTY_LABEL,
  PITFALL_KIND_LABEL,
  RELATION_LABEL,
  SCALE_DIRECTION_LABEL,
  VISUAL_FAMILY_META,
  getAxisById,
  getCategoryById,
  getMetricById,
} from '../../content/catalog';
import { FormulaRenderer } from '../math/FormulaRenderer';
import { RichInline, RichProse } from '../common/RichProse';
import { VisualizerRegistry } from '../../visualizers/VisualizerRegistry';
import { formatPtNumber } from '../../engine/formatters';

interface MetricPedagogicalViewProps {
  metric: MetricRecord;
}

export function MetricPedagogicalView({ metric }: MetricPedagogicalViewProps) {
  const axis = getAxisById(metric.audit.axisId);
  const category = getCategoryById(metric.audit.officialCategoryId);
  const scaleMeta = SCALE_DIRECTION_LABEL[metric.scaleDirection];
  const familyMeta = VISUAL_FAMILY_META[metric.visualization.primaryFamily];

  return (
    <article className="space-y-10">
      {/* Cabeçalho editorial + Metadados auditados */}
      <header className="space-y-5 border-b border-[#E4DEC9] pb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to="/explorar"
            className="text-[#4E5460] hover:text-[#181A1F] underline underline-offset-2"
          >
            Catálogo
          </Link>
          <span className="text-[#B5AD99]">/</span>
          {axis && (
            <span
              style={{ backgroundColor: axis.badgeBg, color: axis.accentColor }}
              className="rounded-full px-2.5 py-0.5 font-semibold"
            >
              {axis.namePt}
            </span>
          )}
          {category && (
            <span className="rounded-full border border-[#E4DEC9] bg-white px-2.5 py-0.5 font-medium text-[#343944]">
              Cat. Oficial #{category.order}: {category.officialNamePt}
            </span>
          )}
          <span className="rounded-full border border-[#E4DEC9] bg-[#F3EFE7] px-2.5 py-0.5 font-medium text-[#343944]">
            {DIFFICULTY_LABEL[metric.difficulty]}
          </span>
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-code text-sm font-semibold text-[#0F766E]">
              <span className="rounded bg-[#0F766E]/10 px-2 py-0.5">
                {metric.audit.officialSlug}
              </span>
              <span className="text-xs font-normal text-[#4E5460]">
                {metric.audit.officialNameEn}
              </span>
            </div>
            <h1 className="font-editorial text-3xl font-bold text-[#181A1F] sm:text-4xl">
              {metric.audit.officialNamePt}
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-[#343944] sm:text-lg">
              <RichInline text={metric.intuition.oneLinerPt} />
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${scaleMeta.tone}`}
            >
              <Scale className="h-3.5 w-3.5" />
              {scaleMeta.label}
            </span>
            <Link
              to={`/comparar?a=${metric.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#181A1F] bg-white px-3 py-1.5 text-xs font-semibold text-[#181A1F] hover:bg-[#F3EFE7]"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Comparar
            </Link>
          </div>
        </div>

        {/* Barra de auditoria do código-fonte */}
        <div className="rounded-xl border border-[#E4DEC9] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 font-code text-[#181A1F]">
              <Code2 className="h-4 w-4 text-[#0F766E]" />
              <span className="font-semibold">{metric.audit.repoRef.repository}</span>
              <span className="text-[#4E5460]">@{metric.audit.repoRef.commitSha.slice(0, 7)}</span>
              <span className="rounded bg-[#F3EFE7] px-1.5 py-0.5">
                {metric.audit.repoRef.filePath}
                {metric.audit.repoRef.lineRange
                  ? `:L${metric.audit.repoRef.lineRange[0]}–${metric.audit.repoRef.lineRange[1]}`
                  : ''}
              </span>
              <span className="rounded bg-[#F3EFE7] px-1.5 py-0.5 text-[#1D4ED8]">
                class {metric.audit.repoRef.symbolName}
              </span>
            </div>
            <span className="text-[#4E5460]">{metric.audit.paperCitation}</span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#343944]">
            <strong className="text-[#181A1F]">Auditoria de implementação:</strong>{' '}
            <RichInline text={metric.audit.codeHighlightPt} />
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#4E5460]">Dependências PLN:</span>
            {metric.audit.nlpDependencies.map((dep) => (
              <span
                key={dep}
                className="rounded-md bg-[#FAF8F4] border border-[#E4DEC9] px-2 py-0.5 text-[11px] text-[#343944]"
              >
                {DEPENDENCY_LABEL[dep] ?? dep}
              </span>
            ))}
          </div>
        </div>

        {/* Índice rápido dos 5 blocos do contrato pedagógico */}
        <nav
          aria-label="Blocos do contrato pedagógico"
          className="flex flex-wrap gap-2 text-xs font-medium"
        >
          {[
            ['#bloco-1', '01 · Intuição'],
            ['#bloco-2', '02 · Fórmula & Passos'],
            ['#bloco-3', '03 · Textos Contrastantes'],
            ['#bloco-4', '04 · Laboratório Interativo'],
            ['#bloco-5', '05 · Armadilhas & Uso'],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="rounded-full border border-[#E4DEC9] bg-[#FAF8F4] px-3 py-1 text-[#343944] hover:border-[#181A1F] hover:text-[#181A1F]"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* BLOCO 1 — INTUIÇÃO CONCEITUAL */}
      <section id="bloco-1" className="scroll-mt-24 space-y-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E]/10 font-code text-xs font-bold text-[#0F766E]">
            01
          </span>
          <h2 className="font-editorial text-2xl font-bold text-[#181A1F] flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-[#0F766E]" />
            Intuição Conceitual
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <RichProse text={metric.intuition.bodyMarkdownPt} className="text-[15px]" />

            <div className="mt-5 rounded-xl border border-[#E4DEC9] bg-[#F3EFE7]/70 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
                Mecanismo Cognitivo / Linguístico
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#181A1F]">
                <RichInline text={metric.intuition.cognitiveMechanismPt} />
              </p>
            </div>
          </div>

          <aside className="rounded-xl border border-[#E4DEC9] bg-white p-4 lg:col-span-4 space-y-3 h-fit">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
              Faixas típicas de leitura
            </div>
            <div className="space-y-2.5">
              {metric.intuition.interpretationBands.map((band) => (
                <div
                  key={band.rangeLabel}
                  className="rounded-lg border border-[#E4DEC9] bg-[#FAF8F4] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-code text-xs font-bold text-[#181A1F]">
                      {band.rangeLabel}
                    </span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        band.tone === 'low'
                          ? 'bg-teal-600'
                          : band.tone === 'mid'
                            ? 'bg-amber-500'
                            : 'bg-rose-600'
                      }`}
                    />
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#4E5460]">
                    <RichInline text={band.meaningPt} />
                  </p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </section>

      {/* BLOCO 2 — DEFINIÇÃO FORMAL E PASSO A PASSO */}
      <section id="bloco-2" className="scroll-mt-24 space-y-5 border-t border-[#E4DEC9] pt-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8]/10 font-code text-xs font-bold text-[#1D4ED8]">
            02
          </span>
          <h2 className="font-editorial text-2xl font-bold text-[#181A1F] flex items-center gap-2">
            <Sigma className="h-5 w-5 text-[#1D4ED8]" />
            Definição Formal e Algoritmo Passo a Passo
          </h2>
        </div>

        <div className="rounded-2xl border border-[#E4DEC9] bg-white p-5 sm:p-6">
          <FormulaRenderer
            latex={metric.formalDefinition.latexFormula}
            displayMode
            className="text-center text-lg sm:text-xl text-[#181A1F]"
          />

          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E4DEC9] pt-5 md:grid-cols-2">
            {metric.formalDefinition.variables.map((v) => (
              <div
                key={v.symbolLatex}
                className="flex items-start gap-3 rounded-xl bg-[#FAF8F4] p-3 border border-[#EFEAE0]"
              >
                <div className="min-w-[3.2rem] rounded-lg bg-white border border-[#E4DEC9] px-2 py-1.5 text-center text-sm">
                  <FormulaRenderer latex={v.symbolLatex} />
                </div>
                <div className="text-xs leading-relaxed">
                  <div className="font-semibold text-[#181A1F]">{v.namePt}</div>
                  <RichProse text={v.descriptionPt} className="mt-0.5 text-xs text-[#4E5460]" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {metric.formalDefinition.algorithmSteps.map((step) => (
            <li
              key={step.stepNumber}
              className="rounded-xl border border-[#E4DEC9] bg-white p-4 flex gap-3"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#181A1F] font-code text-xs font-bold text-white">
                {step.stepNumber}
              </span>
              <div>
                <div className="text-sm font-semibold text-[#181A1F]">{step.titlePt}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5460]">
                  <RichInline text={step.detailPt} />
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* BLOCO 3 — EXEMPLO CONCRETO CONTRASTANTE + BENCHMARKS REAIS */}
      <section id="bloco-3" className="scroll-mt-24 space-y-5 border-t border-[#E4DEC9] pt-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#B45309]/10 font-code text-xs font-bold text-[#B45309]">
            03
          </span>
          <h2 className="font-editorial text-2xl font-bold text-[#181A1F] flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-[#B45309]" />
            Contraste Empírico em Português Brasileiro
          </h2>
        </div>

        <div className="rounded-xl border border-[#E4DEC9] bg-[#F3EFE7]/70 p-4 text-sm text-[#343944]">
          <strong className="text-[#181A1F]">
            Tema controlado: {metric.contrastingExamples.themePt}.
          </strong>{' '}
          <RichInline text={metric.contrastingExamples.controlNotePt} />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {metric.contrastingExamples.samples.map((sample, idx) => (
            <div
              key={sample.id}
              className={`rounded-2xl border bg-white p-5 flex flex-col justify-between ${
                idx === 0 ? 'border-teal-300' : 'border-rose-300'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div
                      className={`text-xs font-bold uppercase tracking-wide ${
                        idx === 0 ? 'text-teal-800' : 'text-rose-800'
                      }`}
                    >
                      {sample.labelPt}
                    </div>
                    <div className="text-xs text-[#4E5460]">{sample.domainPt}</div>
                  </div>
                  <div
                    className={`rounded-xl px-3 py-1.5 text-right ${
                      idx === 0 ? 'bg-teal-50 text-teal-950' : 'bg-rose-50 text-rose-950'
                    }`}
                  >
                    <div className="text-[10px] font-medium uppercase">
                      {metric.audit.officialSlug}
                    </div>
                    <div className="font-code text-xl font-bold">
                      {formatPtNumber(sample.oracleScore, 3)}
                    </div>
                  </div>
                </div>

                <blockquote className="rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-4 font-editorial text-[16px] leading-relaxed text-[#181A1F]">
                  “{sample.rawText}”
                </blockquote>

                <p className="text-xs leading-relaxed text-[#4E5460]">
                  <RichInline text={sample.deltaNotePt} />
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#EFEAE0] pt-3">
                {Object.entries(sample.computedMetrics).map(([k, val]) => (
                  <span
                    key={k}
                    className="rounded-md bg-[#FAF8F4] border border-[#E4DEC9] px-2 py-0.5 font-code text-[11px] text-[#343944]"
                  >
                    {k}: <strong>{formatPtNumber(val, Number.isInteger(val) ? 0 : 2)}</strong>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Benchmarks oficiais nos Golden Snapshots reais do NILC-Metrix */}
        {metric.officialBenchmarks.length > 0 ? (
          <div className="rounded-2xl border border-[#E4DEC9] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-lg font-bold text-[#181A1F]">
                Valores reais nos Golden Snapshots oficiais do NILC-Metrix
              </h3>
              <span className="font-code text-xs text-[#4E5460]">
                tests/goldens/*.json · commit {metric.audit.repoRef.commitSha.slice(0, 7)}
              </span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4DEC9] text-[#4E5460]">
                    <th className="py-2 pr-4 font-semibold">Texto de referência</th>
                    <th className="py-2 pr-4 font-semibold">Gênero</th>
                    <th className="py-2 pr-4 font-semibold text-right">Palavras</th>
                    <th className="py-2 pr-4 font-semibold text-right">Sentenças</th>
                    <th className="py-2 font-semibold text-right">
                      Valor oficial ({metric.audit.officialSlug})
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {metric.officialBenchmarks.map((bm) => (
                    <tr key={bm.id} className="border-b border-[#F3EFE7] last:border-0">
                      <td className="py-2.5 pr-4 font-medium text-[#181A1F]">
                        {bm.titlePt}{' '}
                        <span className="font-code text-[10px] text-[#4E5460]">({bm.id})</span>
                      </td>
                      <td className="py-2.5 pr-4 text-[#4E5460]">{bm.genrePt}</td>
                      <td className="py-2.5 pr-4 text-right font-code">{bm.wordCount}</td>
                      <td className="py-2.5 pr-4 text-right font-code">{bm.sentenceCount}</td>
                      <td className="py-2.5 text-right font-code font-bold text-[#0F766E]">
                        {formatPtNumber(bm.officialValue, 3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-lg font-bold text-amber-950">
                Métrica dependente do parser proprietário PALAVRAS (fora dos 12 goldens open-source)
              </h3>
              <span className="font-code text-xs text-amber-900">
                {metric.audit.repoRef.filePath}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-amber-950">
              Das 200 métricas do NILC-Metrix, 46 exigem o parser proprietário{' '}
              <strong>PALAVRAS</strong> e por isso não constam nos arquivos{' '}
              <code className="font-code">tests/goldens/*.json</code> da suíte open-source (154
              métricas). A validação desta ficha utiliza diretamente a especificação algorítmica e
              o teste oficial auditado na docstring de{' '}
              <code className="font-code">
                {metric.audit.repoRef.filePath}:L{metric.audit.repoRef.lineRange?.[0]}–
                {metric.audit.repoRef.lineRange?.[1]}
              </code>
              .
            </p>
          </div>
        )}
      </section>

      {/* BLOCO 4 — LABORATÓRIO INTERATIVO / ANIMAÇÃO FUNCIONAL */}
      <section id="bloco-4" className="scroll-mt-24 space-y-5 border-t border-[#E4DEC9] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7E22CE]/10 font-code text-xs font-bold text-[#7E22CE]">
              04
            </span>
            <div>
              <h2 className="font-editorial text-2xl font-bold text-[#181A1F] flex items-center gap-2">
                <FlaskConical className="h-5 w-5 text-[#7E22CE]" />
                Laboratório Interativo
              </h2>
            </div>
          </div>
          <span className="rounded-full border border-[#E4DEC9] bg-white px-3 py-1 text-xs font-medium text-[#343944]">
            Família Visual: <strong>{familyMeta.namePt}</strong>
          </span>
        </div>

        <div className="rounded-xl border border-[#7E22CE]/25 bg-[#F3E8FF]/50 p-4 text-sm text-[#3B0764]">
          <strong>Experimento guiado:</strong>{' '}
          <RichProse
            text={metric.visualization.guidedExperimentPt}
            className="inline text-sm text-[#3B0764]"
          />
        </div>

        <div className="rounded-2xl border border-[#E4DEC9] bg-white p-5 sm:p-6 shadow-xs">
          <VisualizerRegistry metric={metric} />
        </div>
      </section>

      {/* BLOCO 5 — IMPLICAÇÕES PRÁTICAS, VIESES E LIMITAÇÕES */}
      <section id="bloco-5" className="scroll-mt-24 space-y-6 border-t border-[#E4DEC9] pt-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#BE123C]/10 font-code text-xs font-bold text-[#BE123C]">
            05
          </span>
          <h2 className="font-editorial text-2xl font-bold text-[#181A1F] flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#BE123C]" />
            Implicações Práticas, Casos de Uso e Armadilhas
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[#E4DEC9] bg-white p-5">
              <h3 className="font-editorial text-lg font-bold text-[#181A1F]">
                Quando esta métrica brilha
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#343944]">
                {metric.practicalImplications.useCasesPt.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                    <RichInline text={item} />
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5">
              <h3 className="font-editorial text-lg font-bold text-rose-950">
                Quando NÃO usar isoladamente
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-rose-950">
                <RichInline text={metric.practicalImplications.whenNotToUsePt} />
              </p>
            </div>

            {metric.audit.oracleValidation.discrepancyNotePt && (
              <div className="rounded-2xl border border-[#E4DEC9] bg-[#F3EFE7] p-4 text-xs leading-relaxed text-[#343944]">
                <strong className="text-[#181A1F]">Nota de Reprodutibilidade &amp; Parser:</strong>{' '}
                <RichInline text={metric.audit.oracleValidation.discrepancyNotePt} />
              </div>
            )}
          </div>

          <div className="space-y-3 lg:col-span-7">
            <h3 className="font-editorial text-lg font-bold text-[#181A1F]">
              Armadilhas estatísticas e limites dos analisadores
            </h3>
            {metric.practicalImplications.pitfalls.map((pitfall, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[#E4DEC9] bg-white p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-semibold text-[#181A1F]">
                    <RichInline text={pitfall.titlePt} />
                  </h4>
                  <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-semibold text-rose-900">
                    {PITFALL_KIND_LABEL[pitfall.kind] ?? pitfall.kind}
                  </span>
                </div>
                <RichProse text={pitfall.explanationMarkdownPt} className="text-sm" />
              </div>
            ))}
          </div>
        </div>

        {/* Relações semânticas no grafo de estudo */}
        {metric.relations.length > 0 && (
          <div className="rounded-2xl border border-[#E4DEC9] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-bold text-[#181A1F]">
                Conexões com outras métricas do NILC-Metrix
              </h3>
              <Link
                to="/mapa"
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                Ver mapa completo →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {metric.relations.map((rel) => {
                const target = getMetricById(rel.targetMetricId);
                if (!target) return null;
                return (
                  <Link
                    key={`${rel.targetMetricId}-${rel.type}`}
                    to={`/metrica/${target.id}`}
                    className="group rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] p-4 transition-all hover:border-[#181A1F] hover:bg-white"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#0F766E]">
                      <span>{RELATION_LABEL[rel.type] ?? rel.type}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                    <div className="mt-1 font-code text-sm font-bold text-[#181A1F]">
                      {target.audit.officialSlug}
                    </div>
                    <div className="text-xs font-medium text-[#343944]">
                      {target.audit.officialNamePt}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#4E5460]">
                      <RichInline text={rel.rationalePt} />
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </article>
  );
}
