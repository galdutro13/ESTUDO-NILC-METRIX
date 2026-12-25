import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, AlertTriangle } from 'lucide-react';
import type { MetricRecord, TokenAnnotation } from '../../schema/metric.schema';
import { formatPtNumber } from '../../engine/formatters';
import {
  VERBAL_TENSE_MOOD_SLOTS,
  computeAdversativeConnectives,
  computeFirstPersonPronouns,
  computeLiwcPositiveStats,
  liwcTokenHits,
  computeLogicOperatorsStats,
  computeSimpleWordRatio,
  computeVerbalTimeMoodsDiversity,
} from '../../engine/lexicalResources';

interface TokenLensProps {
  metric: MetricRecord;
}

const POLYSEMY_TRAP_TOKENS: Array<
  TokenAnnotation & { trueConnective: boolean; trapReasonPt?: string }
> = [
  { id: 1, text: 'Eu', pos: 'PROPESS', highlightTag: 'other', trueConnective: false },
  {
    id: 2,
    text: 'como',
    pos: 'V (verbo comer)',
    highlightTag: 'conn-trap',
    trueConnective: false,
    trapReasonPt:
      'É o verbo "comer" (1ª pessoa), mas ignore_pos=True casa com a conjunção "como"!',
  },
  { id: 3, text: 'pouco', pos: 'ADV', highlightTag: 'other', trueConnective: false },
  { id: 4, text: 'e', pos: 'KC (conjunção)', highlightTag: 'conn-pos', trueConnective: true },
  { id: 5, text: 'ele', pos: 'PROPESS', highlightTag: 'other', trueConnective: false },
  {
    id: 6,
    text: 'se',
    pos: 'PRO-REFLEXIVO',
    highlightTag: 'conn-trap',
    trueConnective: false,
    trapReasonPt: 'É pronome reflexivo ("queixar-se"), mas a lista casa com a condicional "se"!',
  },
  { id: 7, text: 'queixa', pos: 'V', highlightTag: 'other', trueConnective: false },
  { id: 8, text: 'para', pos: 'PREP / lista causal', highlightTag: 'conn-cau', trueConnective: true },
  { id: 9, text: 'ver', pos: 'V', highlightTag: 'other', trueConnective: false },
  { id: 10, text: 'se', pos: 'KS (conjunção)', highlightTag: 'conn-log', trueConnective: true },
  { id: 11, text: 'melhora', pos: 'V', highlightTag: 'other', trueConnective: false },
];

const PRODROP_TRAP_TOKENS: TokenAnnotation[] = [
  { id: 1, text: 'Cheguei', pos: 'V (1ª sg)', highlightTag: 'pro-drop', morphNote: 'sujeito oculto: eu' },
  { id: 2, text: 'cedo', pos: 'ADV', highlightTag: 'other' },
  { id: 3, text: 'ao', pos: 'PREP+ART', highlightTag: 'other' },
  { id: 4, text: 'acampamento', pos: 'N', highlightTag: 'other' },
  { id: 5, text: 'anotei', pos: 'V (1ª sg)', highlightTag: 'pro-drop', morphNote: 'sujeito oculto: eu' },
  { id: 6, text: 'os', pos: 'ART', highlightTag: 'other' },
  { id: 7, text: 'dados', pos: 'N', highlightTag: 'other' },
  { id: 8, text: 'e', pos: 'KC', highlightTag: 'other' },
  { id: 9, text: 'a gente', pos: 'LOC-PRO (1ª pl)', highlightTag: 'a-gente', morphNote: '1ª pessoa oral PT-BR' },
  { id: 10, text: 'enviou', pos: 'V', highlightTag: 'other' },
  { id: 11, text: 'tudo', pos: 'PROSUB', highlightTag: 'other' },
  { id: 12, text: 'enquanto', pos: 'KS', highlightTag: 'other' },
  { id: 13, text: 'eles', pos: 'PROPESS (3ª pl)', highlightTag: 'other-pronoun', morphNote: 'único pronome da lista' },
  { id: 14, text: 'dormiam', pos: 'V', highlightTag: 'other' },
];

const ASSIM_TRAP_TOKENS: TokenAnnotation[] = [
  { id: 1, text: 'Assim', pos: 'ADV conclusivo', highlightTag: 'conn-trap', morphNote: 'contado como temporal!' },
  { id: 2, text: 'dizemos', pos: 'V', highlightTag: 'other' },
  { id: 3, text: 'que', pos: 'KS', highlightTag: 'other' },
  { id: 4, text: 'as', pos: 'ART', highlightTag: 'other' },
  { id: 5, text: 'árvores', pos: 'N', highlightTag: 'other' },
  { id: 6, text: 'plantadas', pos: 'PCP', highlightTag: 'other' },
  { id: 7, text: 'ajudam', pos: 'V', highlightTag: 'other' },
  { id: 8, text: 'na', pos: 'PREP+ART', highlightTag: 'other' },
  { id: 9, text: 'conservação', pos: 'N', highlightTag: 'other' },
  { id: 10, text: 'Mesmo', pos: 'ADV', highlightTag: 'other' },
  { id: 11, text: 'assim', pos: 'LOC concessiva', highlightTag: 'conn-trap', morphNote: 'contado como temporal!' },
  { id: 12, text: 'a', pos: 'ART', highlightTag: 'other' },
  { id: 13, text: 'espécie', pos: 'N', highlightTag: 'other' },
  { id: 14, text: 'continua', pos: 'V', highlightTag: 'other' },
  { id: 15, text: 'interagindo', pos: 'V', highlightTag: 'other' },
];

const RARE_INFLECTION_MAP: Record<string, string> = {
  compra: 'comprara',
  pode: 'pudera',
};

const CONN_STYLE: Record<string, { label: string; badge: string }> = {
  'conn-pos': { label: 'Aditivo +', badge: 'bg-teal-100 dark:bg-teal-900/65 text-teal-900 dark:text-teal-100 border-teal-300 dark:border-teal-700' },
  'conn-neg': {
    label: 'Adversativo / Concessivo −',
    badge: 'bg-rose-100 dark:bg-rose-900/65 text-rose-900 dark:text-rose-100 border-rose-300 dark:border-rose-700',
  },
  'conn-cau': { label: 'Causal', badge: 'bg-amber-100 dark:bg-amber-900/65 text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-700' },
  'conn-log': { label: 'Lógico / Conclusivo', badge: 'bg-indigo-100 dark:bg-indigo-900/65 text-indigo-900 dark:text-indigo-100 border-indigo-300 dark:border-indigo-700' },
  'conn-tmp': { label: 'Temporal +', badge: 'bg-violet-100 dark:bg-violet-900/65 text-violet-900 dark:text-violet-100 border-violet-300 dark:border-violet-700' },
  'conn-trap': {
    label: 'Falso positivo (ignore_pos)',
    badge: 'bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-100 border-rose-400 dark:border-rose-600 border-dashed',
  },
};

function LogicOperatorsLens({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(1);
  const [ignorePos, setIgnorePos] = useState(false);
  const [fixTagsetBugs, setFixTagsetBugs] = useState(false);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const tokens = useMemo(
    () => sample.annotations.sentences.flatMap((s) => s.tokens),
    [sample]
  );

  const official = useMemo(
    () => computeLogicOperatorsStats(tokens, { ignorePos: false, fixTagsetBugs: false }),
    [tokens]
  );
  const current = useMemo(
    () => computeLogicOperatorsStats(tokens, { ignorePos, fixTagsetBugs }),
    [tokens, ignorePos, fixTagsetBugs]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSampleIdx(idx)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A ("se" reflexivo filtrado)'
                : 'Texto B (Cláusula condicional + bugs)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/55 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100">
            <input
              type="checkbox"
              checked={ignorePos}
              onChange={(e) => setIgnorePos(e.target.checked)}
              className="h-4 w-4 accent-amber-700 dark:accent-atlas-amber"
            />
            <span>Simular ignore_pos=True (como conn_ratio)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-teal-100">
            <input
              type="checkbox"
              checked={fixTagsetBugs}
              onChange={(e) => setFixTagsetBugs(e.target.checked)}
              className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
            />
            <span>Corrigir bugs de macmorpho.py (PROAJD e locuções KS)</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            logic_operators ({current.count} / {current.totalWords})
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.ratio, 4)}
          </div>
          {current.count !== official.count && (
            <div className="text-[11px] text-amber-300">
              Oficial: {formatPtNumber(official.ratio, 4)} ({official.count}/{official.totalWords})
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Falsos positivos evitados por POS
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-teal">
            {ignorePos ? 0 : current.posFiltered}
          </div>
          <div className="text-[11px] text-ink-muted">
            {current.posFiltered === 0
              ? 'Sem “se” pronominal neste texto'
              : ignorePos ? 'ignore_pos=True incluiu “se” pronome' : 'ignore_pos=False filtra “se” pronome'}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Perdidos por bugs em macmorpho.py
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
            {current.bugMissed}
          </div>
          <div className="text-[11px] text-ink-muted">
            {ignorePos ? 'Etiquetas ignoradas' : fixTagsetBugs ? 'Bugs corrigidos na simulação!' : 'PROAJD + locuções KS'}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Inspeção token a token (forma + etiqueta Mac-Morpho)
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-indigo-100 dark:bg-indigo-900/65 px-2 py-0.5 text-indigo-900 dark:text-indigo-100">Operador lógico</span>
            <span className="rounded bg-rose-100 dark:bg-rose-900/65 px-2 py-0.5 text-rose-900 dark:text-rose-100">Bug macmorpho.py</span>
            <span className="rounded bg-teal-100 dark:bg-teal-900/65 px-2 py-0.5 text-teal-900 dark:text-teal-100">Filtrado por POS</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tokens.map((tok) => {
            const isOp = tok.highlightTag === 'logic-op';
            const isBug = tok.highlightTag === 'logic-op-bug-missed';
            const isPosFilt = tok.highlightTag === 'pos-filtered';

            let cls = 'border-rule bg-paper text-ink-body';
            let badge = tok.pos ?? '';
            if (isOp) {
              cls = 'border-indigo-400 dark:border-indigo-600 bg-indigo-100 dark:bg-indigo-900/65 text-indigo-950 dark:text-indigo-100 font-semibold';
              badge = `${tok.pos} ✓`;
            } else if (isBug) {
              cls = ignorePos || fixTagsetBugs
                ? 'border-teal-500 bg-teal-100 dark:bg-teal-900/65 text-teal-950 dark:text-teal-100 font-semibold'
                : 'border-dashed border-rose-500 bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100 font-semibold';
              badge = ignorePos ? '✓ por forma' : fixTagsetBugs ? `${tok.pos} ✓ corrigido` : `${tok.pos} ✗ BUG`;
            } else if (isPosFilt) {
              cls = ignorePos
                ? 'border-dashed border-amber-500 bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-100 font-semibold'
                : 'border-teal-400 dark:border-teal-600 bg-teal-50 dark:bg-teal-950/55 text-teal-900 dark:text-teal-100';
              badge = ignorePos ? 'Falso positivo!' : `${tok.pos} filtrado ✓`;
            }

            return (
              <span
                key={tok.id}
                title={ignorePos || (isBug && fixTagsetBugs) ? badge : tok.morphNote ?? `${tok.text} (${tok.pos})`}
                className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm ${cls}`}
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px] opacity-90">{badge}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const DIALOGO_AINDA_TRAP_TOKENS: TokenAnnotation[] = [
  { id: 1, text: 'Você', pos: 'PROPESS', highlightTag: 'other' },
  { id: 2, text: 'vem', pos: 'V', highlightTag: 'other' },
  { id: 3, text: 'amanhã', pos: 'ADV', highlightTag: 'other' },
  { id: 4, text: 'perguntou', pos: 'V', highlightTag: 'other' },
  { id: 5, text: 'ela', pos: 'PROPESS', highlightTag: 'other' },
  { id: 6, text: 'Ainda', pos: 'ADV temporal', highlightTag: 'conn-trap', morphNote: 'Golden dialogo_travessao: advérbio temporal contado como adversativo por ignore_pos=True!' },
  { id: 7, text: 'não', pos: 'ADV', highlightTag: 'other' },
  { id: 8, text: 'sei', pos: 'V', highlightTag: 'other' },
  { id: 9, text: 'respondi', pos: 'V', highlightTag: 'other' },
  { id: 10, text: 'Talvez', pos: 'ADV', highlightTag: 'other' },
  { id: 11, text: 'na', pos: 'PREP+ART', highlightTag: 'other' },
  { id: 12, text: 'terça-feira', pos: 'N', highlightTag: 'other' },
  { id: 13, text: 'A', pos: 'ART', highlightTag: 'other' },
  { id: 14, text: 'editora', pos: 'N', highlightTag: 'other' },
  { id: 15, text: 'Mawson', pos: 'NPROP', highlightTag: 'other' },
  { id: 16, text: 'Williams', pos: 'NPROP', highlightTag: 'other' },
  { id: 17, text: 'ainda', pos: 'ADV temporal', highlightTag: 'conn-trap', morphNote: '2ª ocorrência temporal de "ainda" → 2/26 = 0,0769!' },
  { id: 18, text: 'espera', pos: 'V', highlightTag: 'other' },
  { id: 19, text: 'a', pos: 'ART', highlightTag: 'other' },
  { id: 20, text: 'resposta', pos: 'N', highlightTag: 'other' },
  { id: 21, text: 'Ela', pos: 'PROPESS', highlightTag: 'other' },
  { id: 22, text: 'sorriu', pos: 'V', highlightTag: 'other' },
  { id: 23, text: 'acenou', pos: 'V', highlightTag: 'other' },
  { id: 24, text: 'e', pos: 'KC', highlightTag: 'other' },
  { id: 25, text: 'foi', pos: 'V', highlightTag: 'other' },
  { id: 26, text: 'embora', pos: 'ADV', highlightTag: 'other' },
];

function LiwcPositiveLens({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [compareNegative, setCompareNegative] = useState(true);
  const [fixSubstringBug, setFixSubstringBug] = useState(false);
  const [accountForNegation, setAccountForNegation] = useState(false);
  const [divideByAllWords, setDivideByAllWords] = useState(false);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const tokens = useMemo(
    () => sample.annotations.sentences.flatMap((s) => s.tokens),
    [sample]
  );

  const official = useMemo(
    () =>
      computeLiwcPositiveStats(tokens, {
        simulateSubstringBug: true,
        accountForNegation: false,
        divideByAllWords: false,
      }),
    [tokens]
  );

  const current = useMemo(
    () =>
      computeLiwcPositiveStats(tokens, {
        simulateSubstringBug: !fixSubstringBug,
        accountForNegation,
        divideByAllWords,
      }),
    [tokens, fixSubstringBug, accountForNegation, divideByAllWords]
  );
  const barMax = Math.max(1, official.positiveRatio, official.negativeRatio, current.negativeRatio);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSampleIdx(idx)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A (Golden menino_colou · 0,429)'
                : 'Texto B (Reclamação negada · 1,750)'}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-purple-300 dark:border-purple-700 bg-purple-50/70 dark:bg-purple-950/55 px-3 py-1.5 text-xs font-semibold text-purple-950 dark:text-purple-100">
          <input
            type="checkbox"
            checked={compareNegative}
            onChange={(e) => setCompareNegative(e.target.checked)}
            className="h-4 w-4 accent-purple-700 dark:accent-atlas-purple"
          />
          <span>Comparar positive_words vs. negative_words no mesmo texto</span>
        </label>
      </div>

      {/* 3 toggles independentes para os 3 achados de liwc.py */}
      <div className="flex flex-wrap gap-2.5">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100">
          <input
            type="checkbox"
            checked={fixSubstringBug}
            onChange={(e) => setFixSubstringBug(e.target.checked)}
            className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
          />
          <AlertTriangle className="h-3.5 w-3.5 text-rose-700 dark:text-rose-300" />
          <span>Corrigir bug re.findall sem \b (usar re.fullmatch)</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-teal-100">
          <input
            type="checkbox"
            checked={accountForNegation}
            onChange={(e) => setAccountForNegation(e.target.checked)}
            className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
          />
          <span>Respeitar escopo de negação na simulação (&quot;Jamais&quot;, &quot;nada&quot;)</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/55 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100">
          <input
            type="checkbox"
            checked={divideByAllWords}
            onChange={(e) => setDivideByAllWords(e.target.checked)}
            className="h-4 w-4 accent-amber-700 dark:accent-atlas-amber"
          />
          <span>Dividir por todas as palavras (docstring) em vez de content_words</span>
        </label>
      </div>

      <div
        className={`grid grid-cols-1 gap-3 ${
          compareNegative ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            positive_words ({current.positiveHits} / {current.denominator}{' '}
            {divideByAllWords ? 'palavras' : 'content_words'})
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.positiveRatio, 4)}
          </div>
          {current.positiveRatio !== official.positiveRatio && (
            <div className="text-[11px] text-amber-300">
              Oficial (liwc.py): {formatPtNumber(official.positiveRatio, 4)}
            </div>
          )}
        </div>

        {compareNegative && (
          <div className="rounded-xl border border-purple-300 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/55 p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-purple-900 dark:text-purple-100">
              negative_words no mesmo texto ({current.negativeHits} / {current.denominator})
            </div>
            <div className="mt-1 font-code text-2xl font-bold text-purple-950 dark:text-purple-100">
              {formatPtNumber(current.negativeRatio, 4)}
            </div>
            <div className="text-[11px] text-purple-800 dark:text-purple-200">
              Saldo líquido (Pos − Neg):{' '}
              <strong>
                {formatPtNumber(current.positiveRatio - current.negativeRatio, 3)}
              </strong>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Origem dos acertos positivos
          </div>
          <div className="mt-1 font-code text-sm font-bold text-ink">
            {current.substringBugHits} extras de re.findall ·{' '}
            {current.negatedPositives} palavras sob negação
          </div>
          <div className="text-[11px] text-ink-muted">
            Golden real bone_uniforme: 0,661 pos + 0,475 neg = 1,136 (&gt;100%!)
          </div>
        </div>
      </div>

      {compareNegative && (
        <div className="rounded-xl border border-rule bg-paper p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-ink">
            <span>positive_words × negative_words (escala até {formatPtNumber(barMax * 100, 0)}%)</span>
            <span className="font-code text-ink-muted">
              Pos {formatPtNumber(current.positiveRatio * 100, 1)}% · Neg{' '}
              {formatPtNumber(current.negativeRatio * 100, 1)}%
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <div className="text-[11px] text-teal-800 dark:text-teal-200 font-semibold">
                positive_words
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-paper-muted">
                <div
                  style={{ width: `${(current.positiveRatio / barMax) * 100}%` }}
                  className="h-full rounded-full bg-atlas-teal transition-all"
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] text-purple-800 dark:text-purple-200 font-semibold">
                negative_words
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-paper-muted">
                <div
                  style={{ width: `${(current.negativeRatio / barMax) * 100}%` }}
                  className="h-full rounded-full bg-atlas-purple transition-all"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            Inspeção token a token (palavras de conteúdo filtradas em liwc.py:87)
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded bg-rose-100 dark:bg-rose-900/65 px-2 py-0.5 text-rose-900 dark:text-rose-100">
              Correspondência parcial
            </span>
            <span className="rounded bg-amber-100 dark:bg-amber-900/65 px-2 py-0.5 text-amber-900 dark:text-amber-100">
              Positivo negado
            </span>
            {compareNegative && (
              <span className="rounded bg-purple-100 dark:bg-purple-900/65 px-2 py-0.5 text-purple-900 dark:text-purple-100">
                LIWC negativo
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {tokens.map((tok) => {
            if (!tok.isContentWord) {
              return (
                <span
                  key={tok.id}
                  className="inline-flex flex-col items-center rounded-lg border border-transparent px-2 py-1 text-sm text-ink-subtle"
                >
                  <span>{tok.text}</span>
                  <span className="font-code text-[9.5px]">
                    {divideByAllWords ? `${tok.pos} (denom)` : `${tok.pos} (fora)`}
                  </span>
                </span>
              );
            }

            let cls = 'border-rule bg-paper text-ink-body';
            let badge = tok.pos ?? 'CW';

            const hits = liwcTokenHits(tok, fixSubstringBug, accountForNegation);
            const labels = [];
            if (hits.positive) labels.push(`${hits.positive} POS`);
            if (compareNegative && hits.negative) labels.push(`${hits.negative} NEG`);
            if (labels.length) badge = labels.join(' · ');

            if (tok.highlightTag === 'liwc-pos-negated') {
              cls = accountForNegation
                ? 'border-purple-400 dark:border-purple-600 bg-purple-100 dark:bg-purple-900/65 text-purple-950 dark:text-purple-100 font-semibold'
                : 'border-amber-400 dark:border-amber-600 bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-100 font-semibold';
              if (accountForNegation) badge = `negado → ${hits.negative} NEG`;
            } else if (hits.extra) {
              cls = 'border-dashed border-rose-500 bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100 font-semibold';
            } else if (hits.negative && compareNegative) {
              cls = 'border-purple-400 dark:border-purple-600 bg-purple-50 dark:bg-purple-950/55 text-purple-950 dark:text-purple-100 font-semibold';
            }

            return (
              <span
                key={tok.id}
                title={tok.morphNote ?? `${tok.text} (${tok.pos})`}
                className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm ${cls}`}
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px] opacity-90">{badge}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AdversativeConnectivesLens({ metric }: { metric: MetricRecord }) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(0);
  const [dialogoTrap, setDialogoTrap] = useState(false);
  const [filterTemporal, setFilterTemporal] = useState(false);

  const sample = metric.contrastingExamples.samples[sampleIdx];
  const tokens = useMemo(() => {
    if (dialogoTrap) return DIALOGO_AINDA_TRAP_TOKENS;
    return sample.annotations.sentences.flatMap((s) => s.tokens);
  }, [dialogoTrap, sample]);

  const official = useMemo(
    () => computeAdversativeConnectives(tokens),
    [tokens]
  );
  const current = useMemo(
    () => computeAdversativeConnectives(tokens, { filterTemporal }),
    [tokens, filterTemporal]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setDialogoTrap(false);
                setSampleIdx(idx);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                !dialogoTrap && sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0
                ? 'Texto A (Armadilha temporal "Antes")'
                : 'Texto B (Argumentativo · 5 adversativas)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-1.5 text-xs font-medium text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={dialogoTrap}
              onChange={(e) => setDialogoTrap(e.target.checked)}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <AlertTriangle className="h-3.5 w-3.5 text-rose-700 dark:text-rose-300" />
            <span>Caso real dialogo_travessao (2/26 = 0,077 via &quot;Ainda&quot;!)</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-teal-100">
            <input
              type="checkbox"
              checked={filterTemporal}
              onChange={(e) => setFilterTemporal(e.target.checked)}
              className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
            />
            <span>Filtrar falsos positivos temporais (simulação contextual)</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-[11px] uppercase tracking-wide text-stone-300">
            add_neg_conn_ratio ({current.count} / {current.totalWords})
          </div>
          <div className="mt-1 font-code text-2xl font-bold">
            {formatPtNumber(current.ratio, 4)}
          </div>
          {current.count !== official.count && (
            <div className="text-[11px] text-amber-300">
              Oficial (ignore_pos=True): {formatPtNumber(official.ratio, 4)}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Adversativas reais vs. Falsos positivos
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-rose">
            {current.trueAdversatives}{' '}
            <span className="text-xs font-normal text-ink-muted">
              reais · {filterTemporal ? 0 : current.ignorePosTraps} falsos positivos
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Esparsidade nos 12 goldens oficiais
          </div>
          <div className="mt-1 font-code text-2xl font-bold text-atlas-amber">
            9 / 12 = 75%
          </div>
          <div className="text-[11px] text-ink-muted">
            75% dos textos oficiais zeram esta coluna!
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="flex flex-wrap gap-2">
          {tokens.map((tok) => {
            const isAdv = tok.highlightTag === 'conn-add-neg';
            const isTrap = tok.highlightTag === 'conn-trap';
            let cls = 'border-rule bg-paper text-ink-body';
            let badge = tok.pos ?? '';
            if (isAdv) {
              cls =
                'border-rose-400 dark:border-rose-600 bg-rose-100 dark:bg-rose-900/65 text-rose-950 dark:text-rose-100 font-semibold';
              badge = 'adversativo ✓';
            } else if (isTrap) {
              cls = filterTemporal
                ? 'border-teal-400 dark:border-teal-600 bg-teal-50 dark:bg-teal-950/55 text-teal-900 dark:text-teal-100'
                : 'border-dashed border-amber-500 bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-100 font-semibold';
              badge = filterTemporal ? 'temporal filtrado ✓' : 'Falso positivo!';
            }
            return (
              <span
                key={tok.id}
                title={tok.morphNote ?? `${tok.text} (${tok.pos})`}
                className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 text-sm ${cls}`}
              >
                <span>{tok.text}</span>
                <span className="font-code text-[10px] opacity-90">{badge}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TokenLens({ metric }: TokenLensProps) {
  if (metric.visualization.interactivePreset === 'logic-operators-pos-bugs') {
    return <LogicOperatorsLens metric={metric} />;
  }
  if (metric.visualization.interactivePreset === 'liwc-substring-bug') {
    return <LiwcPositiveLens metric={metric} />;
  }
  if (metric.visualization.interactivePreset === 'adversative-connectives-sparsity') {
    return <AdversativeConnectivesLens metric={metric} />;
  }
  return <StandardTokenLens metric={metric} />;
}

function StandardTokenLens({ metric }: TokenLensProps) {
  const [sampleIdx, setSampleIdx] = useState<0 | 1>(
    metric.visualization.interactivePreset === 'verbal-tenses-palavras' ? 1 : 0
  );
  const [cursor, setCursor] = useState<number>(999);
  const [playing, setPlaying] = useState(false);

  // Toggles específicos dos presets
  const [treatAuxAsFunction, setTreatAuxAsFunction] = useState(false);
  const [splitContractions, setSplitContractions] = useState(false);
  const [showPolysemyTrap, setShowPolysemyTrap] = useState(false);
  const [rareInflectionTrap, setRareInflectionTrap] = useState(false);
  const [proDropDemo, setProDropDemo] = useState(false);
  const [countAGenteAndProDrop, setCountAGenteAndProDrop] = useState(false);
  const [assimTrap, setAssimTrap] = useState(false);
  const [replacePluperfectWithCompound, setReplacePluperfectWithCompound] = useState(false);

  const preset = metric.visualization.interactivePreset;
  const activeSample = metric.contrastingExamples.samples[sampleIdx];

  const tokens = useMemo(() => {
    if (preset === 'connectives-ambiguity' && showPolysemyTrap) {
      return POLYSEMY_TRAP_TOKENS;
    }
    if (preset === 'first-person-prodrop' && proDropDemo) {
      return PRODROP_TRAP_TOKENS;
    }
    if (preset === 'temporal-connectives' && assimTrap) {
      return ASSIM_TRAP_TOKENS;
    }

    const base = activeSample.annotations.sentences.flatMap((s) => s.tokens);

    if (preset === 'content-density-pos') {
      const expanded: Array<TokenAnnotation & { simulated?: boolean }> = [];
      for (const tok of base) {
        if (splitContractions && tok.pos === 'PREP+ART') {
          const low = tok.text.toLowerCase();
          const map: Record<string, [string, string]> = {
            no: ['em', 'o'],
            na: ['em', 'a'],
            nos: ['em', 'os'],
            nas: ['em', 'as'],
            do: ['de', 'o'],
            da: ['de', 'a'],
          };
          const pair = map[low] ?? ['prep', 'art'];
          expanded.push({
            ...tok,
            id: tok.id * 100 + 1,
            text: pair[0],
            pos: 'PREP',
            isContentWord: false,
            highlightTag: 'function',
            simulated: true,
          });
          expanded.push({
            ...tok,
            id: tok.id * 100 + 2,
            text: pair[1],
            pos: 'ART',
            isContentWord: false,
            highlightTag: 'function',
            simulated: true,
          });
        } else if (
          treatAuxAsFunction &&
          (tok.text.toLowerCase() === 'está' || tok.pos === 'VAUX')
        ) {
          expanded.push({
            ...tok,
            pos: 'AUX (UD)',
            isContentWord: false,
            highlightTag: 'function',
            simulated: true,
          });
        } else {
          expanded.push(tok);
        }
      }
      return expanded;
    }

    if (preset === 'simple-words-biderman' && rareInflectionTrap && sampleIdx === 0) {
      return base.map((tok) => {
        const rep = RARE_INFLECTION_MAP[tok.text.toLowerCase()];
        return rep
          ? { ...tok, text: rep, morphNote: `flexão rara · mesmo lema (${tok.lemma})` }
          : tok;
      });
    }

    if (
      preset === 'verbal-tenses-palavras' &&
      replacePluperfectWithCompound &&
      sampleIdx === 1
    ) {
      const replaced: TokenAnnotation[] = [];
      for (const tok of base) {
        if (tok.text.toLowerCase() === 'fizera') {
          replaced.push({
            ...tok,
            id: tok.id * 100 + 1,
            text: 'tinha',
            pos: 'VAUX',
            tenseMood: 'IMPF_IND',
            morphNote: 'Auxiliar → IMPF_IND (MQP apagado!)',
          });
          replaced.push({
            ...tok,
            id: tok.id * 100 + 2,
            text: 'feito',
            pos: 'PCP',
            tenseMood: undefined,
            morphNote: 'Particípio (fora das 10 regexes)',
          });
        } else {
          replaced.push(tok);
        }
      }
      return replaced;
    }

    return base;
  }, [
    activeSample,
    preset,
    showPolysemyTrap,
    proDropDemo,
    assimTrap,
    splitContractions,
    treatAuxAsFunction,
    rareInflectionTrap,
    replacePluperfectWithCompound,
    sampleIdx,
  ]);

  const effectiveCursor = Math.min(cursor, tokens.length);

  useEffect(() => {
    if (!playing) return;
    if (effectiveCursor >= tokens.length) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setCursor((c) => Math.min(c + 1, tokens.length));
    }, 240);
    return () => window.clearTimeout(timer);
  }, [playing, effectiveCursor, tokens.length]);

  const visibleSlice = tokens.slice(0, effectiveCursor);

  const verbalState = useMemo(() => {
    if (preset !== 'verbal-tenses-palavras') return null;
    return computeVerbalTimeMoodsDiversity(visibleSlice);
  }, [preset, visibleSlice]);

  const summary = useMemo(() => {
    if (preset === 'content-density-pos') {
      const content = visibleSlice.filter((t) => t.isContentWord === true).length;
      const func = visibleSlice.filter((t) => t.isContentWord === false).length;
      return {
        primaryLabel: 'Densidade de conteúdo (C / F)',
        primaryValue: formatPtNumber(func > 0 ? content / func : 0, 3),
        numeratorLabel: 'Palavras de conteúdo (C)',
        numerator: content,
        denominatorLabel: 'Palavras funcionais (F)',
        denominator: func,
      };
    }

    if (preset === 'simple-words-biderman') {
      const res = computeSimpleWordRatio(visibleSlice);
      return {
        primaryLabel: 'simple_word_ratio',
        primaryValue: formatPtNumber(res.ratio, 3),
        numeratorLabel: 'Lemas na lista Biderman',
        numerator: res.simpleCount,
        denominatorLabel: 'Total de palavras de conteúdo',
        denominator: res.totalContent,
      };
    }

    if (preset === 'first-person-prodrop') {
      const res = computeFirstPersonPronouns(visibleSlice, {
        includeAGente: countAGenteAndProDrop,
        includeProDropVerbs: countAGenteAndProDrop,
      });
      return {
        primaryLabel: countAGenteAndProDrop
          ? '1ª pessoa (com correção PT-BR)'
          : 'first_person_pronouns (oficial)',
        primaryValue: formatPtNumber(res.ratio, 3),
        numeratorLabel: countAGenteAndProDrop
          ? 'Marcadores de 1ª pessoa (eu/nós/a gente/pro-drop)'
          : 'Pronomes explícitos (eu / nós)',
        numerator: res.firstPersonCount,
        denominatorLabel: countAGenteAndProDrop
          ? 'Total de marcadores de pessoa'
          : 'Total de pronomes pessoais retos',
        denominator: res.totalMarkers,
      };
    }

    if (preset === 'temporal-connectives') {
      const conn = visibleSlice.filter(
        (t) => t.highlightTag === 'conn-tmp' || t.highlightTag === 'conn-trap'
      ).length;
      const total = visibleSlice.length;
      return {
        primaryLabel: assimTrap
          ? 'tmp_pos_conn_ratio (falso positivo de "assim")'
          : 'tmp_pos_conn_ratio',
        primaryValue: formatPtNumber(total > 0 ? conn / total : 0, 3),
        numeratorLabel: assimTrap
          ? 'Ocorrências casadas na lista (0 temporais reais!)'
          : 'Conectivos temporais positivos',
        numerator: conn,
        denominatorLabel: 'Total de palavras (W)',
        denominator: total,
      };
    }

    if (preset === 'verbal-tenses-palavras' && verbalState) {
      return {
        primaryLabel: 'verbal_time_moods_diversity (0–10)',
        primaryValue: `${verbalState.diversity} / 10`,
        numeratorLabel: 'Tempos-modos distintos acesos',
        numerator: verbalState.diversity,
        denominatorLabel: 'Verbos finitos reconhecidos',
        denominator: verbalState.finiteVerbCount,
      };
    }

    if (preset === 'connectives-ambiguity') {
      const conn = visibleSlice.filter((t) =>
        (t.highlightTag ?? '').startsWith('conn')
      ).length;
      const total = visibleSlice.length;
      const trueConn = showPolysemyTrap
        ? POLYSEMY_TRAP_TOKENS.slice(0, effectiveCursor).filter((t) => t.trueConnective).length
        : conn;
      return {
        primaryLabel: showPolysemyTrap
          ? 'conn_ratio (ignore_pos=True)'
          : 'Proporção de conectivos',
        primaryValue: formatPtNumber(total > 0 ? conn / total : 0, 3),
        numeratorLabel: showPolysemyTrap
          ? `Casamentos na lista (${trueConn} reais + ${conn - trueConn} falsos positivos)`
          : 'Conectivos detectados',
        numerator: conn,
        denominatorLabel: 'Total de palavras (W)',
        denominator: total,
      };
    }

    const total = visibleSlice.length;
    const highlighted = visibleSlice.filter((t) => t.highlightTag === 'new-type').length;
    return {
      primaryLabel: metric.audit.officialSlug,
      primaryValue: formatPtNumber(total ? highlighted / total : 0, 3),
      numeratorLabel: 'Alvos destacados',
      numerator: highlighted,
      denominatorLabel: 'Tokens inspecionados',
      denominator: total,
    };
  }, [
    visibleSlice,
    preset,
    showPolysemyTrap,
    countAGenteAndProDrop,
    assimTrap,
    verbalState,
    effectiveCursor,
    metric.audit.officialSlug,
  ]);

  const handleTogglePlay = () => {
    if (effectiveCursor >= tokens.length) {
      setCursor(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  };

  const isTrapActive = showPolysemyTrap || proDropDemo || assimTrap;

  return (
    <div className="space-y-5">
      {/* Seletor de texto + controles de reprodução */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setShowPolysemyTrap(false);
                setProDropDemo(false);
                setAssimTrap(false);
                setSampleIdx(idx);
                setCursor(999);
                setPlaying(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                !isTrapActive && sampleIdx === idx
                  ? 'bg-ink text-on-ink'
                  : 'bg-paper-muted text-ink-body hover:bg-paper-hover'
              }`}
            >
              {idx === 0 ? 'Texto A' : 'Texto B'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink bg-paper-card px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper-muted"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? 'Pausar' : 'Animar varredura'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setCursor(0);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-rule bg-paper-card px-2.5 py-1.5 text-sm text-ink-muted hover:bg-paper-muted"
            title="Reiniciar varredura"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Toggles pedagógicos de armadilhas por preset */}
      <div className="flex flex-wrap gap-3">
        {preset === 'content-density-pos' && (
          <>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rule bg-paper px-3 py-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={splitContractions}
                onChange={(e) => setSplitContractions(e.target.checked)}
                className="h-4 w-4 accent-atlas-blue"
              />
              <span>Descontrair preposição+artigo (&quot;no/na&quot; → &quot;em&quot; + &quot;o/a&quot;)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rule bg-paper px-3 py-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={treatAuxAsFunction}
                onChange={(e) => setTreatAuxAsFunction(e.target.checked)}
                className="h-4 w-4 accent-atlas-blue"
              />
              <span>Tratar a cópula “está” como funcional (AUX em UD)</span>
            </label>
          </>
        )}

        {preset === 'connectives-ambiguity' && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={showPolysemyTrap}
              onChange={(e) => {
                setShowPolysemyTrap(e.target.checked);
                setCursor(999);
                setPlaying(false);
              }}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
            <span>Testar frase ambígua com ignore_pos=True (&quot;Eu como pouco e ele se queixa...&quot;)</span>
          </label>
        )}

        {preset === 'simple-words-biderman' && sampleIdx === 0 && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={rareInflectionTrap}
              onChange={(e) => setRareInflectionTrap(e.target.checked)}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
            <span>
              Simular armadilha da lematização (flexões verbais raras: comprara / pudera)
            </span>
          </label>
        )}

        {preset === 'first-person-prodrop' && (
          <>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
              <input
                type="checkbox"
                checked={proDropDemo}
                onChange={(e) => {
                  setProDropDemo(e.target.checked);
                  setCountAGenteAndProDrop(false);
                  setCursor(999);
                  setPlaying(false);
                }}
                className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
              />
              <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
              <span>Testar relato em 1ª pessoa com sujeito oculto (pro-drop) e &quot;a gente&quot;</span>
            </label>
            {proDropDemo && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/55 px-3 py-2 text-sm text-teal-950 dark:text-teal-100">
                <input
                  type="checkbox"
                  checked={countAGenteAndProDrop}
                  onChange={(e) => setCountAGenteAndProDrop(e.target.checked)}
                  className="h-4 w-4 accent-teal-700 dark:accent-atlas-teal"
                />
                <span>Contabilizar &quot;a gente&quot; e verbos pro-drop na 1ª pessoa</span>
              </label>
            )}
          </>
        )}

        {preset === 'temporal-connectives' && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={assimTrap}
              onChange={(e) => {
                setAssimTrap(e.target.checked);
                setCursor(999);
                setPlaying(false);
              }}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
            <span>
              Testar armadilha de &quot;assim&quot; conclusivo/concessivo (caso real pau_brasil_urbano)
            </span>
          </label>
        )}

        {preset === 'verbal-tenses-palavras' && sampleIdx === 1 && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/55 px-3 py-2 text-sm text-rose-950 dark:text-rose-100">
            <input
              type="checkbox"
              checked={replacePluperfectWithCompound}
              onChange={(e) => setReplacePluperfectWithCompound(e.target.checked)}
              className="h-4 w-4 accent-rose-700 dark:accent-atlas-rose"
            />
            <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-300" />
            <span>Trocar &quot;fizera&quot; (sintético) por &quot;tinha feito&quot; (tempo composto PT-BR)</span>
          </label>
        )}
      </div>

      {/* Scrubber de progresso */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs text-ink-muted">
          <span>
            Token inspecionado: <strong>{effectiveCursor}</strong> / {tokens.length}
          </span>
          <span>Arraste para avançar ou retroceder passo a passo</span>
        </div>
        <input
          type="range"
          min={0}
          max={tokens.length}
          value={effectiveCursor}
          onChange={(e) => {
            setPlaying(false);
            setCursor(Number(e.target.value));
          }}
          aria-label="Posição da varredura de tokens"
          className="w-full accent-ink"
        />
      </div>

      {/* Painel de contadores sincronizados */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            {summary.numeratorLabel}
          </div>
          <div className="mt-1 font-code text-2xl font-semibold text-atlas-teal">
            {summary.numerator}
          </div>
        </div>
        <div className="rounded-xl border border-rule bg-paper p-3.5">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            {summary.denominatorLabel}
          </div>
          <div className="mt-1 font-code text-2xl font-semibold text-atlas-amber">
            {summary.denominator}
          </div>
        </div>
        <div className="rounded-xl border border-ink/15 bg-panel p-3.5 text-white">
          <div className="text-xs font-medium uppercase tracking-wide text-stone-300">
            {summary.primaryLabel}
          </div>
          <div className="mt-1 font-code text-2xl font-semibold">{summary.primaryValue}</div>
        </div>
      </div>

      {/* Grade interativa dos 10 tempos-modos do PALAVRAS */}
      {preset === 'verbal-tenses-palavras' && verbalState && (
        <div className="rounded-xl border border-rule bg-paper p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold uppercase tracking-wide text-ink">
              Matriz fixa dos 10 tempos-modos do parser PALAVRAS (guten_palavras.py)
            </span>
            <span className="font-code text-atlas-purple font-bold">
              {verbalState.diversity} / 10 slots acesos
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {VERBAL_TENSE_MOOD_SLOTS.map((slot) => {
              const active = verbalState.activeCodes.has(slot.code);
              return (
                <div
                  key={slot.code}
                  className={`rounded-lg border px-2.5 py-2 text-xs transition-all ${
                    active
                      ? 'border-atlas-purple bg-atlas-purple text-on-ink shadow-xs'
                      : 'border-rule bg-paper-card text-ink-subtle'
                  }`}
                >
                  <div className="text-[10px] uppercase opacity-80">{slot.moodPt}</div>
                  <div className="font-semibold leading-tight">{slot.labelPt}</div>
                  <div className="mt-0.5 font-code text-[9px] opacity-75">{slot.regexStr}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Fluxo visual de tokens */}
      <div className="rounded-xl border border-rule bg-paper-card p-4">
        <div className="flex flex-wrap gap-2">
          {tokens.map((tok, i) => {
            const seen = i < effectiveCursor;
            const isCurrent = i === effectiveCursor - 1;
            const tag = tok.highlightTag ?? '';

            let chipClass = 'bg-stone-50 dark:bg-paper text-stone-500 dark:text-ink-muted border-stone-200 dark:border-rule';
            let subLabel = tok.morphNote ?? tok.pos ?? '';

            if (seen) {
              if (preset === 'content-density-pos') {
                chipClass = tok.isContentWord
                  ? 'bg-teal-50 dark:bg-teal-950/55 text-teal-950 dark:text-teal-100 border-teal-300 dark:border-teal-700'
                  : 'bg-amber-50 dark:bg-amber-950/55 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-700';
                subLabel = tok.pos ?? '';
              } else if (preset === 'simple-words-biderman') {
                if (!tok.isContentWord) {
                  chipClass = 'bg-paper-card text-ink-subtle border-transparent';
                  subLabel = '';
                } else if (tag === 'simple') {
                  chipClass = 'bg-teal-50 dark:bg-teal-950/55 text-teal-950 dark:text-teal-100 border-teal-300 dark:border-teal-700';
                  subLabel = tok.morphNote ?? 'simples';
                } else {
                  chipClass = 'bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100 border-rose-300 dark:border-rose-700';
                  subLabel = tok.morphNote ?? 'complexa/OOV';
                }
              } else if (preset === 'first-person-prodrop') {
                if (tag === 'first-person') {
                  chipClass = 'bg-teal-100 dark:bg-teal-900/65 text-teal-950 dark:text-teal-100 border-teal-400 dark:border-teal-600 font-semibold';
                } else if (tag === 'other-pronoun') {
                  chipClass = 'bg-amber-100 dark:bg-amber-900/65 text-amber-950 dark:text-amber-100 border-amber-400 dark:border-amber-600';
                } else if (tag === 'pro-drop' || tag === 'a-gente') {
                  chipClass = countAGenteAndProDrop
                    ? 'bg-teal-50 dark:bg-teal-950/55 text-teal-950 dark:text-teal-100 border-teal-400 dark:border-teal-600 border-dashed font-semibold'
                    : 'bg-rose-50 dark:bg-rose-950/55 text-rose-950 dark:text-rose-100 border-rose-300 dark:border-rose-700 border-dashed';
                } else {
                  chipClass = 'bg-paper-card text-ink-muted border-transparent';
                  subLabel = '';
                }
              } else if (preset === 'verbal-tenses-palavras') {
                if (tok.tenseMood) {
                  chipClass = 'bg-violet-100 dark:bg-violet-900/65 text-violet-950 dark:text-violet-100 border-violet-400 dark:border-violet-600 font-semibold';
                  subLabel = tok.morphNote ?? tok.tenseMood;
                } else if (tok.pos === 'PCP' || tok.pos === 'V') {
                  chipClass = 'bg-amber-50 dark:bg-amber-950/55 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-700 border-dashed';
                } else {
                  chipClass = 'bg-paper-card text-ink-muted border-transparent';
                  subLabel = '';
                }
              } else if (preset === 'connectives-ambiguity' || preset === 'temporal-connectives') {
                if (tag in CONN_STYLE) {
                  chipClass = CONN_STYLE[tag].badge;
                  subLabel = tok.morphNote ?? CONN_STYLE[tag].label;
                } else {
                  chipClass = 'bg-paper-card text-ink border-rule';
                  subLabel = tok.pos ?? '';
                }
              } else {
                chipClass =
                  tag === 'new-type'
                    ? 'bg-amber-50 dark:bg-amber-950/55 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-700'
                    : 'bg-stone-100 dark:bg-paper-muted text-stone-700 dark:text-ink-body border-stone-300 dark:border-rule';
              }
            }

            return (
              <span
                key={`${tok.id}-${i}`}
                title={'trapReasonPt' in tok ? (tok.trapReasonPt as string) : subLabel}
                className={`inline-flex flex-col items-center rounded-lg border px-2.5 py-1 transition-all duration-200 ${chipClass} ${
                  !seen ? 'opacity-35' : 'opacity-100'
                } ${isCurrent ? 'ring-2 ring-ink ring-offset-1 dark:ring-offset-paper-card' : ''}`}
              >
                <span className="text-sm font-medium leading-tight">{tok.text}</span>
                {subLabel && (
                  <span className="mt-0.5 font-code text-[10px] leading-none opacity-80">
                    {subLabel}
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {showPolysemyTrap && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/55 p-3 text-sm text-rose-950 dark:text-rose-100">
            <strong>Diagnóstico da armadilha:</strong> apenas <strong>3</strong> ocorrências são
            conectivos/preposições reais, mas <code>ignore_pos=True</code> conta <strong>5</strong>{' '}
            (0,455), incluindo o verbo <code>como</code> e o pronome reflexivo <code>se</code>!
          </div>
        )}

        {rareInflectionTrap && sampleIdx === 0 && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/55 p-3 text-sm text-rose-950 dark:text-rose-100">
            <strong>Armadilha da lematização (`aic.py:50-52`):</strong> mesmo trocando verbos
            cotidianos por formas raras (<em>comprara, pudera</em>), os
            lemas no DELAF continuam idênticos e <code>simple_word_ratio</code> permanece cravado em{' '}
            <strong>0,917</strong>!
          </div>
        )}

        {proDropDemo && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/55 p-3 text-sm text-rose-950 dark:text-rose-100">
            <strong>Diagnóstico do português brasileiro:</strong> o relato inteiro está em 1ª pessoa
            (<em>Cheguei, anotei, a gente enviou</em>), mas sem <code>eu</code> ou <code>nós</code>{' '}
            explícitos, o NILC-Metrix retorna <strong>0,000</strong> (<code>0 / 1</code> porque só
            detecta <em>eles</em>)!
          </div>
        )}

        {assimTrap && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/55 p-3 text-sm text-rose-950 dark:text-rose-100">
            <strong>Armadilha de &quot;assim&quot; (`connectives.py:277`):</strong> nenhuma das duas
            ocorrências tem valor temporal (a primeira é conclusiva, a segunda é concessiva), mas
            ambas são contadas pela lista estática <code>temporal_pos</code>!
          </div>
        )}
      </div>
    </div>
  );
}
