import { describe, expect, it } from 'vitest';
import rawCatalog from '../src/content/generated/catalog.json';
import { CatalogSchema } from '../src/schema/metric.schema';

describe('Integridade do Catálogo Compilado (Zod Schema + 14/14 Categorias + Contrato Pedagógico)', () => {
  it('valida catalog.json integralmente contra o schema Zod', () => {
    const parsed = CatalogSchema.safeParse(rawCatalog);
    expect(parsed.success).toBe(true);
  });

  it('contém os 5 eixos (≥2 métricas cada), 14/14 categorias oficiais (200 métricas), 6 trilhas e 34 métricas publicadas', () => {
    const data = CatalogSchema.parse(rawCatalog);
    expect(data.axes).toHaveLength(5);
    expect(data.categories).toHaveLength(14);
    expect(data.metrics).toHaveLength(34);
    expect(data.tracks).toHaveLength(6);
    const sumOfficial = data.categories.reduce((acc, c) => acc + c.officialMetricCount, 0);
    expect(sumOfficial).toBe(200);
    for (const cat of data.categories) {
      expect(cat.publishedMetricIds.length).toBeGreaterThanOrEqual(1);
    }
    const readability = data.categories.find((c) => c.id === 'indices-leiturabilidade')!;
    expect(readability.publishedMetricIds).toHaveLength(5);
    for (const axis of data.axes) {
      const axisMetrics = data.metrics.filter((m) => m.audit.axisId === axis.id);
      expect(axisMetrics.length).toBeGreaterThanOrEqual(2);
    }
    const trackedIds = new Set(data.tracks.flatMap((t) => t.metricIds));
    expect(trackedIds.size).toBe(34);
  });

  it('garante que todas as 34 métricas cumprem integralmente os 5 blocos do contrato pedagógico', () => {
    const data = CatalogSchema.parse(rawCatalog);
    for (const metric of data.metrics) {
      expect(metric.intuition.oneLinerPt.length).toBeGreaterThan(20);
      expect(metric.formalDefinition.latexFormula.length).toBeGreaterThan(4);
      expect(metric.formalDefinition.algorithmSteps.length).toBeGreaterThanOrEqual(3);
      expect(metric.contrastingExamples.samples).toHaveLength(2);
      expect(metric.visualization.controls.length).toBeGreaterThanOrEqual(1);
      expect(metric.practicalImplications.pitfalls.length).toBeGreaterThanOrEqual(2);
      if (metric.audit.oracleValidation.oracleSource !== 'nilcmetrix-palavras-doc') {
        expect(metric.officialBenchmarks.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
