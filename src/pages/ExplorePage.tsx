import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronUp, Filter, Search, Sparkles } from 'lucide-react';
import {
  DEPENDENCY_LABEL,
  DIFFICULTY_LABEL,
  SCALE_DIRECTION_LABEL,
  VISUAL_FAMILY_META,
  catalog,
  getAxisById,
  getCategoryById,
} from '../content/catalog';
import { FormulaRenderer } from '../components/math/FormulaRenderer';
import { RichInline } from '../components/common/RichProse';
import { isLiveAnalyzableMetric, LIVE_METRIC_IDS } from '../engine/liveTextAnalyzer';

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<'mvp' | 'all14'>('mvp');
  const [query, setQuery] = useState('');
  const [axisFilter, setAxisFilter] = useState<string>(searchParams.get('axis') ?? 'all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [familyFilter, setFamilyFilter] = useState<string>('all');
  const [depFilter, setDepFilter] = useState<string>('all');
  const [onlyLiveText, setOnlyLiveText] = useState<boolean>(false);
  const [expandedCat, setExpandedCat] = useState<string | null>('indices-leiturabilidade');

  const filteredMetrics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.metrics.filter((m) => {
      if (axisFilter !== 'all' && m.audit.axisId !== axisFilter) return false;
      if (difficultyFilter !== 'all' && m.difficulty !== difficultyFilter) return false;
      if (familyFilter !== 'all' && m.visualization.primaryFamily !== familyFilter) return false;
      if (onlyLiveText && !isLiveAnalyzableMetric(m.id)) return false;
      if (
        depFilter !== 'all' &&
        !m.audit.nlpDependencies.includes(depFilter as (typeof m.audit.nlpDependencies)[number])
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        m.id,
        m.audit.officialSlug,
        m.audit.officialNamePt,
        m.audit.officialNameEn,
        m.intuition.oneLinerPt,
        ...m.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, axisFilter, difficultyFilter, familyFilter, depFilter, onlyLiveText]);

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.categories.filter((c) => {
      if (axisFilter !== 'all' && c.axisId !== axisFilter) return false;
      if (!q) return true;
      return (
        c.officialNamePt.toLowerCase().includes(q) ||
        c.officialNameEn.toLowerCase().includes(q) ||
        c.descriptionPt.toLowerCase().includes(q) ||
        c.upstreamSlugs.some(
          (u) => u.slug.toLowerCase().includes(q) || u.descriptionPt.toLowerCase().includes(q)
        )
      );
    });
  }, [query, axisFilter]);

  const handleAxisChange = (val: string) => {
    setAxisFilter(val);
    if (val === 'all') {
      searchParams.delete('axis');
    } else {
      searchParams.set('axis', val);
    }
    setSearchParams(searchParams, { replace: true });
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-rule pb-6">
        <h1 className="font-editorial text-3xl font-bold text-ink sm:text-4xl">
          Explorar Catálogo do NILC-Metrix
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          Filtre o núcleo aprofundado de {catalog.metrics.length} métricas interativas por eixo
          linguístico, nível conceitual, dependência de pipeline de PLN ou família visual — ou
          navegue o índice completo das 14 categorias e 200 métricas oficiais.
        </p>

        <div className="inline-flex rounded-xl border border-rule bg-paper-card p-1 text-sm">
          <button
            type="button"
            onClick={() => setTab('mvp')}
            className={`rounded-lg px-4 py-1.5 font-semibold transition-colors ${
              tab === 'mvp' ? 'bg-ink text-on-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Catálogo Interativo ({catalog.metrics.length} · 14/14 cat.)
          </button>
          <button
            type="button"
            onClick={() => setTab('all14')}
            className={`rounded-lg px-4 py-1.5 font-semibold transition-colors ${
              tab === 'all14'
                ? 'bg-ink text-on-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            14 Categorias Oficiais ({catalog.generatedFrom.totalDocumentedMetrics} métricas)
          </button>
        </div>
      </header>

      {/* Barra de busca e filtros multifacetados */}
      <section className="rounded-2xl border border-rule bg-paper-card p-4 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por slug (ex.: flesch, yngve, adj_arg_ovl), conceito ou armadilha..."
            className="w-full rounded-xl border border-rule-strong bg-paper py-2.5 pl-10 pr-4 text-sm text-ink focus:border-atlas-teal focus:bg-paper-card focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-ink-muted">
            Eixo Pedagógico
            <select
              value={axisFilter}
              onChange={(e) => handleAxisChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rule bg-paper px-2.5 py-2 text-xs text-ink"
            >
              <option value="all">Todos os 5 eixos</option>
              {catalog.axes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.namePt}
                </option>
              ))}
            </select>
          </label>

          {tab === 'mvp' && (
            <>
              <label className="text-xs font-medium text-ink-muted">
                Nível Conceitual
                <select
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-rule bg-paper px-2.5 py-2 text-xs text-ink"
                >
                  <option value="all">Todos os níveis</option>
                  {Object.entries(DIFFICULTY_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-ink-muted">
                Família Visual
                <select
                  value={familyFilter}
                  onChange={(e) => setFamilyFilter(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-rule bg-paper px-2.5 py-2 text-xs text-ink"
                >
                  <option value="all">Todas as 6 famílias</option>
                  {Object.entries(VISUAL_FAMILY_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.namePt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-ink-muted">
                Dependência de Pipeline PLN
                <select
                  value={depFilter}
                  onChange={(e) => setDepFilter(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-rule bg-paper px-2.5 py-2 text-xs text-ink"
                >
                  <option value="all">Qualquer dependência</option>
                  {Object.entries(DEPENDENCY_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>

        {tab === 'mvp' && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule-soft pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={onlyLiveText}
                onChange={(e) => setOnlyLiveText(e.target.checked)}
                className="h-4 w-4 accent-atlas-teal"
              />
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-atlas-teal" />
                Somente métricas com texto próprio ao vivo ({LIVE_METRIC_IDS.length})
              </span>
            </label>
            <Link
              to="/analisar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-atlas-teal hover:underline"
            >
              Abrir analisador unificado (13 métricas)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* ABA 1: Cards das 10 métricas MVP */}
      {tab === 'mvp' ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5" />
              Exibindo <strong>{filteredMetrics.length}</strong> de {catalog.metrics.length}{' '}
              métricas interativas
            </span>
            {(query ||
              axisFilter !== 'all' ||
              difficultyFilter !== 'all' ||
              familyFilter !== 'all' ||
              depFilter !== 'all' ||
              onlyLiveText) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  handleAxisChange('all');
                  setDifficultyFilter('all');
                  setFamilyFilter('all');
                  setDepFilter('all');
                  setOnlyLiveText(false);
                }}
                className="font-semibold text-atlas-teal hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredMetrics.map((m) => {
              const axis = getAxisById(m.audit.axisId);
              const cat = getCategoryById(m.audit.officialCategoryId);
              const scale = SCALE_DIRECTION_LABEL[m.scaleDirection];
              const fam = VISUAL_FAMILY_META[m.visualization.primaryFamily];

              return (
                <Link
                  key={m.id}
                  to={`/metrica/${m.id}`}
                  className="group rounded-2xl border border-rule bg-paper-card p-5 transition-all hover:border-ink hover:shadow-xs flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {axis && (
                          <span
                            style={{ backgroundColor: axis.badgeBg, color: axis.accentColor }}
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          >
                            {axis.shortNamePt}
                          </span>
                        )}
                        <span className="rounded-full bg-paper-muted px-2.5 py-0.5 text-[11px] font-medium text-ink-body">
                          {DIFFICULTY_LABEL[m.difficulty]}
                        </span>
                        {isLiveAnalyzableMetric(m.id) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/55 px-2 py-0.5 text-[10px] font-semibold text-teal-900 dark:text-teal-100">
                            <Sparkles className="h-2.5 w-2.5" />
                            Texto livre
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${scale.tone}`}
                      >
                        {scale.short}
                      </span>
                    </div>

                    <div>
                      <div className="font-code text-xs font-bold text-atlas-teal">
                        {m.audit.officialSlug}
                        {cat && (
                          <span className="ml-2 font-sans font-normal text-ink-muted">
                            · {cat.officialNamePt}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 font-editorial text-xl font-bold text-ink group-hover:text-atlas-teal">
                        {m.audit.officialNamePt}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        <RichInline text={m.intuition.oneLinerPt} />
                      </p>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-rule-soft bg-paper px-3 py-2 text-xs">
                      <FormulaRenderer latex={m.formalDefinition.latexFormula} />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-paper-muted pt-3 text-xs">
                    <span className="text-ink-muted">
                      Lab: <strong className="text-ink">{fam.namePt}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-atlas-teal">
                      Estudar métrica
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : (
        /* ABA 2: As 14 categorias oficiais completas (200 métricas) */
        <section className="space-y-3">
          {filteredCategories.map((cat) => {
            const axis = getAxisById(cat.axisId);
            const isOpen = expandedCat === cat.id;
            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-rule bg-paper-card overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedCat(isOpen ? null : cat.id)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-paper"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-code text-xs font-bold text-ink-muted">
                        #{String(cat.order).padStart(2, '0')}
                      </span>
                      <h2 className="font-editorial text-lg font-bold text-ink">
                        {cat.officialNamePt}
                      </h2>
                      <span className="text-xs text-ink-muted">({cat.officialNameEn})</span>
                      {axis && (
                        <span
                          style={{ backgroundColor: axis.badgeBg, color: axis.accentColor }}
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        >
                          {axis.shortNamePt}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">{cat.descriptionPt}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <div className="font-code text-sm font-bold text-ink">
                        {cat.officialMetricCount}
                      </div>
                      <div className="text-[10px] text-atlas-teal font-medium">
                        {cat.publishedMetricIds.length} publicada(s)
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 text-ink-muted" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-ink-muted" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-rule-soft bg-paper p-4">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {cat.upstreamSlugs.map((item) =>
                        item.published ? (
                          <Link
                            key={item.slug}
                            to={`/metrica/${item.slug}`}
                            className="flex items-start justify-between gap-2 rounded-xl border border-atlas-teal bg-paper-card p-3 hover:shadow-xs"
                          >
                            <div>
                              <div className="font-code text-xs font-bold text-atlas-teal">
                                {item.slug}
                              </div>
                              <div className="mt-0.5 text-xs text-ink-body">
                                {item.descriptionPt}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-teal-soft px-2 py-0.5 text-[10px] font-bold text-atlas-teal">
                              Interativo
                            </span>
                          </Link>
                        ) : (
                          <div
                            key={item.slug}
                            className="flex items-start justify-between gap-2 rounded-xl border border-rule bg-paper-card/70 p-3"
                          >
                            <div>
                              <div className="font-code text-xs font-semibold text-ink">
                                {item.slug}
                              </div>
                              <div className="mt-0.5 text-xs text-ink-muted">
                                {item.descriptionPt}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-paper-muted px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                              Fase 4
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
