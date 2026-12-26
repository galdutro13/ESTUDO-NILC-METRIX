import type { MetricRecord } from '../schema/metric.schema';
import { isLiveAnalyzableMetric } from '../engine/liveTextAnalyzer';
import { LiveTextSandbox } from '../components/metric/LiveTextSandbox';
import { TokenLens } from './TokenLens/TokenLens';
import { FormulaLab } from './FormulaLab/FormulaLab';
import { SyntaxTreeExplorer } from './SyntaxTreeExplorer/SyntaxTreeExplorer';
import { CohesionArcViewer } from './CohesionArcViewer/CohesionArcViewer';
import { SemanticSpaceExplorer } from './SemanticSpaceExplorer/SemanticSpaceExplorer';
import { LexiconProfileBar } from './LexiconProfileBar/LexiconProfileBar';

interface VisualizerRegistryProps {
  metric: MetricRecord;
}

/**
 * Despacho puramente declarativo orientado a dados (`primaryFamily`):
 * novas métricas cadastradas no catálogo reutilizam diretamente uma das 6 famílias
 * sem exigir alteração de código de interface.
 *
 * Para as 13 métricas viáveis 100% client-side, acopla automaticamente o
 * `<LiveTextSandbox />` ao final do laboratório (`flesch` já o embute
 * internamente para sincronizar seus sliders ASL × ASW).
 */
export function VisualizerRegistry({ metric }: VisualizerRegistryProps) {
  let primary: React.ReactNode;

  switch (metric.visualization.primaryFamily) {
    case 'token-lens':
      primary = <TokenLens metric={metric} />;
      break;
    case 'formula-lab':
      primary = <FormulaLab metric={metric} />;
      break;
    case 'syntax-tree-explorer':
      primary = <SyntaxTreeExplorer metric={metric} />;
      break;
    case 'cohesion-arc-viewer':
      primary = <CohesionArcViewer metric={metric} />;
      break;
    case 'semantic-space-explorer':
      primary = <SemanticSpaceExplorer metric={metric} />;
      break;
    case 'lexicon-profile-bar':
      primary = <LexiconProfileBar metric={metric} />;
      break;
  }

  const showTrailingSandbox =
    isLiveAnalyzableMetric(metric.id) && metric.id !== 'flesch';

  if (!showTrailingSandbox) {
    return <>{primary}</>;
  }

  return (
    <div className="space-y-6">
      {primary}
      <div className="border-t border-rule pt-6">
        <LiveTextSandbox key={metric.id} metric={metric} />
      </div>
    </div>
  );
}
