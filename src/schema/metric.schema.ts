import { z } from 'zod';

export const VisualFamilyIdSchema = z.enum([
  'token-lens',
  'formula-lab',
  'syntax-tree-explorer',
  'cohesion-arc-viewer',
  'semantic-space-explorer',
  'lexicon-profile-bar',
]);

export type VisualFamilyId = z.infer<typeof VisualFamilyIdSchema>;

export const AxisIdSchema = z.enum([
  'surface-readability',
  'lexicon-diversity',
  'morphosyntax-syntax',
  'cohesion-discourse',
  'cognition-psycholinguistics',
]);

export type AxisId = z.infer<typeof AxisIdSchema>;

export const NlpDependencySchema = z.enum([
  'surface-tokenizer',
  'syllabifier-pt',
  'pos-tagger',
  'lemmatizer',
  'dependency-parser',
  'constituency-parser',
  'psycholinguistic-lexicon',
  'connective-lexicon',
  'lsa-embeddings',
  'simple-words-lexicon',
  'brwac-frequency-lexicon',
  'tep-thesaurus',
  'palavras-parser',
  'kenlm-language-model',
  'wordnet-br',
  'liwc-lexicon',
  'delaf-morph-lexicon',
]);

export type NlpDependency = z.infer<typeof NlpDependencySchema>;

export interface ConstituencyNode {
  label: string;
  word?: string;
  children?: ConstituencyNode[];
}

export const ConstituencyNodeSchema: z.ZodType<ConstituencyNode> = z.lazy(() =>
  z.object({
    label: z.string(),
    word: z.string().optional(),
    children: z.array(ConstituencyNodeSchema).optional(),
  })
);

export const TokenAnnotationSchema = z.object({
  id: z.number(),
  text: z.string(),
  lemma: z.string().optional(),
  pos: z.string().optional(),
  isContentWord: z.boolean().optional(),
  syllables: z.array(z.string()).optional(),
  headId: z.number().optional(),
  depRel: z.string().optional(),
  lexiconScore: z.number().nullable().optional(),
  altScore: z.number().nullable().optional(),
  highlightTag: z.string().optional(),
  npGroupId: z.number().optional(),
  rawFreq: z.number().optional(),
  tenseMood: z.string().optional(),
  morphNote: z.string().optional(),
  genderNumber: z.string().optional(),
  liwcPositiveMatches: z.array(z.string()).optional(),
  liwcNegativeMatches: z.array(z.string()).optional(),
});

export type TokenAnnotation = z.infer<typeof TokenAnnotationSchema>;

export const SentenceAnnotationSchema = z.object({
  index: z.number(),
  text: z.string(),
  tokens: z.array(TokenAnnotationSchema),
  kenlmLogProb: z.number().optional(),
  charLength: z.number().optional(),
  constituencyTree: ConstituencyNodeSchema.optional(),
  yngveLeaves: z
    .array(
      z.object({
        word: z.string(),
        label: z.string(),
        pathWeights: z.array(z.number()),
        score: z.number(),
      })
    )
    .optional(),
  frazierLeaves: z
    .array(
      z.object({
        word: z.string(),
        label: z.string(),
        pathLabels: z.array(z.string()),
        score: z.number(),
      })
    )
    .optional(),
  frazierMaxTrigram: z
    .object({
      startIndex: z.number(),
      endIndex: z.number(),
      sum: z.number(),
    })
    .optional(),
});

export type SentenceAnnotation = z.infer<typeof SentenceAnnotationSchema>;

export const CohesionLinkSchema = z.object({
  fromSentence: z.number(),
  toSentence: z.number(),
  fromTokenId: z.number(),
  toTokenId: z.number(),
  sharedLemma: z.string(),
  kind: z.enum(['adjacent', 'global']),
});

export type CohesionLink = z.infer<typeof CohesionLinkSchema>;

export const SemanticMatrixSchema = z.object({
  topicVectors: z.array(z.array(z.number())),
  cosineMatrix: z.array(z.array(z.number())),
  projected2D: z.array(
    z.object({
      sentenceIndex: z.number(),
      x: z.number(),
      y: z.number(),
    })
  ),
});

export type SemanticMatrix = z.infer<typeof SemanticMatrixSchema>;

export const ContrastingSampleSchema = z.object({
  id: z.enum(['low', 'high']),
  labelPt: z.string(),
  domainPt: z.string(),
  rawText: z.string(),
  oracleScore: z.number(),
  didacticScore: z.number(),
  deltaNotePt: z.string(),
  computedMetrics: z.record(z.number()),
  annotations: z.object({
    sentences: z.array(SentenceAnnotationSchema),
    cohesionLinks: z.array(CohesionLinkSchema).optional(),
    semanticMatrix: SemanticMatrixSchema.optional(),
  }),
});

export type ContrastingSample = z.infer<typeof ContrastingSampleSchema>;

export const OfficialBenchmarkSchema = z.object({
  id: z.string(),
  titlePt: z.string(),
  genrePt: z.string(),
  wordCount: z.number(),
  sentenceCount: z.number(),
  officialValue: z.number(),
  sourceGoldenPath: z.string(),
});

export type OfficialBenchmark = z.infer<typeof OfficialBenchmarkSchema>;

export const MetricRecordSchema = z.object({
  id: z.string(),
  status: z.enum(['published', 'planned']),
  difficulty: z.enum(['introductory', 'intermediate', 'advanced']),
  scaleDirection: z.enum(['higher-more-complex', 'higher-easier', 'contextual']),
  tags: z.array(z.string()),
  audit: z.object({
    officialSlug: z.string(),
    officialNameEn: z.string(),
    officialNamePt: z.string(),
    officialCategoryId: z.string(),
    axisId: AxisIdSchema,
    repoRef: z.object({
      repository: z.literal('nilc-nlp/nilcmetrix'),
      commitSha: z.string().min(7),
      filePath: z.string(),
      symbolName: z.string(),
      lineRange: z.tuple([z.number(), z.number()]).optional(),
    }),
    paperCitation: z.string(),
    nlpDependencies: z.array(NlpDependencySchema),
    oracleValidation: z.object({
      oracleSource: z.enum([
        'nilcmetrix-web-portal',
        'nilcmetrix-docker',
        'nilcmetrix-source-port',
        'nilcmetrix-palavras-doc',
      ]),
      validatedAt: z.string(),
      discrepancyNotePt: z.string().optional(),
    }),
    codeHighlightPt: z.string(),
  }),
  intuition: z.object({
    oneLinerPt: z.string(),
    bodyMarkdownPt: z.string(),
    cognitiveMechanismPt: z.string(),
    interpretationBands: z.array(
      z.object({
        rangeLabel: z.string(),
        meaningPt: z.string(),
        tone: z.enum(['low', 'mid', 'high']),
      })
    ),
  }),
  formalDefinition: z.object({
    latexFormula: z.string(),
    variables: z.array(
      z.object({
        symbolLatex: z.string(),
        namePt: z.string(),
        descriptionPt: z.string(),
      })
    ),
    algorithmSteps: z.array(
      z.object({
        stepNumber: z.number(),
        titlePt: z.string(),
        detailPt: z.string(),
        highlightSelector: z.string().optional(),
      })
    ),
  }),
  contrastingExamples: z.object({
    themePt: z.string(),
    controlNotePt: z.string(),
    interpretationPt: z.string().optional(),
    samples: z.tuple([ContrastingSampleSchema, ContrastingSampleSchema]),
  }),
  visualization: z.object({
    primaryFamily: VisualFamilyIdSchema,
    secondaryFamily: VisualFamilyIdSchema.optional(),
    interactivePreset: z.string(),
    controls: z.array(
      z.object({
        id: z.string(),
        labelPt: z.string(),
        kind: z.enum(['slider', 'toggle', 'step-player', 'variant-switch']),
        min: z.number().optional(),
        max: z.number().optional(),
        step: z.number().optional(),
        defaultValue: z.union([z.number(), z.boolean(), z.string()]),
        pedagogicalPromptPt: z.string(),
      })
    ),
    guidedExperimentPt: z.string(),
  }),
  practicalImplications: z.object({
    useCasesPt: z.array(z.string()),
    pitfalls: z.array(
      z.object({
        kind: z.enum([
          'length-bias',
          'parser-limitation',
          'oov-coverage',
          'genre-sensitivity',
          'surface-illusion',
        ]),
        titlePt: z.string(),
        explanationMarkdownPt: z.string(),
      })
    ),
    whenNotToUsePt: z.string(),
  }),
  relations: z.array(
    z.object({
      targetMetricId: z.string(),
      type: z.enum([
        'corrects-bias-of',
        'contrasts-with',
        'uses-as-input',
        'complements',
        'shares-parser-risk',
      ]),
      rationalePt: z.string(),
    })
  ),
  officialBenchmarks: z.array(OfficialBenchmarkSchema),
});

export type MetricRecord = z.infer<typeof MetricRecordSchema>;

export const AxisSchema = z.object({
  id: AxisIdSchema,
  order: z.number(),
  namePt: z.string(),
  shortNamePt: z.string(),
  descriptionPt: z.string(),
  accentColor: z.string(),
  badgeBg: z.string(),
  icon: z.string(),
  officialCategoryIds: z.array(z.string()),
});

export type Axis = z.infer<typeof AxisSchema>;

export const CategorySchema = z.object({
  id: z.string(),
  order: z.number(),
  officialNamePt: z.string(),
  officialNameEn: z.string(),
  axisId: AxisIdSchema,
  officialMetricCount: z.number(),
  descriptionPt: z.string(),
  representativeSlugs: z.array(z.string()),
  publishedMetricIds: z.array(z.string()),
  upstreamSlugs: z.array(
    z.object({
      slug: z.string(),
      descriptionPt: z.string(),
      published: z.boolean(),
    })
  ),
});

export type OfficialCategory = z.infer<typeof CategorySchema>;

export const StudyTrackSchema = z.object({
  id: z.string(),
  titlePt: z.string(),
  subtitlePt: z.string(),
  level: z.enum(['introductory', 'intermediate', 'advanced']),
  estimatedMinutes: z.number(),
  summaryPt: z.string(),
  learningObjectivesPt: z.array(z.string()),
  metricIds: z.array(z.string()),
});

export type StudyTrack = z.infer<typeof StudyTrackSchema>;

export const GoldenSnapshotSchema = z.object({
  id: z.string(),
  titlePt: z.string(),
  genrePt: z.string(),
  sourceInputPath: z.string(),
  sourceGoldenPath: z.string(),
  excerptPt: z.string(),
  wordCount: z.number(),
  sentenceCount: z.number(),
  metrics: z.record(z.number()),
});

export type GoldenSnapshot = z.infer<typeof GoldenSnapshotSchema>;

export const CatalogSchema = z.object({
  generatedFrom: z.object({
    repository: z.string(),
    commitSha: z.string(),
    totalDocumentedMetrics: z.number(),
    publishedMvpCount: z.number(),
    officialGoldenCount: z.number(),
    syllabifierUsed: z.string(),
  }),
  axes: z.array(AxisSchema),
  categories: z.array(CategorySchema),
  tracks: z.array(StudyTrackSchema),
  metrics: z.array(MetricRecordSchema),
  goldenSnapshots: z.array(GoldenSnapshotSchema),
});

export type CatalogData = z.infer<typeof CatalogSchema>;
