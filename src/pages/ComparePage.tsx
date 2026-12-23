import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  DEPENDENCY_LABEL,
  SCALE_DIRECTION_LABEL,
  VISUAL_FAMILY_META,
  catalog,
  getCategoryById,
  getMetricById,
} from '../content/catalog';
import { FormulaRenderer } from '../components/math/FormulaRenderer';
import { formatPtNumber } from '../engine/formatters';

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const idA = searchParams.get('a') ?? 'ttr';
  const idB = searchParams.get('b') ?? 'brunet';

  const metricA = getMetricById(idA) ?? catalog.metrics[0];
  const metricB = getMetricById(idB) ?? catalog.metrics[1];

  const updateParam = (key: 'a' | 'b', value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  // Calcula correlação de Pearson nos 12 golden snapshots reais do NILC-Metrix
  const goldenPairs = useMemo(() => {
    return catalog.goldenSnapshots
      .map((snap) => ({
        snap,
        valA: snap.metrics[metricA.id],
        valB: snap.metrics[metricB.id],
      }))
      .filter((item) => typeof item.valA === 'number' && typeof item.valB === 'number');
  }, [metricA.id, metricB.id]);

  const pearsonR = useMemo(() => {
    const n = goldenPairs.length;
    if (n < 3) return null;
    const meanA = goldenPairs.reduce((s, p) => s + p.valA, 0) / n;
    const meanB = goldenPairs.reduce((s, p) => s + p.valB, 0) / n;
    let num = 0;
    let denA = 0;
    let denB = 0;
    for (const p of goldenPairs) {
      const da = p.valA - meanA;
      const db = p.valB - meanB;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
    const denom = Math.sqrt(denA * denB);
    return denom ? num / denom : 0;
  }, [goldenPairs]);

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-rule pb-6">
        <h1 className="font-editorial text-3xl font-bold text-ink sm:text-4xl">
          Comparador Lado a Lado
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          Confronte duas métricas quanto à formulação matemática, orientação da escala,
          dependências de PLN, armadilhas e comportamento empírico nos{' '}
          <strong>{catalog.goldenSnapshots.length} golden snapshots oficiais</strong> do
          NILC-Metrix.
        </p>

        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-atlas-teal">
            Métrica A
            <select
              value={metricA.id}
              onChange={(e) => updateParam('a', e.target.value)}
              className="mt-1 w-full rounded-xl border border-atlas-teal/40 bg-paper-card px-3 py-2.5 text-sm font-medium text-ink"
            >
              {catalog.metrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.audit.officialSlug} — {m.audit.officialNamePt}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold uppercase tracking-wide text-atlas-blue">
            Métrica B
            <select
              value={metricB.id}
              onChange={(e) => updateParam('b', e.target.value)}
              className="mt-1 w-full rounded-xl border border-atlas-blue/40 bg-paper-card px-3 py-2.5 text-sm font-medium text-ink"
            >
              {catalog.metrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.audit.officialSlug} — {m.audit.officialNamePt}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {/* Comparação estrutural */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[
          { metric: metricA, accent: 'border-teal-300 dark:border-teal-700', badge: 'text-atlas-teal' },
          { metric: metricB, accent: 'border-blue-300 dark:border-blue-700', badge: 'text-atlas-blue' },
        ].map(({ metric, accent, badge }) => {
          const cat = getCategoryById(metric.audit.officialCategoryId);
          const scale = SCALE_DIRECTION_LABEL[metric.scaleDirection];
          const fam = VISUAL_FAMILY_META[metric.visualization.primaryFamily];
          return (
            <div
              key={metric.id}
              className={`rounded-2xl border bg-paper-card p-5 space-y-4 ${accent}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className={`font-code text-xs font-bold ${badge}`}>
                    {metric.audit.officialSlug}
                  </div>
                  <h2 className="font-editorial text-xl font-bold text-ink">
                    {metric.audit.officialNamePt}
                  </h2>
                  {cat && (
                    <div className="text-xs text-ink-muted">
                      Cat. Oficial: {cat.officialNamePt}
                    </div>
                  )}
                </div>
                <Link
                  to={`/metrica/${metric.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-atlas-teal"
                >
                  Abrir <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="rounded-xl border border-rule-soft bg-paper p-3">
                <FormulaRenderer
                  latex={metric.formalDefinition.latexFormula}
                  displayMode
                  className="text-sm"
                />
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-semibold text-ink">Direção da escala: </span>
                  <span className={`inline-block rounded px-2 py-0.5 font-semibold ${scale.tone}`}>
                    {scale.label}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-ink">Família visual: </span>
                  <span className="text-ink-muted">{fam.namePt}</span>
                </div>
                <div>
                  <span className="font-semibold text-ink">Dependências PLN: </span>
                  <span className="text-ink-muted">
                    {metric.audit.nlpDependencies.map((d) => DEPENDENCY_LABEL[d] ?? d).join(', ')}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-ink">Principal armadilha: </span>
                  <span className="text-ink-muted">
                    {metric.practicalImplications.pitfalls[0]?.titlePt}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabela empírica nos 12 golden snapshots oficiais */}
      <section className="rounded-2xl border border-rule bg-paper-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl font-bold text-ink">
              Comportamento empírico nos 12 Golden Snapshots oficiais do NILC-Metrix
            </h2>
            <p className="text-xs text-ink-muted">
              Valores idênticos aos gerados pela suíte de regressão de{' '}
              <code className="font-code">nilc-nlp/nilcmetrix/tests/goldens/</code>.
            </p>
          </div>
          {pearsonR !== null && (
            <div className="rounded-xl border border-rule bg-paper px-3.5 py-2 text-right">
              <div className="text-[10px] font-semibold uppercase text-ink-muted">
                Correlação (Pearson r, n={goldenPairs.length})
              </div>
              <div className="font-code text-lg font-bold text-ink">
                r = {formatPtNumber(pearsonR, 3)}
              </div>
            </div>
          )}
        </div>

        {goldenPairs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-rule text-ink-muted">
                  <th className="py-2 pr-4 font-semibold">Texto oficial</th>
                  <th className="py-2 pr-4 font-semibold">Gênero</th>
                  <th className="py-2 pr-4 font-semibold text-right">Palavras</th>
                  <th className="py-2 pr-4 font-semibold text-right text-atlas-teal">
                    {metricA.audit.officialSlug}
                  </th>
                  <th className="py-2 font-semibold text-right text-atlas-blue">
                    {metricB.audit.officialSlug}
                  </th>
                </tr>
              </thead>
              <tbody>
                {goldenPairs.map(({ snap, valA, valB }) => (
                  <tr key={snap.id} className="border-b border-paper-muted last:border-0">
                    <td className="py-2.5 pr-4 font-medium text-ink">
                      {snap.titlePt}{' '}
                      <span className="font-code text-[10px] text-ink-muted">({snap.id})</span>
                    </td>
                    <td className="py-2.5 pr-4 text-ink-muted">{snap.genrePt}</td>
                    <td className="py-2.5 pr-4 text-right font-code">{snap.wordCount}</td>
                    <td className="py-2.5 pr-4 text-right font-code font-bold text-atlas-teal">
                      {formatPtNumber(valA, 3)}
                    </td>
                    <td className="py-2.5 text-right font-code font-bold text-atlas-blue">
                      {formatPtNumber(valB, 3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/55 p-4 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
            <strong>Comparação empírica indisponível nos 12 goldens open-source:</strong> uma das
            métricas selecionadas (<code className="font-code">verbal_time_moods_diversity</code>)
            depende do parser proprietário PALAVRAS e não integra a suíte aberta de 152 métricas.
            A comparação conceitual e de fórmulas acima permanece completa; escolha duas métricas
            open-source para visualizar a correlação de Pearson nos 12 textos oficiais.
          </div>
        )}
      </section>
    </div>
  );
}
