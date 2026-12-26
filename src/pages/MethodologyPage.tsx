import { BookOpen, Code2, Database, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import { catalog } from '../content/catalog';
import { formatPtNumber } from '../engine/formatters';
import { CONNECTIVES_SOURCE } from '../engine/connectivesEngine';
import { LIVE_METRIC_IDS } from '../engine/liveTextAnalyzer';

export function MethodologyPage() {
  return (
    <div className="space-y-10">
      <header className="space-y-3 border-b border-rule pb-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-atlas-teal">
          <ShieldCheck className="h-3.5 w-3.5" />
          Protocolo de Fidelidade Técnica &amp; Reprodutibilidade
        </div>
        <h1 className="font-editorial text-3xl font-bold text-ink sm:text-4xl">
          Metodologia, Auditoria de Código e Escalabilidade
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          Este site foi arquitetado para impedir definições improvisadas: todas as fórmulas,
          constantes, slugs oficiais e peculiaridades de implementação foram auditados diretamente
          no repositório <code className="font-code">{catalog.generatedFrom.repository}</code>{' '}
          (commit pinado{' '}
          <code className="font-code">{catalog.generatedFrom.commitSha.slice(0, 12)}</code>).
        </p>
      </header>

      {/* Arquitetura em 2 estágios */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-rule bg-paper-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-atlas-teal">
            <Database className="h-5 w-5" />
            <h2 className="font-editorial text-xl font-bold text-ink">
              Estágio 1 — Pipeline Offline em Python
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-body">
            Os scripts em <code className="font-code">pipeline/scripts/</code> extraem o manifesto
            completo das <strong>200 métricas</strong> de{' '}
            <code className="font-code">templates/metrixdoc.html</code>, verificam a existência de
            cada classe Python referenciada em <code className="font-code">repoRef</code>,
            congelam os <strong>12 golden snapshots oficiais</strong> de{' '}
            <code className="font-code">tests/goldens/</code> e compilam o pacote tipado{' '}
            <code className="font-code">src/content/generated/catalog.json</code> usando o próprio
            divisor silábico <code className="font-code">{catalog.generatedFrom.syllabifierUsed}</code>.
          </p>
        </div>

        <div className="rounded-2xl border border-rule bg-paper-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-atlas-blue">
            <Layers className="h-5 w-5" />
            <h2 className="font-editorial text-xl font-bold text-ink">
              Estágio 2 — SPA Estática + Motor Didático TS
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-body">
            A interface React + TypeScript valida o catálogo contra um schema{' '}
            <code className="font-code">Zod</code> estrito em build/testes e executa cálculos
            interativos em tempo real no navegador via <code className="font-code">src/engine/</code>{' '}
            (validados por testes unitários Vitest contra os valores oficiais), permitindo
            hospedagem estática gratuita em GitHub Pages ou Vercel.
          </p>
        </div>
      </section>

      {/* Motor de texto livre 100% client-side (13 métricas) */}
      <section className="rounded-2xl border border-rule bg-paper-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-atlas-teal" />
          <h2 className="font-editorial text-2xl font-bold text-ink">
            Análise de Texto Próprio 100% Client-Side ({LIVE_METRIC_IDS.length} Métricas)
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-ink-body">
          O Atlas calcula <strong>{LIVE_METRIC_IDS.length} métricas</strong> de texto livre no
          navegador. São <strong>9 métricas de superfície</strong>{' '}
          (tokenização PT-BR, silabificador <code className="font-code">CECISyllableSeparator</code>{' '}
          portado de <code className="font-code">ceci.py</code> e lista fixa de 10 pronomes), o índice Dale-Chall adaptado e{' '}
          <strong>3 métricas de conectivos</strong> alimentadas pela tabela oficial de{' '}
          <strong>{CONNECTIVES_SOURCE.count} expressões</strong> ({CONNECTIVES_SOURCE.multiwordCount}{' '}
          multipalavra) extraída de <code className="font-code">{CONNECTIVES_SOURCE.dumpPath}</code>{' '}
          com <code className="font-code">ignore_pos=True</code>.
        </p>
        <p className="text-sm leading-relaxed text-ink-body">
          Para Dale-Chall, o Atlas consulta uma lista estática de 62.943 formas cujo lema no DELAF
          pertence ao vocabulário de Biderman. A seleção usa o primeiro registro retornado por forma,
          sem filtro gramatical. Formas ausentes contam como não familiares.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs text-ink-body">
          <div className="rounded-xl border border-rule-soft bg-paper p-4 space-y-1">
            <div className="font-bold text-ink">Paridade empírica nos 12 Golden Snapshots</div>
            <p className="text-ink-muted leading-relaxed">
              Em <strong>8 dos 12 textos oficiais</strong>, a diferença absoluta entre o Atlas e o
              NILC-Metrix ficou abaixo de 0,00005 em cada uma das 13 métricas. Nos outros quatro,
              houve diferenças na contagem de palavras ou na divisão em sentenças.
            </p>
            <p className="text-ink-muted leading-relaxed">
              Em <code className="font-code">nobel_circadiano</code>, o Atlas iniciou uma nova
              sentença entre “W.” e “Young”. A proporção de sentenças longas foi de 2/5 (0,400)
              no Atlas e 3/4 (0,750) no NILC-Metrix. Em{' '}
              <code className="font-code">memorias_postumas_cap1</code>, a quebra após as
              reticências em “dramatica... Um solteirão” levou o Atlas a contar 84 sentenças.
              A referência registra 83.
            </p>
            <p className="text-ink-muted leading-relaxed">
              O Atlas contou 723 palavras em <code className="font-code">alienista_enredo</code>{' '}
              e 109 em <code className="font-code">pau_brasil</code>. O NILC-Metrix registrou
              725 e 110, respectivamente.
            </p>
          </div>
          <div className="rounded-xl border border-rule-soft bg-paper p-4 space-y-1">
            <div className="font-bold text-ink">Compatibilização de Licença (GNU AGPL-3.0)</div>
            <p className="text-ink-muted leading-relaxed">
              Por incorporar o porte de <code className="font-code">ceci.py</code> (Martins et al.,
              1998; Cunha, 2014) e a tabela <code className="font-code">connectives</code> extraída
              de <code className="font-code">nilc-nlp/nilcmetrix</code>, o repositório adota a
              licença <strong>GNU AGPL-3.0</strong> com atribuição integral aos autores originais.
            </p>
          </div>
        </div>
      </section>

      {/* Achados críticos da auditoria do código-fonte */}
      <section className="rounded-2xl border border-rule bg-paper-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-atlas-rose" />
          <h2 className="font-editorial text-2xl font-bold text-ink">
            Achados reais revelados pela auditoria do código-fonte
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              title: 'ttr implementa MATTR (w = 100), não V / N puro',
              ref: 'text_metrics/metrics/tokens.py:187-195 · resource_pool.py:567-602',
              detail:
                'Embora a docstring e metrixdoc.html ainda descrevam types / tokens, o código ativo chama rp.mattr(tokens, w=100). Para textos ≤ 100 palavras coincide com V/N; acima disso, aplica janela deslizante.',
            },
            {
              title: 'dep_distance calcula média da SOMA por sentença (não MDD)',
              ref: 'text_metrics/metrics/syntax.py:240-255',
              detail:
                'O código soma |address - head| de todos os arcos não-raiz/não-pontuação em cada sentença e tira a média entre sentenças — por isso textos longos superam 50 pontos.',
            },
            {
              title: 'conn_ratio realiza busca lexical com ignore_pos=True',
              ref: 'text_metrics/metrics/connectives.py:152-159',
              detail:
                'A busca por lista ignora classes gramaticais, causando falsos positivos em palavras polissêmicas como "como" (verbo) e "se" (pronome reflexivo).',
            },
            {
              title: 'adj_arg_ovl compara forma minúscula exata sem lematização',
              ref: 'text_metrics/metrics/coref.py:48-75, 100-108',
              detail:
                'Compara w1.lower() == w2.lower() em substantivos/pronomes e conta todos os pares coincidentes (podendo superar 1,0). "criança" e "crianças" não casam.',
            },
            {
              title: 'content_density divide conteúdo por funcionais (C / F)',
              ref: 'text_metrics/metrics/sem.py:81-94',
              detail:
                'Não é proporção sobre o total (essa é content_words), mas sim razão C/F sobre tokens do nlpnet sem descontração de preposição+artigo.',
            },
            {
              title: 'concretude_mean exclui OOV — mas cw_freq_brwac atribui 0,0 no denominador!',
              ref: 'text_metrics/metrics/guten.py:81-92 vs. resource_pool.py:517',
              detail:
                'Duas políticas opostas de OOV no mesmo toolkit: concretude_mean ignora termos ausentes do léxico, enquanto cw_freq_brwac penaliza OOV (ou erros de POS em palavra_TAG) com 0,0 na média Zipf.',
            },
            {
              title: 'content_words_ambiguity apresenta paradoxo inverso da polissemia',
              ref: 'text_metrics/metrics/guten.py:3517-3586',
              detail:
                'Pela Lei de Zipf do significado, palavras cotidianas e verbos leves (ser=12, pegar=17) têm dezenas de synsets no TeP 2.0, enquanto termos científicos raros são monossêmicos (nobel_circadiano: 2,27 vs. macacos_rapel: 5,28).',
            },
            {
              title: 'first_person_pronouns é cego a sujeito nulo (pro-drop) e "a gente"',
              ref: 'text_metrics/metrics/aic.py:82-173',
              detail:
                'Busca apenas os tokens literais "eu" e "nós" sobre os 10 pronomes pessoais retos, devolvendo 0,0 mesmo em relatos cheios de verbos na 1ª pessoa sem pronome explícito.',
            },
            {
              title: 'Fronteira de reprodutibilidade: 152 métricas open-source vs. 48 dependentes do PALAVRAS',
              ref: 'text_metrics/metrics/guten_palavras.py:3318-3405 (verbal_time_moods_diversity)',
              detail:
                'As 27 métricas de aic_palavras.py, as 20 de guten_palavras.py e words_before_main_verb de constituents.py exigem o PALAVRAS e ficam ausentes dos 12 golden snapshots open-source. Nota sobre goldens: há um 13º JSON em tests/goldens/ (juridico_abstrato.json), mas sem texto-fonte correspondente em tests/inputs/; por reprodutibilidade, o atlas congela apenas os 12 pares texto+golden completos.',
            },
            {
              title: 'honore (HoroneStatistic) usa log10(N) e salto não-monotônico divisor = 0,1 em V1 = V',
              ref: 'text_metrics/metrics/tokens.py:250-307',
              detail:
                'Quando 100% das palavras são hapax (V1 == V), o código troca divisor = 0 por 0.1 para evitar divisão por zero, derrubando R para o patamar de V1/V = 0,90 (em menino_colou: 1079,18 vs. 1187,10 com 1 repetição em 12 palavras, V=11 e V1=10).',
            },
            {
              title: 'frazier implementa agregação max-trigram (Roark et al., 2007), não média por palavra',
              ref: 'text_metrics/metrics/syntax.py:102-192 · lxparser.py:117',
              detail:
                'Cada folha sobe enquanto for filho 0 (+1,5 para nós S, +1 nos demais) e o escore da sentença é a maior soma de 3 palavras consecutivas (trigrama pico), não a média global da sentença.',
            },
            {
              title: 'adj_stem_ovl chama lematizador DELAF sem POS (não radicalizador) e divide por S − 1',
              ref: 'text_metrics/metrics/coref.py:213-267 · resource_pool.py:403-427',
              detail:
                'Apesar da docstring mencionar radicais e divisão por S, o código invoca stemmer.get_lemma(token[0]) sem etiqueta gramatical sobre palavras de conteúdo e divide pelo número de pares adjacentes (S − 1).',
            },
            {
              title: 'lsa_givenness_mean concatena tokens anteriores em vez de projeção ortogonal SVD',
              ref: 'text_metrics/metrics/lsa.py:259-302',
              detail:
                'Difere da formulação clássica de Hempelmann et al. (2005): junta tokens[:i] num único vetor acumulado e mede o cosseno com S_i, amplificando a convergência em textos longos.',
            },
            {
              title: 'logic_operators usa ignore_pos=False, mas possui 3 bugs reais em macmorpho.py',
              ref: 'text_metrics/metrics/logic_ops.py:24-67 · tools/tag/macmorpho.py:91-115',
              detail:
                'Filtra bem falsos positivos como "se" reflexivo, mas perde "nenhum"/PROADJ pelo typo "PROAJD" (L97), falha em locuções multipalavra marcadas todas como KS ("a menos que", L106) e contém placeholder inativo "fosse...fosse"/"??" (L112).',
            },
            {
              title: 'min_cw_freq_brwac amplifica a penalidade OOV = 0 no operador mínimo',
              ref: 'text_metrics/metrics/freq.py:163-173 · resource_pool.py:517',
              detail:
                'Como OOV entra como 0,0 antes de min(f), um único nome científico (Paubrasilia), sigla ou erro de digitação zera o mínimo da sentença inteira (pau_brasil: 0,927 vs. média 3,817).',
            },
            {
              title: 'cross_entropy (KenLM 3-gram) divide log10P pelo número de caracteres, não tokens',
              ref: 'text_metrics/metrics/syntax.py:258-282 · tools/lm.py:50-72',
              detail:
                'A linha -1/len(sent) * lm.score(sent) usa len(sent) sobre a string limpa (caracteres com espaços), além de apagar trechos entre parênteses (.*?) e caracteres fora de Latin-1.',
            },
            {
              title: 'positive_words / negative_words têm bug de substring (re.findall sem \\b) e já filtram content_words',
              ref: 'text_metrics/metrics/liwc.py:26-135 · tools/liwc.py:5-22',
              detail:
                'Contrariando a docstring, o código já filtra content_words (sem guarda de divisão por zero), comenta re.fullmatch e usa re.findall(r, "w1|w2|...") — fazendo menino_colou pontuar 0,429 positivo e bone_uniforme somar 1,136 (>100%)!',
            },
            {
              title: 'anaphoric_refs não deduplica substantivos repetidos na janela de 5 sentenças',
              ref: 'text_metrics/metrics/anaphoras.py:26-123, 267-318',
              detail:
                'Identifica pronomes via 26 regexes (sem POS) e acumula substantivos compatíveis no DELAF com candidates.extend(), multiplicando referentes repetidos entre frases (17/3 = 5,667 vs. 14/3 = 4,667 deduplicado).',
            },
            {
              title: 'long_sentence_ratio (VeryLongSentencesRate) usa cortes 11,763 / 13,027 / 15,908 sobre inteiros',
              ref: 'text_metrics/metrics/guten.py:3308-3375',
              detail:
                'Apesar do slug, mede "Sentenças Muito Longas" (> 15 palavras), criando duas faixas intermediárias de apenas 2 palavras (12–13 e 14–15), efeito precipício em 15→16 e saturação em 1,000 em 5/12 goldens.',
            },
            {
              title: 'sentence_length_standard_deviation usa np.std (ddof=0) e gunning_fox mantém corte inglês ≥ 3 sílabas',
              ref: 'text_metrics/metrics/guten.py:3471-3515, 5155-5201',
              detail:
                'np.std divide por S (retornando 0,0 em 1 frase e divergindo de R/pandas/Excel em textos curtos); já gunning_fox (typo oficial) atribui 18,13 pontos a menino_colou por não adaptar o limiar silábico ao português.',
            },
            {
              title: 'add_neg_conn_ratio tem esparsidade de 75% nos goldens e falsos positivos de "antes"/"ainda"',
              ref: 'text_metrics/metrics/connectives.py:216-265',
              detail:
                '9 de 12 goldens oficiais valem 0,0000; o maior valor (dialogo_travessao = 0,0769) não contém "mas" nem "porém" — vem de 2 ocorrências temporais de "ainda" capturadas por ignore_pos=True.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-rule-soft bg-paper p-4 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-ink">{item.title}</h3>
              <div className="font-code text-[11px] text-atlas-teal">{item.ref}</div>
              <p className="text-xs leading-relaxed text-ink-muted">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Como expandir das 34 para as 200 métricas sem tocar em React */}
      <section className="rounded-2xl border border-rule bg-panel p-6 text-white space-y-3">
        <h2 className="font-editorial text-2xl font-bold">
          Como adicionar novas métricas (expansão declarativa — zero código de interface)
        </h2>
        <p className="text-sm text-stone-300">
          Para cadastrar qualquer uma das outras {catalog.generatedFrom.totalDocumentedMetrics - catalog.metrics.length}{' '}
          métricas oficiais (ex.:{' '}
          <code className="font-code text-teal-300">subordinate_clauses</code>,{' '}
          <code className="font-code text-teal-300">familiaridade_mean</code>,{' '}
          <code className="font-code text-teal-300">abstract_nouns_ratio</code>):
        </p>
        <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 font-code text-xs text-teal-200">
{`# 1. Gera definition.yaml pré-preenchido a partir do manifesto oficial de 200 métricas
python3 pipeline/scripts/scaffold_metric.py subordinate_clauses

# 2. Edita o contrato pedagógico de 5 blocos em content/metrics/subordinate_clauses/definition.yaml
# 3. Recompila o catálogo validando código-fonte e schema Zod
npm run pipeline:build && npm run test`}
        </pre>
      </section>

      {/* Tabela completa dos 12 Golden Snapshots */}
      <section className="rounded-2xl border border-rule bg-paper-card p-6 space-y-4">
        <h2 className="font-editorial text-2xl font-bold text-ink">
          Os 12 Golden Snapshots Oficiais do NILC-Metrix
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-rule text-ink-muted">
                <th className="py-2 pr-3 font-semibold">Fixture</th>
                <th className="py-2 pr-3 font-semibold text-right">W</th>
                <th className="py-2 pr-3 font-semibold text-right">flesch</th>
                <th className="py-2 pr-3 font-semibold text-right">ttr</th>
                <th className="py-2 pr-3 font-semibold text-right">brunet</th>
                <th className="py-2 pr-3 font-semibold text-right">dep_dist</th>
                <th className="py-2 pr-3 font-semibold text-right">yngve</th>
                <th className="py-2 pr-3 font-semibold text-right">lsa_adj</th>
                <th className="py-2 font-semibold text-right">concret.</th>
              </tr>
            </thead>
            <tbody>
              {catalog.goldenSnapshots.map((s) => (
                <tr key={s.id} className="border-b border-paper-muted last:border-0">
                  <td className="py-2 pr-3 font-medium text-ink">
                    {s.titlePt}{' '}
                    <span className="font-code text-[10px] text-ink-muted">({s.id})</span>
                  </td>
                  <td className="py-2 pr-3 text-right font-code">{s.wordCount}</td>
                  <td className="py-2 pr-3 text-right font-code">
                    {formatPtNumber(s.metrics.flesch, 1)}
                  </td>
                  <td className="py-2 pr-3 text-right font-code">
                    {formatPtNumber(s.metrics.ttr, 3)}
                  </td>
                  <td className="py-2 pr-3 text-right font-code">
                    {formatPtNumber(s.metrics.brunet, 2)}
                  </td>
                  <td className="py-2 pr-3 text-right font-code">
                    {formatPtNumber(s.metrics.dep_distance, 1)}
                  </td>
                  <td className="py-2 pr-3 text-right font-code">
                    {formatPtNumber(s.metrics.yngve, 2)}
                  </td>
                  <td className="py-2 pr-3 text-right font-code">
                    {formatPtNumber(s.metrics.lsa_adj_mean, 3)}
                  </td>
                  <td className="py-2 text-right font-code">
                    {formatPtNumber(s.metrics.concretude_mean, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Referências Bibliográficas */}
      <section className="rounded-2xl border border-rule bg-paper-card p-6 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-atlas-teal" />
          <h2 className="font-editorial text-2xl font-bold text-ink">
            Referências Fundamentais
          </h2>
        </div>
        <ul className="space-y-2 text-xs leading-relaxed text-ink-body">
          <li>
            <strong>Leal, S. E., Duran, M. S., Scarton, C. E., Hartmann, N. S., &amp; Aluísio, S. M. (2023).</strong>{' '}
            NILC-Metrix: assessing the complexity of written and spoken language in Brazilian
            Portuguese. <em>Language Resources and Evaluation</em>, 57, 1375–1412.
          </li>
          <li>
            <strong>Martins, T. B. F., Ghiraldelo, C. M., Nunes, M. G. V., &amp; Oliveira Jr., O. N. (1996).</strong>{' '}
            Readability formulas applied to textbooks in Brazilian Portuguese. <em>Notas do ICMSC-USP</em>,
            nº 28.
          </li>
          <li>
            <strong>Scarton, C. E., &amp; Aluísio, S. M. (2010).</strong> Análise da inteligibilidade
            de textos via ferramentas de Processamento de Língua Natural: adaptando as métricas do
            Coh-Metrix para o Português. <em>Linguamática</em>, 2(1), 45–61.
          </li>
          <li>
            <strong>Cunha, A. L. V. da (2015).</strong> <em>Coh-Metrix-Dementia: análise automática
            de distúrbios de linguagem nas demências utilizando processamento de línguas naturais</em>.
            Dissertação de Mestrado, ICMC-USP.
          </li>
          <li>
            <strong>Santos, L. B. dos, Duran, M. S., Hartmann, N. S., Candido Jr., A., Paetzold, G. H., &amp; Aluísio, S. M. (2017).</strong>{' '}
            A lightweight regression method to infer psycholinguistic properties for Brazilian
            Portuguese. <em>TSD 2017</em>, Springer.
          </li>
          <li>
            <strong>Gibson, E. (2000).</strong> The Dependency Locality Theory: A distance-based
            theory of linguistic complexity. <em>Image, Language, Brain</em>, MIT Press.
          </li>
          <li>
            <strong>Yngve, V. H. (1960).</strong> A model and an hypothesis for language structure.{' '}
            <em>Proceedings of the American Philosophical Society</em>, 104(5), 444–466.
          </li>
          <li>
            <strong>Covington, M. A., &amp; McFall, J. D. (2010).</strong> Cutting the Gordian knot:
            The moving-average type-token ratio (MATTR). <em>Journal of Quantitative Linguistics</em>,
            17(2), 94–100.
          </li>
        </ul>
      </section>
    </div>
  );
}
