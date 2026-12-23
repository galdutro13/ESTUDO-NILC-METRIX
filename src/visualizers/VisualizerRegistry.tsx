import type { MetricRecord } from '../schema/metric.schema';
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
 */
export function VisualizerRegistry({ metric }: VisualizerRegistryProps) {
  switch (metric.visualization.primaryFamily) {
    case 'token-lens':
      return <TokenLens metric={metric} />;
    case 'formula-lab':
      return <FormulaLab metric={metric} />;
    case 'syntax-tree-explorer':
      return <SyntaxTreeExplorer metric={metric} />;
    case 'cohesion-arc-viewer':
      return <CohesionArcViewer metric={metric} />;
    case 'semantic-space-explorer':
      return <SemanticSpaceExplorer metric={metric} />;
    case 'lexicon-profile-bar':
      return <LexiconProfileBar metric={metric} />;
  }
}
