import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ConstituencyNode, MetricRecord } from '../../schema/metric.schema';
import {
  computeDependencyDistance,
  computeFrazierFromTree,
  computeMeanNounPhrase,
  computeYngveFromTree,
} from '../../engine/syntaxMetrics';
import { formatPtNumber } from '../../engine/formatters';

interface SyntaxTreeExplorerProps {
  metric: MetricRecord;
}

function DependencyExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [parserErrorPP, setParserErrorPP] = useState(false);
  const [hoveredDepId, setHoveredDepId] = useState<number | null>(null);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const sentences = useMemo(() => {
    return sample.annotations.sentences.map((s) => {
      if (sampleIdx === 1 && parserErrorPP) {
        return {
          ...s,
          tokens: s.tokens.map((tok) =>
            tok.id === 17
              ? { ...tok, headId: 13, depRel: 'nmod (erro PP)' }
              : tok
          ),
        };
      }
      return s;
    });
  }, [sample, sampleIdx, parserErrorPP]);

  const safeSentIdx = Math.min(sentenceIdx, sentences.length - 1);
  const activeSentence = sentences[safeSentIdx];
  const calc = useMemo(
    () => computeDependencyDistance(sentences.map((s) => s.tokens)),
    [sentences]
  );
  const activeEdges = calc.edgesBySentence[safeSentIdx] ?? [];

  const tokenSpacing = 82;
  const marginX = 46;
  const svgWidth = Math.max(560, activeSentence.tokens.length * tokenSpacing + marginX * 2);
  const baseLineY = 205;
  const svgHeight = 268;

  const xPos = (id: number) => marginX + (id - 1) * tokenSpacing + tokenSpacing / 2;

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
                setSentenceIdx(0);
                setHoveredDepId(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (Ordem direta SVO)' : 'Texto B (Oração intercalada)'}
            </button>
          ))}
        </div>

        {sentences.length > 1 && (
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Sentença:</span>
            {sentences.map((s) => (
              <button
                key={s.index}
                type="button"
                onClick={() => setSentenceIdx(s.index)}
                className={`rounded px-2 py-1 font-code ${
                  safeSentIdx === s.index
                    ? 'bg-atlas-blue text-on-ink'
                    : 'bg-paper-muted text-ink-body'
                }`}
              >
                S{s.index + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      {sampleIdx === 1 && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
          <input
            type="checkbox"
            checked={parserErrorPP}
            onChange={(e) => setParserErrorPP(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>
            Simular erro de anexo preposicional (PP-attachment): reanexar &quot;sensor&quot; (17)
            de &quot;analisou&quot; (10) → &quot;exame&quot; (13)
          </span>
        </label>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-xs uppercase tracking-wide text-stone-300">
            dep_distance (NILC-Metrix: soma média/sentença)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(calc.meanSentenceSum, 2)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            MDD clássica (distância média por arco)
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-blue">
            {formatPtNumber(calc.meanDependencyDistance, 2)}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs uppercase tracking-wide text-ink-muted">
            Maior arco nesta sentença
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
            {Math.max(0, ...activeEdges.map((e) => e.distance))} palavras
          </div>
        </div>
      </div>

      <div className="scroll-lab overflow-x-auto rounded-xl border border-rule bg-paper-card p-3">
        <svg width={svgWidth} height={svgHeight} className="mx-auto block">
          {/* Arcos de dependência */}
          {activeEdges.map((edge) => {
            const x1 = xPos(edge.headId);
            const x2 = xPos(edge.depId);
            const midX = (x1 + x2) / 2;
            const arcHeight = Math.min(178, 28 + edge.distance * 19 + (edge.depId % 2) * 8);
            const isHovered = hoveredDepId === edge.depId;
            const isSimulatedEdge = parserErrorPP && edge.depId === 17;
            const strokeColor = isSimulatedEdge
              ? 'var(--color-plot-rose)'
              : edge.distance >= 5
                ? 'var(--color-atlas-rose)'
                : edge.distance >= 3
                  ? 'var(--color-atlas-amber)'
                  : 'var(--color-atlas-blue)';
            const labelText = `${edge.rel} (${edge.distance})`;
            const labelW = Math.max(46, labelText.length * 6.2 + 8);
            const labelY = baseLineY - 12 - arcHeight * 0.52;

            return (
              <g
                key={edge.depId}
                onMouseEnter={() => setHoveredDepId(edge.depId)}
                onMouseLeave={() => setHoveredDepId(null)}
                className="cursor-pointer"
              >
                <path
                  d={`M ${x1} ${baseLineY - 12} Q ${midX} ${baseLineY - 12 - arcHeight} ${x2} ${baseLineY - 12}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isHovered || edge.distance >= 5 || isSimulatedEdge ? 2.6 : 1.6}
                  strokeDasharray={isSimulatedEdge ? '5 3' : undefined}
                  opacity={hoveredDepId && !isHovered ? 0.2 : 0.92}
                />
                <circle cx={x2} cy={baseLineY - 12} r={3} fill={strokeColor} />
                <rect
                  x={midX - labelW / 2}
                  y={labelY - 10}
                  width={labelW}
                  height={14}
                  rx={4}
                  fill="var(--color-paper-card)"
                  fillOpacity={0.92}
                  opacity={hoveredDepId && !isHovered ? 0.2 : 1}
                />
                <text
                  x={midX}
                  y={labelY}
                  textAnchor="middle"
                  className="font-code text-[10px] font-semibold"
                  fill={strokeColor}
                  opacity={hoveredDepId && !isHovered ? 0.2 : 1}
                >
                  {labelText}
                </text>
              </g>
            );
          })}

          {/* Tokens na base */}
          {activeSentence.tokens.map((tok) => {
            const cx = xPos(tok.id);
            const isRoot = tok.depRel === 'root';
            return (
              <g key={tok.id} transform={`translate(${cx}, ${baseLineY})`}>
                <rect
                  x={-37}
                  y={0}
                  width={74}
                  height={44}
                  rx={8}
                  fill={isRoot ? 'var(--color-ink)' : 'var(--color-paper)'}
                  stroke={isRoot ? 'var(--color-ink)' : 'var(--color-rule-strong)'}
                />
                <text
                  y={17}
                  textAnchor="middle"
                  className="text-[10.5px] font-semibold"
                  fill={isRoot ? 'var(--color-on-ink)' : 'var(--color-ink)'}
                >
                  {tok.text.length > 13 ? `${tok.text.slice(0, 12)}…` : tok.text}
                </text>
                <text
                  y={33}
                  textAnchor="middle"
                  className="font-code text-[9px]"
                  fill={isRoot ? 'var(--color-on-ink-muted)' : 'var(--color-ink-muted)'}
                >
                  #{tok.id} · {tok.pos}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="mt-2 text-center text-xs text-ink-muted">
          Passe o cursor sobre qualquer arco para isolar a relação e ver a distância linear{' '}
          <code>|pos(dep) − head|</code>. Em telas estreitas, deslize horizontalmente.
        </p>
      </div>
    </div>
  );
}

interface PositionedTreeNode {
  id: string;
  label: string;
  word?: string;
  x: number;
  y: number;
  branchWeightFromParent: number | null;
  leafIndex?: number;
  parentId: string | null;
}

function layoutConstituencyTree(root: ConstituencyNode): {
  nodes: PositionedTreeNode[];
  edges: Array<{ from: PositionedTreeNode; to: PositionedTreeNode; weight: number }>;
  width: number;
  height: number;
} {
  const nodes: PositionedTreeNode[] = [];
  const byId = new Map<string, PositionedTreeNode>();
  let leafCounter = 0;
  let maxDepth = 0;
  let idSeq = 0;

  const colWidth = 92;
  const levelHeight = 56;
  const padX = 48;
  const padY = 30;

  function traverse(
    node: ConstituencyNode,
    depth: number,
    parentId: string | null,
    branchWeightFromParent: number | null
  ): PositionedTreeNode {
    maxDepth = Math.max(maxDepth, depth);
    const id = `n_${idSeq++}`;
    const children = node.children ?? [];

    if (children.length === 0) {
      const x = padX + leafCounter * colWidth;
      const y = padY + depth * levelHeight;
      const positioned: PositionedTreeNode = {
        id,
        label: node.label,
        word: node.word,
        x,
        y,
        branchWeightFromParent,
        leafIndex: leafCounter,
        parentId,
      };
      leafCounter += 1;
      nodes.push(positioned);
      byId.set(id, positioned);
      return positioned;
    }

    const childNodes = children.map((child, idx) => {
      const weight = children.length - 1 - idx;
      return traverse(child, depth + 1, id, weight);
    });

    const x = (childNodes[0].x + childNodes[childNodes.length - 1].x) / 2;
    const y = padY + depth * levelHeight;
    const positioned: PositionedTreeNode = {
      id,
      label: node.label,
      x,
      y,
      branchWeightFromParent,
      parentId,
    };
    nodes.push(positioned);
    byId.set(id, positioned);
    return positioned;
  }

  traverse(root, 0, null, null);

  const edges: Array<{ from: PositionedTreeNode; to: PositionedTreeNode; weight: number }> = [];
  for (const n of nodes) {
    if (n.parentId && n.branchWeightFromParent !== null) {
      const parent = byId.get(n.parentId);
      if (parent) {
        edges.push({ from: parent, to: n, weight: n.branchWeightFromParent });
      }
    }
  }

  return {
    nodes,
    edges,
    width: Math.max(540, leafCounter * colWidth + padX * 2),
    height: (maxDepth + 1) * levelHeight + padY + 42,
  };
}

function YngveConstituencyExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [activeLeafIdx, setActiveLeafIdx] = useState(0);
  const [showWeights, setShowWeights] = useState(true);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const tree = sample.annotations.sentences[0].constituencyTree!;
  const yngve = useMemo(() => computeYngveFromTree(tree), [tree]);
  const layout = useMemo(() => layoutConstituencyTree(tree), [tree]);

  const safeLeafIdx = Math.min(activeLeafIdx, yngve.leaves.length - 1);
  const activeLeaf = yngve.leaves[safeLeafIdx];

  // Conjunto de nós pertencentes ao caminho da folha ativa até a raiz
  const highlightedIds = useMemo(() => {
    const byId = new Map(layout.nodes.map((n) => [n.id, n]));
    const leafNode = layout.nodes.find((n) => n.leafIndex === safeLeafIdx);
    const set = new Set<string>();
    let curr: PositionedTreeNode | undefined = leafNode;
    while (curr) {
      set.add(curr.id);
      curr = curr.parentId ? byId.get(curr.parentId) : undefined;
    }
    return set;
  }, [layout.nodes, safeLeafIdx]);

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
                setActiveLeafIdx(0);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (Ramif. direita · 0,83)' : 'Texto B (Ramif. esquerda · 1,83)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-body">
          <input
            type="checkbox"
            checked={showWeights}
            onChange={(e) => setShowWeights(e.target.checked)}
            className="h-4 w-4 accent-atlas-blue"
          />
          <span>Mostrar pesos (0, 1, 2…)</span>
        </label>
      </div>

      {/* Controles de derivação palavra-a-palavra + pilha cognitiva */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-rule bg-paper p-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Derivação esquerda → direita (palavra {safeLeafIdx + 1} de {yngve.leaves.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveLeafIdx((i) => Math.max(0, i - 1))}
                disabled={safeLeafIdx === 0}
                className="rounded border border-rule bg-paper-card p-1 disabled:opacity-40"
                aria-label="Palavra anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveLeafIdx((i) => Math.min(yngve.leaves.length - 1, i + 1))
                }
                disabled={safeLeafIdx === yngve.leaves.length - 1}
                className="rounded border border-rule bg-paper-card p-1 disabled:opacity-40"
                aria-label="Próxima palavra"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {yngve.leaves.map((leaf, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveLeafIdx(i)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-all ${
                  i === safeLeafIdx
                    ? 'border-atlas-blue bg-atlas-blue text-on-ink'
                    : 'border-rule bg-paper-card text-ink hover:bg-paper-muted'
                }`}
              >
                {leaf.word}{' '}
                <span className="ml-1 font-code text-xs opacity-85">({leaf.score})</span>
              </button>
            ))}
          </div>

          <p className="mt-3 text-xs text-ink-muted">
            Caminho da raiz até <strong>&quot;{activeLeaf.word}&quot;</strong>:{' '}
            <code className="font-code text-ink">
              {activeLeaf.pathWeights.join(' + ')} = {activeLeaf.score}
            </code>{' '}
            (média da sentença: <strong>{formatPtNumber(yngve.sentenceScore, 3)}</strong>)
          </p>
        </div>

        {/* Widget visual da Pilha de Memória Operacional */}
        <div className="rounded-xl border border-rule bg-paper-card p-4 lg:col-span-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Carga na pilha cognitiva em &quot;{activeLeaf.word}&quot;
          </div>
          <div className="mt-2 flex items-end gap-4">
            <div className="font-code text-3xl font-bold text-atlas-blue">
              {activeLeaf.score}
            </div>
            <div className="flex flex-col-reverse gap-1">
              {activeLeaf.score === 0 ? (
                <span className="rounded bg-teal-50 dark:bg-teal-950/55 px-2 py-1 text-xs text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800">
                  Pilha vazia (ramificação à direita)
                </span>
              ) : (
                Array.from({ length: activeLeaf.score }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-3.5 w-36 rounded bg-atlas-blue/80 text-[9px] font-code text-on-ink flex items-center justify-center"
                  >
                    constituinte pendente #{idx + 1}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Árvore de constituintes SVG */}
      <div className="scroll-lab overflow-x-auto rounded-xl border border-rule bg-paper-card p-3">
        <svg width={layout.width} height={layout.height} className="mx-auto block">
          {layout.edges.map((edge, idx) => {
            const onPath = highlightedIds.has(edge.from.id) && highlightedIds.has(edge.to.id);
            const mx = (edge.from.x + edge.to.x) / 2;
            const my = (edge.from.y + edge.to.y) / 2;
            return (
              <g key={idx}>
                <line
                  x1={edge.from.x}
                  y1={edge.from.y + 14}
                  x2={edge.to.x}
                  y2={edge.to.y - 14}
                  stroke={onPath ? 'var(--color-atlas-blue)' : 'var(--color-track)'}
                  strokeWidth={onPath ? 2.8 : 1.5}
                />
                {showWeights && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <circle
                      r={9}
                      fill={onPath ? (edge.weight > 0 ? 'var(--color-atlas-rose)' : 'var(--color-atlas-teal)') : 'var(--color-paper-muted)'}
                      stroke="var(--color-paper-card)"
                      strokeWidth={1.5}
                    />
                    <text
                      dy="0.33em"
                      textAnchor="middle"
                      className="font-code text-[10px] font-bold"
                      fill={onPath ? 'var(--color-on-ink)' : 'var(--color-ink-muted)'}
                    >
                      {edge.weight}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {layout.nodes.map((node) => {
            const onPath = highlightedIds.has(node.id);
            const isLeaf = node.word !== undefined;
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => {
                  if (node.leafIndex !== undefined) setActiveLeafIdx(node.leafIndex);
                }}
                className={isLeaf ? 'cursor-pointer' : undefined}
              >
                <rect
                  x={-26}
                  y={-14}
                  width={52}
                  height={28}
                  rx={6}
                  fill={onPath ? 'var(--color-atlas-blue)' : 'var(--color-paper)'}
                  stroke={onPath ? 'var(--color-atlas-blue)' : 'var(--color-rule-strong)'}
                />
                <text
                  dy="0.33em"
                  textAnchor="middle"
                  className="font-code text-[11px] font-semibold"
                  fill={onPath ? 'var(--color-on-ink)' : 'var(--color-ink)'}
                >
                  {node.label}
                </text>
                {isLeaf && (
                  <text
                    y={30}
                    textAnchor="middle"
                    className={`text-[12px] ${
                      onPath ? 'fill-atlas-blue font-bold' : 'fill-ink font-medium'
                    }`}
                  >
                    {node.word}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

const NOBEL_EXPECTED_NPS = [
  {
    sentLabel: 'S1 (esperada)',
    nps: [
      { text: 'Três geneticistas norte-americanos', size: 3 },
      { text: 'o Nobel', size: 2 },
      {
        text: 'o mecanismo por trás do ciclo circadiano, o relógio biológico que regula em animais e plantas os padrões diários de comportamento e funções vitais, como o metabolismo, níveis de hormônio, sono e temperatura corporal',
        size: 34,
      },
    ],
  },
  {
    sentLabel: 'S2 (esperada)',
    nps: [
      { text: 'Jeffrey C. Hall, de 72 anos, Michael Rosbash, de 73, e Michael W. Young, de 68', size: 16 },
      { text: 'o prêmio de Medicina ou Fisiologia', size: 6 },
    ],
  },
  {
    sentLabel: 'S3 (esperada)',
    nps: [
      { text: 'os anos 1970', size: 3 },
      { text: 'genes ligados ao ritmo biológico, como o timeless (TIM) e o period (PER)', size: 13 },
      { text: 'eles', size: 1 },
      { text: 'pioneiros em estabelecer conexões diretas entre DNA e comportamento', size: 9 },
    ],
  },
];

const NOBEL_LXPARSER_BROKEN_NPS = [
  {
    sentLabel: 'S1 (LX-Parser)',
    nps: [
      { text: 'Três geneticistas norte-americanos', size: 3 },
      { text: 'o Nobel', size: 2 },
      NOBEL_EXPECTED_NPS[0].nps[2],
    ],
  },
  {
    sentLabel: 'S2 quebrada em "C."!',
    nps: [{ text: 'Jeffrey C.', size: 2 }],
  },
  {
    sentLabel: 'S3 fragmentada!',
    nps: [
      { text: 'Hall, de 72 anos, Michael Rosbash, de 73, e Michael W. Young, de', size: 13 },
      { text: '68', size: 1 },
      { text: 'o prêmio de Medicina ou Fisiologia', size: 6 },
    ],
  },
  {
    sentLabel: 'S4 com "Ao" = NP!',
    nps: [
      { text: 'Ao (falso NP!)', size: 1 },
      { text: 'a partir dos anos 1970, genes ligados ao ritmo biológico, como o timeless (TIM) e o period (PER)', size: 18 },
      { text: 'eles', size: 1 },
      { text: 'pioneiros em estabelecer conexões diretas entre DNA e comportamento', size: 9 },
    ],
  },
];

// A transcrição de guten.py contém palavras. O golden conta folhas da árvore do parser.
function countNobelNps(groups: typeof NOBEL_EXPECTED_NPS) {
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const sentMeans = groups.map((g) => mean(g.nps.map((n) => n.size)));
  const sizes = groups.flatMap((g) => g.nps.map((n) => n.size));
  return { groups, sentMeans, meanOfMeans: mean(sentMeans), globalMean: mean(sizes), maxNp: Math.max(...sizes) };
}

const nobelStats = countNobelNps(NOBEL_LXPARSER_BROKEN_NPS);
const nobelExpected = countNobelNps(NOBEL_EXPECTED_NPS);

const NP_PALETTE = [
  'bg-blue-50 dark:bg-blue-950/55 border-blue-300 dark:border-blue-700 text-blue-950 dark:text-blue-100',
  'bg-teal-50 dark:bg-teal-950/55 border-teal-300 dark:border-teal-700 text-teal-950 dark:text-teal-100',
  'bg-violet-50 dark:bg-violet-950/55 border-violet-300 dark:border-violet-700 text-violet-950 dark:text-violet-100',
  'bg-amber-50 dark:bg-amber-950/55 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100',
];

function MeanNounPhraseExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [simulateParserSplit, setSimulateParserSplit] = useState(false);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const calc = useMemo(
    () => computeMeanNounPhrase(sample.annotations.sentences.map((s) => s.tokens)),
    [sample]
  );

  const nobelGolden = metric.officialBenchmarks.find((b) => b.id === 'nobel_circadiano');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSimulateParserSplit(false);
                setSampleIdx(idx);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                !simulateParserSplit && sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (NPs breves · 2,00)' : 'Texto B (NPs longos · 6,00)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100 sm:text-sm">
          <input
            type="checkbox"
            checked={simulateParserSplit}
            onChange={(e) => setSimulateParserSplit(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
          <span>Caso oficial guten.py: erro do LX-Parser em &quot;Jeffrey C. Hall&quot;</span>
        </label>
      </div>

      {simulateParserSplit ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-950 p-3.5 text-white">
              <div className="text-xs uppercase tracking-wide text-rose-200">
                Recontagem dos NPs transcritos (4 sent.)
              </div>
              <div className="mt-1 font-code text-2xl font-bold">
                {formatPtNumber(nobelStats.meanOfMeans, 2)}
              </div>
              <div className="text-[11px] text-rose-200">
                Recontagem humana (3 sent.): {formatPtNumber(nobelExpected.meanOfMeans, 2)}
              </div>
            </div>
            <div className="rounded-xl border border-rule bg-paper p-3.5">
              <div className="text-xs uppercase tracking-wide text-ink-muted">
                Média global sobre todos os NPs
              </div>
              <div className="mt-1 font-code text-2xl font-bold text-atlas-blue">
                {formatPtNumber(nobelStats.globalMean, 2)}
              </div>
              <div className="text-[11px] text-ink-muted">Difere da média das médias!</div>
            </div>
            <div className="rounded-xl border border-rule bg-paper p-3.5">
              <div className="text-xs uppercase tracking-wide text-ink-muted">
                max_noun_phrase
              </div>
              <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
                {nobelStats.maxNp} palavras
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {nobelGolden && (
              <p className="text-xs text-ink-muted">
                Obtido pelo LX-Parser (4 sent.): <strong>{formatPtNumber(nobelGolden.officialValue, 5)}</strong>.
                O resultado oficial usa as folhas das árvores. Os cálculos desta simulação usam
                as palavras dos sintagmas transcritos em <code>guten.py</code>.
              </p>
            )}
            {nobelStats.groups.map((g, gi) => (
              <div key={gi} className="rounded-xl border border-rule bg-paper-card p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-code font-bold text-ink">{g.sentLabel}</span>
                  <span className="font-code text-atlas-blue">
                    Média da sentença: <strong>{formatPtNumber(nobelStats.sentMeans[gi], 2)}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {g.nps.map((np, ni) => (
                    <span
                      key={ni}
                      className={`rounded-lg border px-2.5 py-1 text-xs ${
                        np.text.includes('falso') || np.text === 'Jeffrey C.'
                          ? 'border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100 font-semibold'
                          : NP_PALETTE[ni % NP_PALETTE.length]
                      }`}
                    >
                      [NP {np.text}]{' '}
                      <strong className="ml-1 font-code">({np.size})</strong>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
              <div className="text-xs uppercase tracking-wide text-stone-300">
                mean_noun_phrase (NILC-Metrix)
              </div>
              <div className="mt-1 font-code text-2xl font-bold">
                {formatPtNumber(calc.meanOfSentenceMeans, 2)}
              </div>
              <div className="text-[11px] text-stone-300">Média das médias por sentença</div>
            </div>
            <div className="rounded-xl border border-rule bg-paper p-3.5">
              <div className="text-xs uppercase tracking-wide text-ink-muted">
                Média global de NPs
              </div>
              <div className="mt-1 font-code text-2xl font-bold text-atlas-blue">
                {formatPtNumber(calc.globalNpMean, 2)}
              </div>
              <div className="text-[11px] text-ink-muted">{calc.totalNps} NPs de topo</div>
            </div>
            <div className="rounded-xl border border-rule bg-paper p-3.5">
              <div className="text-xs uppercase tracking-wide text-ink-muted">
                max_noun_phrase
              </div>
              <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
                {calc.maxNpSize} palavras
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {sample.annotations.sentences.map((sent, sIdx) => {
              // Agrupa tokens contíguos pelo mesmo npGroupId
              const chunks: Array<{ npGroupId?: number; tokens: typeof sent.tokens }> = [];
              for (const tok of sent.tokens) {
                const last = chunks[chunks.length - 1];
                if (last && last.npGroupId === tok.npGroupId) {
                  last.tokens.push(tok);
                } else {
                  chunks.push({ npGroupId: tok.npGroupId, tokens: [tok] });
                }
              }

              return (
                <div key={sent.index} className="rounded-xl border border-rule bg-paper-card p-4">
                  <div className="mb-2.5 flex items-center justify-between text-xs">
                    <span className="rounded bg-paper-muted px-2 py-0.5 font-code font-bold text-ink">
                      S{sIdx + 1}
                    </span>
                    <span className="font-code text-atlas-blue">
                      Média na sentença:{' '}
                      <strong>{formatPtNumber(calc.perSentenceMeans[sIdx], 2)}</strong> (tamanhos:{' '}
                      {calc.perSentenceNpSizes[sIdx].join(', ')})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {chunks.map((chunk, ci) =>
                      chunk.npGroupId !== undefined ? (
                        <span
                          key={ci}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-medium ${
                            NP_PALETTE[(chunk.npGroupId - 1) % NP_PALETTE.length]
                          }`}
                        >
                          <span className="font-code text-[10px] font-bold opacity-75">NP</span>
                          <span>{chunk.tokens.map((t) => t.text).join(' ')}</span>
                          <span className="rounded bg-paper-card/80 px-1.5 py-0.5 font-code text-[10px] font-bold">
                            {chunk.tokens.length}w
                          </span>
                        </span>
                      ) : (
                        <span key={ci} className="px-1 text-sm text-ink-muted">
                          {chunk.tokens.map((t) => t.text).join(' ')}
                        </span>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function FrazierConstituencyExplorer({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [activeLeafIdx, setActiveLeafIdx] = useState(0);
  const [scoringMode, setScoringMode] = useState<'frazier' | 'yngve'>('frazier');

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const tree = sample.annotations.sentences[0].constituencyTree!;
  const frazier = useMemo(() => computeFrazierFromTree(tree), [tree]);
  const yngve = useMemo(() => computeYngveFromTree(tree), [tree]);
  const layout = useMemo(() => layoutConstituencyTree(tree), [tree]);

  const safeLeafIdx = Math.min(activeLeafIdx, frazier.leaves.length - 1);
  const activeFrazierLeaf = frazier.leaves[safeLeafIdx];
  const activeYngveLeaf = yngve.leaves[safeLeafIdx];

  // Em modo Frazier, destaca apenas os ancestrais percorridos enquanto filho === 0 (subida bottom-up)
  const highlightedIds = useMemo(() => {
    const byId = new Map(layout.nodes.map((n) => [n.id, n]));
    const leafNode = layout.nodes.find((n) => n.leafIndex === safeLeafIdx);
    const set = new Set<string>();
    if (!leafNode) return set;
    set.add(leafNode.id);

    if (scoringMode === 'yngve') {
      let curr: PositionedTreeNode | undefined = leafNode;
      while (curr) {
        set.add(curr.id);
        curr = curr.parentId ? byId.get(curr.parentId) : undefined;
      }
      return set;
    }

    // Em Frazier, sobe apenas enquanto `curr` for o filho mais à esquerda do seu pai
    let curr: PositionedTreeNode = leafNode;
    let steps = 0;
    while (curr.parentId && steps < activeFrazierLeaf.pathLabels.length) {
      const parent = byId.get(curr.parentId);
      if (!parent) break;
      set.add(parent.id);
      curr = parent;
      steps += 1;
    }
    return set;
  }, [layout.nodes, safeLeafIdx, scoringMode, activeFrazierLeaf.pathLabels.length]);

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
                setActiveLeafIdx(0);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A (Canônica · Frazier 4,50)' : 'Texto B (Oração sujeito · Frazier 7,00)'}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-rule bg-paper p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setScoringMode('frazier')}
            className={`rounded-md px-3 py-1.5 font-semibold ${
              scoringMode === 'frazier' ? 'bg-atlas-purple text-on-ink' : 'text-ink-muted'
            }`}
          >
            Frazier (bottom-up max-trigram)
          </button>
          <button
            type="button"
            onClick={() => setScoringMode('yngve')}
            className={`rounded-md px-3 py-1.5 font-semibold ${
              scoringMode === 'yngve' ? 'bg-atlas-blue text-on-ink' : 'text-ink-muted'
            }`}
          >
            Yngve (top-down na mesma árvore)
          </button>
        </div>
      </div>

      {/* KPIs comparativos Frazier vs Yngve */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div
          className={`rounded-xl border p-3.5 ${
            scoringMode === 'frazier'
              ? 'border-atlas-purple/30 bg-panel text-white'
              : 'border-rule bg-paper text-ink'
          }`}
        >
          <div className={`text-[11px] uppercase tracking-wide ${scoringMode === 'frazier' ? 'text-purple-200' : 'text-ink-muted'}`}>
            frazier (maior trigrama)
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(frazier.sentenceScore, 2)}
          </div>
          <div className={`text-[11px] ${scoringMode === 'frazier' ? 'text-stone-300' : 'text-ink-muted'}`}>
            Trigrama pico: [{frazier.leaves
              .slice(frazier.maxTrigramStart, frazier.maxTrigramEnd + 1)
              .map((l) => l.word)
              .join(', ')}]
          </div>
        </div>

        <div
          className={`rounded-xl border p-3.5 ${
            scoringMode === 'yngve'
              ? 'border-atlas-blue/30 bg-panel text-white'
              : 'border-rule bg-paper text-ink'
          }`}
        >
          <div className={`text-[11px] uppercase tracking-wide ${scoringMode === 'yngve' ? 'text-blue-200' : 'text-ink-muted'}`}>
            yngve na mesma árvore
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(yngve.sentenceScore, 2)}
          </div>
          <div className={`text-[11px] ${scoringMode === 'yngve' ? 'text-stone-300' : 'text-ink-muted'}`}>
            Média global por folha (top-down)
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Folha selecionada: &quot;{activeFrazierLeaf.word}&quot;
          </div>
          <div className="mt-1 font-code text-xl font-bold text-atlas-purple">
            {scoringMode === 'frazier'
              ? `Frazier = ${formatPtNumber(activeFrazierLeaf.score, 1)}`
              : `Yngve = ${activeYngveLeaf.score}`}
          </div>
          <div className="text-[11px] text-ink-muted">
            {scoringMode === 'frazier'
              ? activeFrazierLeaf.pathLabels.length > 0
                ? `Subida: ${activeFrazierLeaf.pathLabels.join(' → ')}`
                : 'Não é filho 0 (pai já aberto → 0,0)'
              : `Pesos top-down: [${activeYngveLeaf.pathWeights.join(' + ')}]`}
          </div>
        </div>
      </div>

      {/* Barra de folhas destacando o trigrama máximo */}
      <div className="rounded-xl border border-rule bg-paper p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
          <span>
            Clique em qualquer palavra para inspecionar sua subida{' '}
            {scoringMode === 'frazier' ? 'bottom-up (+1,5 em S · +1 nos demais)' : 'top-down (0, 1, 2…)'}
          </span>
          {scoringMode === 'frazier' && (
            <span className="rounded bg-purple-100 dark:bg-purple-900/65 px-2 py-0.5 font-semibold text-purple-900 dark:text-purple-100">
              Borda roxa = trigrama máximo ({formatPtNumber(frazier.sentenceScore, 1)})
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {frazier.leaves.map((leaf, idx) => {
            const inMaxTri =
              scoringMode === 'frazier' &&
              idx >= frazier.maxTrigramStart &&
              idx <= frazier.maxTrigramEnd;
            const val = scoringMode === 'frazier' ? leaf.score : yngve.leaves[idx].score;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveLeafIdx(idx)}
                className={`rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                  idx === safeLeafIdx
                    ? 'border-ink bg-ink text-on-ink'
                    : inMaxTri
                      ? 'border-atlas-purple bg-purple-50 dark:bg-purple-950/55 text-purple-950 dark:text-purple-100 ring-1 ring-atlas-purple/40'
                      : 'border-rule bg-paper-card text-ink hover:bg-paper-muted'
                }`}
              >
                <div className="text-xs font-semibold">{leaf.word}</div>
                <div className="font-code text-[10px] opacity-80">
                  {scoringMode === 'frazier' ? formatPtNumber(val, 1) : val}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Árvore SVG compartilhada */}
      <div className="overflow-x-auto rounded-xl border border-rule bg-paper-card p-4">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto min-w-[540px] w-full h-auto"
        >
          {layout.edges.map((edge, idx) => {
            const active = highlightedIds.has(edge.from.id) && highlightedIds.has(edge.to.id);
            return (
              <g key={idx}>
                <line
                  x1={edge.from.x}
                  y1={edge.from.y + 14}
                  x2={edge.to.x}
                  y2={edge.to.y - 14}
                  stroke={
                    active
                      ? scoringMode === 'frazier'
                        ? 'var(--color-atlas-purple)'
                        : 'var(--color-atlas-blue)'
                      : 'var(--color-plot-branch)'
                  }
                  strokeWidth={active ? 2.8 : 1.5}
                />
                {scoringMode === 'yngve' && (
                  <text
                    x={(edge.from.x + edge.to.x) / 2 + 8}
                    y={(edge.from.y + edge.to.y) / 2}
                    className="font-code text-[10px] font-bold"
                    fill={active ? 'var(--color-atlas-blue)' : 'var(--color-plot-value)'}
                  >
                    {edge.weight}
                  </text>
                )}
              </g>
            );
          })}

          {layout.nodes.map((node) => {
            const active = highlightedIds.has(node.id);
            const isLeaf = node.leafIndex !== undefined;
            const isSentenceNode = node.label === 'S' || node.label === 'SBAR';
            const frazierBadge =
              scoringMode === 'frazier' && active && !isLeaf
                ? isSentenceNode
                  ? '+1,5'
                  : '+1'
                : null;
            return (
              <g
                key={node.id}
                onClick={() => {
                  if (node.leafIndex !== undefined) setActiveLeafIdx(node.leafIndex);
                }}
                className={isLeaf ? 'cursor-pointer' : undefined}
              >
                <rect
                  x={node.x - 24}
                  y={node.y - 14}
                  width={48}
                  height={28}
                  rx={8}
                  fill={
                    active
                      ? scoringMode === 'frazier'
                        ? isSentenceNode
                          ? 'var(--color-atlas-purple)'
                          : 'var(--color-plot-node)'
                        : 'var(--color-atlas-blue)'
                      : 'var(--color-paper)'
                  }
                  stroke={active ? 'var(--color-ink)' : 'var(--color-rule-strong)'}
                />
                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  className="font-code text-[11px] font-bold"
                  fill={active ? 'var(--color-on-ink)' : 'var(--color-ink)'}
                >
                  {node.label}
                </text>
                {frazierBadge && (
                  <text
                    x={node.x + 30}
                    y={node.y + 4}
                    className="font-code text-[10px] font-bold fill-atlas-purple"
                  >
                    {frazierBadge}
                  </text>
                )}
                {node.word && (
                  <text
                    x={node.x}
                    y={node.y + 30}
                    textAnchor="middle"
                    className="text-xs font-semibold fill-ink"
                  >
                    {node.word}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function SyntaxTreeExplorer({ metric }: SyntaxTreeExplorerProps) {
  if (metric.visualization.interactivePreset === 'yngve-constituency-stack') {
    return <YngveConstituencyExplorer metric={metric} />;
  }
  if (metric.visualization.interactivePreset === 'frazier-vs-yngve-tree') {
    return <FrazierConstituencyExplorer metric={metric} />;
  }
  if (metric.visualization.interactivePreset === 'mean-noun-phrase-toplevel') {
    return <MeanNounPhraseExplorer metric={metric} />;
  }
  return <DependencyExplorer metric={metric} />;
}
