import rawCatalog from './generated/catalog.json';
import {
  CatalogSchema,
  type Axis,
  type CatalogData,
  type MetricRecord,
  type OfficialCategory,
  type StudyTrack,
} from '../schema/metric.schema';

export const catalog: CatalogData = CatalogSchema.parse(rawCatalog);

export function getMetricById(id: string): MetricRecord | undefined {
  return catalog.metrics.find((m) => m.id === id);
}

export function getAxisById(id: string): Axis | undefined {
  return catalog.axes.find((a) => a.id === id);
}

export function getCategoryById(id: string): OfficialCategory | undefined {
  return catalog.categories.find((c) => c.id === id);
}

export function getTrackById(id: string): StudyTrack | undefined {
  return catalog.tracks.find((t) => t.id === id);
}

export const DIFFICULTY_LABEL: Record<MetricRecord['difficulty'], string> = {
  introductory: 'Introdutório',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
};

export const SCALE_DIRECTION_LABEL: Record<
  MetricRecord['scaleDirection'],
  { label: string; short: string; tone: string }
> = {
  'higher-more-complex': {
    label: 'Maior valor → maior complexidade',
    short: '↑ mais complexo',
    tone: 'text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/55 border-amber-200 dark:border-amber-800',
  },
  'higher-easier': {
    label: 'Maior valor → menor complexidade (escala invertida)',
    short: '↑ mais simples',
    tone: 'text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/55 border-teal-200 dark:border-teal-800',
  },
  contextual: {
    label: 'Interpretação contextual / não-monotônica',
    short: '↔ contextual',
    tone: 'text-violet-800 dark:text-violet-200 bg-violet-50 dark:bg-violet-950/55 border-violet-200 dark:border-violet-800',
  },
};

export const VISUAL_FAMILY_META: Record<
  MetricRecord['visualization']['primaryFamily'],
  { namePt: string; subtitlePt: string }
> = {
  'token-lens': {
    namePt: 'Lente de Tokens',
    subtitlePt: 'Destaque progressivo, classes gramaticais e ambiguidades',
  },
  'formula-lab': {
    namePt: 'Laboratório de Fórmula',
    subtitlePt: 'Sliders paramétricos, curvas de viés e equação viva',
  },
  'syntax-tree-explorer': {
    namePt: 'Explorador de Árvores Sintáticas',
    subtitlePt: 'Arcos de dependência, pilha Yngve e simulação de erro de parser',
  },
  'cohesion-arc-viewer': {
    namePt: 'Mapa de Arcos Referenciais',
    subtitlePt: 'Cadeias interfrasais e teste de substituição sinonímica',
  },
  'semantic-space-explorer': {
    namePt: 'Espaço Semântico LSA',
    subtitlePt: 'Matriz de cosseno, projeção 2D e armadilha da negação',
  },
  'lexicon-profile-bar': {
    namePt: 'Perfil Psicolinguístico & OOV',
    subtitlePt: 'Gradiente cognitivo por palavra e viés de cobertura lexical',
  },
};

export const DEPENDENCY_LABEL: Record<string, string> = {
  'surface-tokenizer': 'Tokenizador / Sentenciador',
  'syllabifier-pt': 'Silabificador PT-BR (CECI)',
  'pos-tagger': 'POS Tagger (nlpnet)',
  lemmatizer: 'Lematizador (DELAF)',
  'dependency-parser': 'Parser de Dependência (MaltParser)',
  'constituency-parser': 'Parser de Constituência (LX-Parser)',
  'psycholinguistic-lexicon': 'Repositório Psicolinguístico (26.874 lemas)',
  'connective-lexicon': 'Lista de Conectivos (PostgreSQL)',
  'lsa-embeddings': 'Espaço Vetorial LSA (BrWaC, 300 dimensões)',
  'simple-words-lexicon': 'Lista de Palavras Simples (Biderman)',
  'brwac-frequency-lexicon': 'Léxico de Frequência BrWaC (2,69 bi tokens)',
  'tep-thesaurus': 'TeP 2.0 (Thesaurus Eletrônico do Português)',
  'palavras-parser': 'Parser PALAVRAS (proprietário)',
  'kenlm-language-model': 'Modelo de linguagem 3-gram KenLM',
  'wordnet-br': 'Ontologia WordNet.Br',
  'liwc-lexicon': 'Dicionário afetivo LIWC PT-BR',
  'delaf-morph-lexicon': 'Léxico morfológico DELAF',
};

export const RELATION_LABEL: Record<string, string> = {
  'corrects-bias-of': 'Corrige viés de',
  'contrasts-with': 'Contrasta com',
  'uses-as-input': 'Usa como insumo',
  complements: 'Complementa',
  'shares-parser-risk': 'Compartilha risco de parser',
};

export const PITFALL_KIND_LABEL: Record<string, string> = {
  'length-bias': 'Viés de tamanho do texto',
  'parser-limitation': 'Limitação de analisador / parser',
  'oov-coverage': 'Cobertura lexical (OOV)',
  'genre-sensitivity': 'Sensibilidade a gênero/registro',
  'surface-illusion': 'Ilusão de superfície',
};
