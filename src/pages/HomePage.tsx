import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  GitCompare,
  Layers,
  Route as RouteIcon,
  ShieldCheck,
} from 'lucide-react';
import {
  VISUAL_FAMILY_META,
  catalog,
  getCategoryById,
} from '../content/catalog';

const DIALECTIC_PAIRS = [
  {
    a: 'flesch',
    b: 'dalechall_adapted',
    title: 'Sílabas vs. Familiaridade lexical',
    summary:
      'No exemplo jurídico, Flesch indica leitura muito fácil (125,09) e Dale-Chall, dificuldade intermediária (7,563). Veja como o limite de 5% afeta o cálculo de Dale-Chall.',
  },
  {
    a: 'brunet',
    b: 'honore',
    title: 'Riqueza lexical & Hapax V₁',
    summary:
      'Confronte a estabilidade invertida de Brunet com a assíntota de Honoré e o salto não-monotônico da guarda divisor=0,1 em V₁=V.',
  },
  {
    a: 'cw_freq_brwac',
    b: 'min_cw_freq_brwac',
    title: 'Média vs. Gargalo lexical (OOV=0)',
    summary:
      'Veja como uma única palavra rara ou OOV por frase derruba min_cw_freq_brwac enquanto a média cw_freq_brwac mal acusa o bloqueio.',
  },
  {
    a: 'yngve',
    b: 'frazier',
    title: 'Top-down vs. Bottom-up na mesma árvore',
    summary:
      'O duelo clássico da sintaxe de constituintes: pilha média de memória (Yngve) contra abertura local no maior trigrama (Frazier).',
  },
  {
    a: 'conn_ratio',
    b: 'logic_operators',
    title: 'ignore_pos=True vs. ignore_pos=False',
    summary:
      'Trade-off real de engenharia PLN: falsos positivos em conn_ratio contra precisão POS e bugs reais de macmorpho.py em logic_operators.',
  },
  {
    a: 'adj_arg_ovl',
    b: 'adj_stem_ovl',
    title: 'Forma exata vs. Lemas DELAF',
    summary:
      'Veja adj_stem_ovl recuperar flexões do português invisíveis a adj_arg_ovl — e ainda zerar diante de sinônimos.',
  },
  {
    a: 'lsa_adj_mean',
    b: 'lsa_givenness_mean',
    title: 'Vizinhança vs. Histórico cumulativo',
    summary:
      'Compare transições estritamente adjacentes com o givenness acumulado (S₁…Sᵢ₋₁) no espaço vetorial LSA.',
  },
  {
    a: 'concretude_mean',
    b: 'idade_aquisicao_mean',
    title: 'Dupla dissociação psicolinguística',
    summary:
      'Separe conceitos abstratos infantis (fada, amor, medo) de objetos concretos de aquisição tardia (bisturi, pipeta, válvula).',
  },
  {
    a: 'lsa_adj_mean',
    b: 'cross_entropy',
    title: 'Bag-of-words vs. Ordem sequencial KenLM',
    summary:
      'Enquanto o LSA é cego à ordem das palavras, cross_entropy (KenLM 3-gram) detecta embaralhamentos — mas normalizando por caracteres!',
  },
  {
    a: 'words_per_sentence',
    b: 'sentence_length_standard_deviation',
    title: 'Média vs. Dispersão sentencial (ddof=0)',
    summary:
      'Mesma média 15,0 em ritmos opostos ([14,15,16,15] vs. [4,5,6,45]), revelando a diferença entre np.std (ddof=0) e amostral (ddof=1).',
  },
  {
    a: 'content_words_ambiguity',
    b: 'hypernyms_verbs',
    title: 'Polissemia TeP 2.0 vs. Ontologia WordNet.Br',
    summary:
      'Confronte amplitude de sentidos no TeP 2.0 com profundidade taxonômica de hiperônimos verbais na WordNet.Br e veja como os auxiliares etiquetados como V afetam a média.',
  },
  {
    a: 'flesch',
    b: 'gunning_fox',
    title: 'Recalibração PT-BR vs. Corte ≥ 3 sílabas',
    summary:
      'Fecha 5/5 (100%) de Índices de Leiturabilidade: veja por que gunning_fox sem adaptação atribui 18,13 pontos à frase de menino_colou.',
  },
];

export function HomePage() {
  return (
    <div className="space-y-14">
      {/* Hero editorial */}
      <section className="rounded-3xl border border-rule bg-paper-card p-7 sm:p-11 shadow-xs">
        <div className="inline-flex items-center gap-2 rounded-full border border-atlas-teal/25 bg-teal-soft/50 px-3 py-1 text-xs font-semibold text-atlas-teal">
          <ShieldCheck className="h-3.5 w-3.5" />
          Auditado contra nilc-nlp/nilcmetrix @{catalog.generatedFrom.commitSha.slice(0, 7)}
        </div>

        <h1 className="mt-4 max-w-4xl font-editorial text-4xl font-bold leading-tight text-ink sm:text-5xl">
          Como funcionam as métricas do <span className="text-atlas-teal">NILC-Metrix</span>?
        </h1>

        <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-body sm:text-lg">
          Um atlas interativo para estudo e entendimento das métricas de complexidade textual,
          coesão e leiturabilidade em português brasileiro. Cada métrica conecta explicação conceitual,
          fórmula auditada no código-fonte oficial, textos contrastantes anotados, laboratório
          visual e análise crítica de vieses estatísticos.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            to="/explorar"
            className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-on-ink transition-colors hover:bg-ink-body"
          >
            <Compass className="h-4 w-4" />
            Explorar métricas e 14 categorias
          </Link>
          <Link
            to="/trilhas"
            className="inline-flex items-center gap-2 rounded-xl border border-ink bg-paper-card px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-paper-muted"
          >
            <RouteIcon className="h-4 w-4" />
            Seguir trilhas guiadas
          </Link>
          <Link
            to="/metrica/flesch"
            className="inline-flex items-center gap-2 rounded-xl border border-rule bg-paper px-5 py-3 text-sm font-semibold text-atlas-teal transition-colors hover:border-atlas-teal"
          >
            Começar por Flesch PT-BR
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Métricas do projeto */}
        <div className="mt-8 grid grid-cols-2 gap-3 border-t border-rule-soft pt-6 sm:grid-cols-5">
          {[
            [String(catalog.generatedFrom.totalDocumentedMetrics), 'Métricas oficiais mapeadas'],
            ['14 / 14', 'Categorias oficiais cobertas'],
            [String(catalog.metrics.length), 'Estudos interativos publicados'],
            ['6', 'Famílias visuais reutilizáveis'],
            [String(catalog.goldenSnapshots.length), 'Golden snapshots reais'],
          ].map(([value, label]) => (
            <div key={label} className="rounded-xl bg-paper p-3 border border-rule-soft">
              <div className="whitespace-nowrap font-code text-2xl font-bold text-ink">{value}</div>
              <div className="mt-0.5 text-xs text-ink-muted">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Os 5 Eixos Pedagógicos mapeando as 14 Categorias */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl font-bold text-ink sm:text-3xl">
              Cinco eixos para navegar as 14 categorias oficiais
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Organização didática fiel à taxonomia de Leal et al. (2023) e{' '}
              <code className="font-code">templates/metrixdoc.html</code>.
            </p>
          </div>
          <Link
            to="/explorar"
            className="text-sm font-semibold text-atlas-teal hover:underline"
          >
            Ver todas as 200 métricas →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {catalog.axes.map((axis) => {
            const axisMetrics = catalog.metrics.filter((m) => m.audit.axisId === axis.id);
            const axisCategories = axis.officialCategoryIds
              .map((cid) => getCategoryById(cid))
              .filter(Boolean);
            const totalOfficial = axisCategories.reduce(
              (acc, c) => acc + (c?.officialMetricCount ?? 0),
              0
            );

            return (
              <Link
                key={axis.id}
                to={`/explorar?axis=${axis.id}`}
                className="group rounded-2xl border border-rule bg-paper-card p-5 transition-all hover:border-ink hover:shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{ backgroundColor: axis.badgeBg, color: axis.accentColor }}
                      className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                    >
                      Eixo 0{axis.order}
                    </span>
                    <span className="font-code text-xs text-ink-muted">
                      {axisMetrics.length} publicadas · {totalOfficial} oficiais
                    </span>
                  </div>
                  <h3 className="mt-3 font-editorial text-xl font-bold text-ink group-hover:text-atlas-teal">
                    {axis.namePt}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    {axis.descriptionPt}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-paper-muted pt-3">
                  {axisCategories.map((cat) => (
                    <span
                      key={cat!.id}
                      className="rounded-md bg-paper border border-rule px-2 py-0.5 text-[11px] text-ink-body"
                    >
                      {cat!.officialNamePt} ({cat!.officialMetricCount})
                    </span>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Pares dialéticos prontos para comparação */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl font-bold text-ink sm:text-3xl flex items-center gap-2">
              <GitCompare className="h-6 w-6 text-atlas-teal" />
              Pares contrastantes para estudo crítico
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Os {DIALECTIC_PAIRS.length} grandes pares dialéticos do atlas expõem diretamente vieses estatísticos,
              limites de analisadores e trade-offs metodológicos.
            </p>
          </div>
          <Link to="/comparar" className="text-sm font-semibold text-atlas-teal hover:underline">
            Abrir comparador →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {DIALECTIC_PAIRS.map((pair) => (
            <Link
              key={`${pair.a}-${pair.b}`}
              to={`/comparar?a=${pair.a}&b=${pair.b}`}
              className="group rounded-2xl border border-rule bg-paper-card p-5 transition-all hover:border-ink"
            >
              <div className="flex flex-wrap items-center gap-1.5 font-code text-xs font-bold text-atlas-teal">
                <span className="rounded bg-paper border border-rule px-2 py-0.5">
                  {pair.a}
                </span>
                <span className="text-ink-muted">vs.</span>
                <span className="rounded bg-paper border border-rule px-2 py-0.5">
                  {pair.b}
                </span>
              </div>
              <h3 className="mt-3 font-editorial text-lg font-bold text-ink group-hover:text-atlas-teal">
                {pair.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{pair.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* As 6 Famílias Visuais Reutilizáveis */}
      <section className="rounded-3xl border border-rule bg-paper-muted/70 p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-ink" />
          <h2 className="font-editorial text-2xl font-bold text-ink">
            Arquitetura escalável: 6 famílias visuais para ~200 métricas
          </h2>
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-body">
          Em vez de codificar páginas artesanais para cada métrica, todas as fichas seguem o mesmo
          schema validado por <code className="font-code">Zod</code> e despacham declarativamente
          para um dos seis componentes interativos abaixo.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(VISUAL_FAMILY_META).map(([id, meta]) => {
            const count = catalog.metrics.filter(
              (m) => m.visualization.primaryFamily === id
            ).length;
            return (
              <div
                key={id}
                className="rounded-xl border border-rule bg-paper-card p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-ink">{meta.namePt}</span>
                    <span className="font-code text-[11px] text-atlas-teal">
                      {count} no atlas
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">{meta.subtitlePt}</p>
                </div>
                <div className="mt-2 font-code text-[10px] text-ink-note">familyId: {id}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Trilhas guiadas */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-bold text-ink flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-atlas-amber" />
            Trilhas guiadas de estudo
          </h2>
          <Link to="/trilhas" className="text-sm font-semibold text-atlas-teal hover:underline">
            Ver todas as trilhas →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {catalog.tracks.map((track) => (
            <Link
              key={track.id}
              to="/trilhas"
              className="rounded-2xl border border-rule bg-paper-card p-5 hover:border-ink transition-all"
            >
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span className="font-semibold text-atlas-amber">
                  {track.metricIds.length} métricas
                </span>
                <span>~{track.estimatedMinutes} min</span>
              </div>
              <h3 className="mt-2 font-editorial text-lg font-bold text-ink">
                {track.titlePt}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{track.subtitlePt}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {track.metricIds.map((mid) => (
                  <span
                    key={mid}
                    className="rounded bg-paper border border-rule px-2 py-0.5 font-code text-[11px] text-ink"
                  >
                    {mid}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
