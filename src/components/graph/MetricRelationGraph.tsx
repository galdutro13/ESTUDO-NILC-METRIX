import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RichInline } from '../common/RichProse';
import {
  RELATION_LABEL,
  catalog,
  getAxisById,
  getMetricById,
} from '../../content/catalog';

const EDGE_COLORS: Record<string, string> = {
  'corrects-bias-of': 'var(--color-atlas-teal)',
  'contrasts-with': 'var(--color-atlas-rose)',
  'uses-as-input': 'var(--color-atlas-blue)',
  complements: 'var(--color-atlas-amber)',
  'shares-parser-risk': 'var(--color-atlas-purple)',
};

export function MetricRelationGraph() {
  const [selectedId, setSelectedId] = useState<string>('ttr');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterAxis, setFilterAxis] = useState<string>('all');

  const width = 1160;
  const height = 760;
  const cx = width / 2;
  const cy = height / 2;
  const rx = 282;
  const ry = 250;

  // Layout radial agrupado pelos 5 eixos pedagógicos com relaxação vertical determinística
  // por hemisfério (left / right, minGap = 22px) + linhas-guia sutis, garantindo 0 colisões e 0 recortes em 34+ nós.
  const nodes = useMemo(() => {
    const grouped = catalog.axes.map((axis) => ({
      axis,
      metrics: catalog.metrics.filter((m) => m.audit.axisId === axis.id),
    }));
    const gapSlots = 0.65;
    const totalSlots =
      catalog.metrics.length + grouped.filter((g) => g.metrics.length > 0).length * gapSlots;

    type PlacedNode = {
      metric: (typeof catalog.metrics)[number];
      x: number;
      y: number;
      labelX: number;
      labelY: number;
      side: 'right' | 'left';
      textAnchor: 'start' | 'end';
      color: string;
    };

    const placed: PlacedNode[] = [];

    let cursorSlot = 0.4; // deslocamento inicial leve para distribuir igualmente os hemisférios
    for (const group of grouped) {
      for (const m of group.metrics) {
        const angle = (cursorSlot / totalSlots) * Math.PI * 2 - Math.PI / 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const side: 'right' | 'left' = cosA >= 0 ? 'right' : 'left';
        const x = cx + cosA * rx;
        const y = cy + sinA * ry;

        placed.push({
          metric: m,
          x,
          y,
          labelX: x,
          labelY: cy + sinA * (ry + 28),
          side,
          textAnchor: side === 'right' ? 'start' : 'end',
          color: group.axis.accentColor,
        });
        cursorSlot += 1;
      }
      cursorSlot += gapSlots;
    }

    // Passe determinístico de relaxação vertical anticolisão em cada hemisfério
    const minGap = 22;
    const yMin = 28;
    const yMax = height - 28;

    const relaxHemisphere = (items: PlacedNode[], side: 'right' | 'left') => {
      items.sort((a, b) => a.labelY - b.labelY);
      for (let i = 1; i < items.length; i++) {
        if (items[i].labelY < items[i - 1].labelY + minGap) {
          items[i].labelY = items[i - 1].labelY + minGap;
        }
      }
      if (items.length > 0 && items[items.length - 1].labelY > yMax) {
        items[items.length - 1].labelY = yMax;
        for (let i = items.length - 2; i >= 0; i--) {
          if (items[i].labelY > items[i + 1].labelY - minGap) {
            items[i].labelY = items[i + 1].labelY - minGap;
          }
        }
      }
      if (items.length > 0 && items[0].labelY < yMin) {
        const shift = yMin - items[0].labelY;
        for (const item of items) item.labelY += shift;
      }

      // Posiciona labelX estritamente fora da elipse de nós e com margem central de segurança
      const outerRx = rx + 26;
      const outerRy = ry + 34;
      for (const item of items) {
        const normY = Math.min(1, Math.abs(item.labelY - cy) / outerRy);
        const ellipseOffset = Math.sqrt(Math.max(0, 1 - normY * normY)) * outerRx;
        const safeOffset = Math.max(26, ellipseOffset);
        item.labelX =
          side === 'right'
            ? Math.max(item.x + 18, cx + safeOffset)
            : Math.min(item.x - 18, cx - safeOffset);
      }
    };

    relaxHemisphere(
      placed.filter((n) => n.side === 'right'),
      'right'
    );
    relaxHemisphere(
      placed.filter((n) => n.side === 'left'),
      'left'
    );

    return placed;
  }, []);

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.metric.id, n])), [nodes]);

  const edges = useMemo(() => {
    const list: Array<{
      source: string;
      target: string;
      type: string;
      rationalePt: string;
    }> = [];
    for (const m of catalog.metrics) {
      for (const rel of m.relations) {
        if (filterType !== 'all' && rel.type !== filterType) continue;
        list.push({
          source: m.id,
          target: rel.targetMetricId,
          type: rel.type,
          rationalePt: rel.rationalePt,
        });
      }
    }
    return list;
  }, [filterType]);

  const selectedMetric = getMetricById(selectedId) ?? catalog.metrics[0];
  const connectedEdges = useMemo(() => {
    const seenOther = new Set<string>();
    const outgoing = edges.filter((e) => e.source === selectedMetric.id);
    const incoming = edges.filter((e) => e.target === selectedMetric.id);
    const merged = [];
    for (const e of [...outgoing, ...incoming]) {
      const otherId = e.source === selectedMetric.id ? e.target : e.source;
      const key = `${otherId}:${e.type}`;
      if (seenOther.has(key)) continue;
      seenOther.add(key);
      merged.push(e);
    }
    return merged;
  }, [edges, selectedMetric.id]);

  return (
    <div className="space-y-4">
      {/* Filtros por Eixo Pedagógico */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Eixo:
        </span>
        <button
          type="button"
          onClick={() => setFilterAxis('all')}
          className={`rounded-full px-3 py-1 text-xs font-semibold border ${
            filterAxis === 'all'
              ? 'border-ink bg-ink text-on-ink'
              : 'border-rule bg-paper-card text-ink-body'
          }`}
        >
          Todos os 5 eixos ({catalog.metrics.length})
        </button>
        {catalog.axes.map((axis) => (
          <button
            key={axis.id}
            type="button"
            onClick={() => {
              setFilterAxis(axis.id);
              const firstInAxis = catalog.metrics.find((m) => m.audit.axisId === axis.id);
              if (firstInAxis) setSelectedId(firstInAxis.id);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
              filterAxis === axis.id
                ? 'border-ink bg-ink text-on-ink'
                : 'border-rule bg-paper-card text-ink-body'
            }`}
          >
            <span
              style={{ backgroundColor: axis.accentColor }}
              className="h-2 w-2 rounded-full"
            />
            {axis.shortNamePt}
          </button>
        ))}
      </div>

      {/* Filtros de tipo de relação */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Relação:
        </span>
        <button
          type="button"
          onClick={() => setFilterType('all')}
          className={`rounded-full px-3 py-1 text-xs font-semibold border ${
            filterType === 'all'
              ? 'border-ink bg-ink text-on-ink'
              : 'border-rule bg-paper-card text-ink-body'
          }`}
        >
          Todas as relações
        </button>
        {Object.entries(RELATION_LABEL).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilterType(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
              filterType === key
                ? 'border-ink bg-ink text-on-ink'
                : 'border-rule bg-paper-card text-ink-body'
            }`}
          >
            <span
              style={{ backgroundColor: EDGE_COLORS[key] }}
              className="h-2 w-2 rounded-full"
            />
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-rule bg-paper-card p-4 lg:col-span-8">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            {edges.map((e, idx) => {
              const s = nodeById.get(e.source);
              const t = nodeById.get(e.target);
              if (!s || !t) return null;
              const touchesAxis =
                filterAxis === 'all' ||
                s.metric.audit.axisId === filterAxis ||
                t.metric.audit.axisId === filterAxis;
              const isHighlighted =
                e.source === selectedMetric.id || e.target === selectedMetric.id;
              const mx = (s.x + t.x) / 2 + (cy - (s.y + t.y) / 2) * 0.14;
              const my = (s.y + t.y) / 2 + ((s.x + t.x) / 2 - cx) * 0.14;
              return (
                <path
                  key={`${e.source}-${e.target}-${idx}`}
                  d={`M ${s.x} ${s.y} Q ${mx} ${my} ${t.x} ${t.y}`}
                  fill="none"
                  stroke={EDGE_COLORS[e.type] ?? 'var(--color-ink-subtle)'}
                  strokeWidth={isHighlighted ? 2.6 : 1.2}
                  opacity={isHighlighted ? 0.92 : touchesAxis ? 0.2 : 0.05}
                  strokeDasharray={e.type === 'contrasts-with' ? '5 3' : undefined}
                />
              );
            })}

            {nodes.map((node) => {
              const isSelected = node.metric.id === selectedMetric.id;
              const inAxis =
                filterAxis === 'all' || node.metric.audit.axisId === filterAxis;
              const leaderEndX =
                node.side === 'right' ? node.labelX - 5 : node.labelX + 5;
              return (
                <g
                  key={node.metric.id}
                  onClick={() => setSelectedId(node.metric.id)}
                  className="cursor-pointer"
                  opacity={isSelected || inAxis ? 1 : 0.28}
                >
                  <line
                    x1={node.x}
                    y1={node.y}
                    x2={leaderEndX}
                    y2={node.labelY}
                    stroke={node.color}
                    strokeWidth={isSelected ? 1.5 : 0.85}
                    opacity={isSelected ? 0.8 : 0.35}
                  />
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isSelected ? 13 : 8.5}
                    fill={isSelected ? node.color : 'var(--color-paper-card)'}
                    stroke={node.color}
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  <text
                    x={node.labelX}
                    y={node.labelY}
                    dy="0.33em"
                    textAnchor={node.textAnchor}
                    className={`font-code text-[10px] ${
                      isSelected ? 'fill-ink font-bold' : 'fill-ink-body font-medium'
                    }`}
                  >
                    {node.metric.audit.officialSlug}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Painel lateral de inspeção */}
        <aside className="rounded-2xl border border-rule bg-paper-card p-5 lg:col-span-4 space-y-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-code text-xs font-bold text-atlas-teal">
                {selectedMetric.audit.officialSlug}
              </span>
              {getAxisById(selectedMetric.audit.axisId) && (
                <span
                  style={{
                    backgroundColor: getAxisById(selectedMetric.audit.axisId)!.badgeBg,
                    color: getAxisById(selectedMetric.audit.axisId)!.accentColor,
                  }}
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                >
                  {getAxisById(selectedMetric.audit.axisId)!.shortNamePt}
                </span>
              )}
            </div>
            <h3 className="mt-1 font-editorial text-xl font-bold text-ink">
              {selectedMetric.audit.officialNamePt}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              <RichInline text={selectedMetric.intuition.oneLinerPt} />
            </p>
          </div>

          <div className="space-y-2 border-t border-rule pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Relações conectadas ({connectedEdges.length})
            </div>
            {connectedEdges.map((edge, idx) => {
              const otherId =
                edge.source === selectedMetric.id ? edge.target : edge.source;
              const other = getMetricById(otherId);
              if (!other) return null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedId(other.id)}
                  className="w-full rounded-xl border border-rule bg-paper p-3 text-left hover:border-ink"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span style={{ color: EDGE_COLORS[edge.type] }}>
                      {RELATION_LABEL[edge.type]}
                    </span>
                    <span className="font-code text-ink">
                      {other.audit.officialSlug}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    <RichInline text={edge.rationalePt} />
                  </p>
                </button>
              );
            })}
          </div>

          <Link
            to={`/metrica/${selectedMetric.id}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-on-ink hover:bg-ink-body"
          >
            Abrir estudo completo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
