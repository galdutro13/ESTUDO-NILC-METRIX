import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { catalog, getMetricById } from '../src/content/catalog';
import { VisualizerRegistry } from '../src/visualizers/VisualizerRegistry';
import { LIVE_METRIC_IDS, isLiveAnalyzableMetric } from '../src/engine/liveTextAnalyzer';

describe('Registro das 6 Famílias Visuais Reutilizáveis', () => {
  it('renderiza sem erros todas as 34 métricas publicadas pelo VisualizerRegistry', () => {
    expect(catalog.metrics).toHaveLength(34);
    for (const metric of catalog.metrics) {
      const { unmount } = render(<VisualizerRegistry metric={metric} />);
      expect(document.body.textContent?.length).toBeGreaterThan(20);
      unmount();
    }
  });

  it('reage à armadilha do jargão curto no FormulaLab de Flesch', () => {
    const flesch = getMetricById('flesch')!;
    render(<VisualizerRegistry metric={flesch} />);
    fireEvent.click(screen.getByRole('button', { name: 'Carregar Texto A' }));
    expect(screen.getByText('71')).toBeInTheDocument();
    expect(screen.getAllByText('88,52').length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole('button', { name: 'Carregar Texto B' }));
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getAllByText('-100,90').length).toBeGreaterThanOrEqual(2);
    const trapBtn = screen.getByRole('button', { name: /Armadilha: Jargão curto/i });
    fireEvent.click(trapBtn);
    expect(screen.getByDisplayValue(/O réu tem dolo/i)).toBeInTheDocument();
  });

  it('simula erro de PP-attachment no SyntaxTreeExplorer de dep_distance', () => {
    const dep = getMetricById('dep_distance')!;
    render(<VisualizerRegistry metric={dep} />);
    expect(screen.getByText('44,00')).toBeInTheDocument();
    const toggle = screen.getByRole('checkbox', {
      name: /Simular erro de anexo preposicional/i,
    });
    fireEvent.click(toggle);
    expect(screen.getByText('41,00')).toBeInTheDocument();
  });

  it('zera arcos literais ao ativar sinônimos no CohesionArcViewer de adj_arg_ovl', () => {
    const coh = getMetricById('adj_arg_ovl')!;
    render(<VisualizerRegistry metric={coh} />);
    expect(screen.getByText('1,667')).toBeInTheDocument();
    expect(screen.getByText(/Argumentos .*: 5/)).toBeInTheDocument();
    const toggle = screen.getByRole('checkbox', {
      name: /Simular substituição por sinônimos/i,
    });
    fireEvent.click(toggle);
    expect(screen.getByText('0,000')).toBeInTheDocument();
    expect(screen.getByText('líquido').parentElement?.textContent).toContain('Olíquidodomanancial');
  });

  it('recalcula concretude_mean ao imputar OOV no LexiconProfileBar', () => {
    const conc = getMetricById('concretude_mean')!;
    render(<VisualizerRegistry metric={conc} />);
    expect(screen.getByText('2,892')).toBeInTheDocument();
    const toggle = screen.getByRole('checkbox', {
      name: /Incluir palavras OOV imputadas/i,
    });
    fireEvent.click(toggle);
    expect(screen.getByText('2,722')).toBeInTheDocument();
    expect(screen.getByText('Termos OOV imputados')).toBeInTheDocument();
  });

  it('conta outra vez como um conectivo e duas palavras na varredura', () => {
    const metric = getMetricById('tmp_pos_conn_ratio')!;
    const sample = metric.contrastingExamples.samples[1];
    expect(sample.oracleScore).toBeCloseTo(6 / 31, 5);
    render(<VisualizerRegistry metric={metric} />);
    fireEvent.click(screen.getByRole('button', { name: 'Texto B' }));
    expect(screen.getByText('0,194')).toBeInTheDocument();
    const cursor = screen.getByRole('slider');
    fireEvent.change(cursor, { target: { value: '17' } });
    expect(screen.getByText('0,118')).toBeInTheDocument();
    fireEvent.change(cursor, { target: { value: '18' } });
    expect(screen.getByText('0,167')).toBeInTheDocument();
    fireEvent.change(cursor, { target: { value: '19' } });
    expect(screen.getByText('0,211')).toBeInTheDocument();
  });

  it('inclui o advérbio ainda nas sete ocorrências do Texto B de conn_ratio', () => {
    const metric = getMetricById('conn_ratio')!;
    expect(metric.contrastingExamples.samples[1].oracleScore).toBeCloseTo(7 / 36, 5);
    render(<VisualizerRegistry metric={metric} />);
    fireEvent.click(screen.getByRole('button', { name: 'Texto B' }));
    expect(screen.getByText('0,194')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Usar Exemplo B' }));
    expect(screen.getByTestId('live-sandbox-conn_ratio')).toHaveTextContent('conn_ratio ao vivo: 0,194');
  });

  it('testa armadilhas interativas da Onda 1 (pro-drop, OOV=0 no BrWaC, verbos leves TeP, PALAVRAS e LX-Parser)', () => {
    // 1. first_person_pronouns pro-drop + a gente
    const fp = getMetricById('first_person_pronouns')!;
    const r1 = render(<VisualizerRegistry metric={fp} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /sujeito oculto/i }));
    expect(screen.getAllByText('0,000').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Contabilizar "a gente"/i }));
    expect(screen.getAllByText('0,750').length).toBeGreaterThan(0);
    r1.unmount();

    // 2. cw_freq_brwac OOV=0 vs excluir OOV
    const brwac = getMetricById('cw_freq_brwac')!;
    const r2 = render(<VisualizerRegistry metric={brwac} />);
    expect(screen.getAllByText('2,574').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Excluir OOV do denominador/i }));
    expect(screen.getAllByText('3,042').length).toBeGreaterThan(0);
    r2.unmount();

    // 3. content_words_ambiguity: remover verbos leves (dar/fazer/passar/pegar) reduz polissemia média
    const amb = getMetricById('content_words_ambiguity')!;
    const r3 = render(<VisualizerRegistry metric={amb} />);
    expect(screen.getByText(/^8,53 sentidos$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Remover verbos leves/i }));
    expect(screen.queryByText(/^8,53 sentidos$/)).not.toBeInTheDocument();
    expect(screen.getByText(/Δ vs\. oficial:/i)).toBeInTheDocument();
    r3.unmount();

    // 4. mean_noun_phrase: erro oficial do LX-Parser ("Jeffrey C. Hall")
    const mnp = getMetricById('mean_noun_phrase')!;
    const r4 = render(<VisualizerRegistry metric={mnp} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /Jeffrey C\. Hall/i }));
    expect(screen.getByText(/Obtido pelo LX-Parser/i)).toBeInTheDocument();
    expect(screen.getByText(/Recontagem humana .*10,17/)).toBeInTheDocument();
    expect(screen.getByText('7,39583')).toBeInTheDocument();
    expect(screen.getByText('7,23')).toBeInTheDocument();
    r4.unmount();

    // 5. verbal_time_moods_diversity tempo composto apaga slot MQP_IND (6/10 -> 5/10)
    const vtm = getMetricById('verbal_time_moods_diversity')!;
    const r5 = render(<VisualizerRegistry metric={vtm} />);
    expect(screen.getAllByText('6 / 10').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Trocar "fizera"/i }));
    expect(screen.getAllByText('5 / 10').length).toBeGreaterThan(0);
    r5.unmount();
  });

  it('testa os 8 novos laboratórios dialéticos da Onda 2', () => {
    // 1. honore: salto descontínuo em menino_colou (divisor=0.1)
    const hon = getMetricById('honore')!;
    const h1 = render(<VisualizerRegistry metric={hon} />);
    fireEvent.click(screen.getByRole('button', { name: /10\/11 hapax/i }));
    expect(screen.getByText('1.187,10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Golden menino_colou/i }));
    expect(screen.getByText(/1\.079,18/)).toBeInTheDocument();
    h1.unmount();

    // 2. dalechall_adapted: duelo jargão curto vs palavras longas familiares
    const dc = getMetricById('dalechall_adapted')!;
    const h2 = render(<VisualizerRegistry metric={dc} />);
    expect(screen.getByText(/125,09/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Palavras longas familiares/i }));
    expect(screen.getByText(/42,32/)).toBeInTheDocument();
    const editor = screen.getByLabelText(/teste ao vivo de dalechall_adapted/i);
    fireEvent.change(editor, { target: { value: 'Casa. Dolo.' } });
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(screen.getByText('11,581')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /limite de 5%/i }));
    expect(screen.getByText('1 de 20')).toBeInTheDocument();
    expect(screen.getByText(/não há acréscimo/i)).toBeInTheDocument();
    h2.unmount();

    // 3. frazier: alternância Frazier max-trigram vs Yngve na mesma árvore
    const fr = getMetricById('frazier')!;
    const h3 = render(<VisualizerRegistry metric={fr} />);
    expect(screen.getAllByText(/7,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Yngve \(top-down na mesma árvore\)/i }));
    expect(screen.getByText(/Pesos top-down:/i)).toBeInTheDocument();
    h3.unmount();

    // 4. adj_stem_ovl: forma exata (0,000) vs lema DELAF (1,500)
    const st = getMetricById('adj_stem_ovl')!;
    const h4 = render(<VisualizerRegistry metric={st} />);
    expect(screen.getAllByText('1,500').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.getByText('stem_ovl (lemas DELAF)')).toBeInTheDocument();
    expect(screen.getByText(/3 pares possíveis \(1,000\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Forma exata/i }));
    expect(screen.getAllByText('0,000').length).toBeGreaterThan(0);
    h4.unmount();

    // 5. lsa_givenness_mean: stepper S2 -> S4
    const giv = getMetricById('lsa_givenness_mean')!;
    const h5 = render(<VisualizerRegistry metric={giv} />);
    expect(screen.getByText('0,9353')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Inspecionar S4/i }));
    expect(screen.getByText(/Vetor da sentença S4/i)).toBeInTheDocument();
    h5.unmount();

    // 6. idade_aquisicao_mean: imputação OOV aumenta AoA média
    const aoa = getMetricById('idade_aquisicao_mean')!;
    const h6 = render(<VisualizerRegistry metric={aoa} />);
    expect(screen.getByText('5,863')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Imputar AoA = 7,0/i }));
    expect(screen.queryByText('5,863')).not.toBeInTheDocument();
    h6.unmount();

    // 7. logic_operators: corrigir bugs macmorpho.py (4/19 -> 6/19)
    const lop = getMetricById('logic_operators')!;
    const h7 = render(<VisualizerRegistry metric={lop} />);
    expect(screen.getByText('0,2105')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Corrigir bugs de macmorpho\.py/i }));
    expect(screen.getByText('0,3158')).toBeInTheDocument();
    h7.unmount();

    // 8. min_cw_freq_brwac: excluir OOV antes do mínimo (0,733 -> 3,333)
    const mbf = getMetricById('min_cw_freq_brwac')!;
    const h8 = render(<VisualizerRegistry metric={mbf} />);
    expect(screen.getAllByText('0,733').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Excluir OOV antes de calcular min/i }));
    expect(screen.getAllByText('3,333').length).toBeGreaterThan(0);
    expect(screen.getByText('Palavras OOV excluídas')).toBeInTheDocument();
    h8.unmount();
  });

  it('testa os 8 novos laboratórios interativos da Onda 3', () => {
    // 1. cross_entropy: ordem canônica vs embaralhada + toggle chars vs tokens
    const ce = getMetricById('cross_entropy')!;
    const r1 = render(<VisualizerRegistry metric={ce} />);
    expect(screen.getAllByText('0,470').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Ordem embaralhada/i }));
    expect(screen.getAllByText('0,762').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Dividir por palavras/i }));
    expect(screen.getAllByText('5,069').length).toBeGreaterThan(0);
    r1.unmount();

    // 2. anaphoric_refs: deduplicação (5,667 -> 4,667) e janela 1 sentença (adjacent_refs)
    const ana = getMetricById('anaphoric_refs')!;
    const r2 = render(<VisualizerRegistry metric={ana} />);
    const checkArcs = (expected: number) => {
      const paths = Array.from(r2.container.querySelectorAll('svg path[d^="M 52 "]'));
      expect(paths).toHaveLength(expected);
      expect(new Set(paths.map((p) => p.getAttribute('d'))).size).toBe(expected);
    };
    checkArcs(11);
    expect(screen.getAllByText('5,667').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Eliminar candidatos repetidos/i }));
    checkArcs(8);
    expect(screen.getAllByText('4,667').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /1 sentença \(adjacent_refs\)/i }));
    checkArcs(7);
    expect(screen.getAllByText('4,333').length).toBeGreaterThan(0);
    r2.unmount();

    // 3. hypernyms_verbs: excluir verbos auxiliares (1,833 -> 2,200)
    const hyp = getMetricById('hypernyms_verbs')!;
    const r3 = render(<VisualizerRegistry metric={hyp} />);
    expect(screen.getByText(/1,833 níveis/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Excluir auxiliares das locuções/i }));
    expect(screen.getByText(/2,200 níveis/)).toBeInTheDocument();
    r3.unmount();

    // 4. positive_words: comparativo positive vs negative + corrigir bug re.findall (0,4286 -> 0,0000) + negação
    const pos = getMetricById('positive_words')!;
    const r4 = render(<VisualizerRegistry metric={pos} />);
    expect(screen.getByText('0,4286')).toBeInTheDocument();
    expect(screen.getByText('0,1429')).toBeInTheDocument();
    expect(screen.getByText('descobriu').parentElement).toHaveTextContent('2 POS');
    expect(screen.getByText('artimanha').parentElement).toHaveTextContent('1 POS · 1 NEG');
    fireEvent.click(screen.getByRole('checkbox', { name: /Corrigir bug re\.findall/i }));
    expect(screen.getByText('0,0000')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reclamação negada/i }));
    expect(screen.getByText('0,7500')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Respeitar escopo de negação/i }));
    expect(screen.getByText(/negative_words no mesmo texto \(6 \/ 8\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Respeitar escopo de negação/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Corrigir bug re\.findall/i }));
    expect(screen.getByText('1,7500')).toBeInTheDocument();
    expect(screen.getByText('0,2500')).toBeInTheDocument();
    r4.unmount();

    // 5. sentence_length_standard_deviation: ddof=0 (17,33) vs ddof=1 (20,02) com média congelada 15,00
    const slsd = getMetricById('sentence_length_standard_deviation')!;
    const r5 = render(<VisualizerRegistry metric={slsd} />);
    expect(screen.getByText('15,00')).toBeInTheDocument();
    expect(screen.getByText(/Amostral ddof=1: 20,02 \(\+15,5%\)/)).toBeInTheDocument();
    expect(screen.getAllByText('17,33').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Alternar para ddof=1/i }));
    expect(screen.getByText(/Oficial ddof=0: 17,33 \(-13,4%\)/)).toBeInTheDocument();
    expect(screen.getAllByText('20,02').length).toBeGreaterThan(0);
    r5.unmount();

    // 6. gunning_fox: corte ≥3 sílabas (26,00) -> ≥4 sílabas (10,00) + duelo triplo
    const fog = getMetricById('gunning_fox')!;
    const r6 = render(<VisualizerRegistry metric={fog} />);
    expect(screen.getAllByText('26,00').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /≥ 4 sílabas \(adaptado PT-BR\)/i }));
    expect(screen.getAllByText('10,00').length).toBeGreaterThan(0);
    r6.unmount();

    // 7. add_neg_conn_ratio: filtrar "Antes" (0,0588 -> 0,0000) e caso real dialogo_travessao
    const adv = getMetricById('add_neg_conn_ratio')!;
    const r7 = render(<VisualizerRegistry metric={adv} />);
    expect(screen.getByText('0,0588')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Filtrar falsos positivos temporais/i }));
    expect(screen.getByText('0,0000')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /5 adversativas/i }));
    expect(screen.getByText('0,2381')).toBeInTheDocument();
    r7.unmount();

    // 8. long_sentence_ratio: deslocamento uniforme +1 e mudança para o Texto B
    const lsr = getMetricById('long_sentence_ratio')!;
    const r8 = render(<VisualizerRegistry metric={lsr} />);
    expect(screen.getByText('0,000')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } });
    expect(screen.getByText('0,667')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Texto B/i }));
    expect(screen.getByText('1,000')).toBeInTheDocument();
    r8.unmount();
  });

  it('monta LiveTextSandbox somente nas 13 métricas suportadas e reage a texto próprio digitado', () => {
    let liveCount = 0;
    for (const metric of catalog.metrics) {
      const { container, unmount } = render(<VisualizerRegistry metric={metric} />);
      const sandbox = container.querySelector(`[data-testid="live-sandbox-${metric.id}"]`);
      if (isLiveAnalyzableMetric(metric.id)) {
        expect(sandbox, `${metric.id} deve exibir LiveTextSandbox`).not.toBeNull();
        liveCount += 1;
      } else {
        expect(sandbox, `${metric.id} NÃO deve exibir LiveTextSandbox`).toBeNull();
      }
      unmount();
    }
    expect(liveCount).toBe(LIVE_METRIC_IDS.length);

    // Teste interativo com texto próprio em conectivos (Faixa 2) e pronomes (Faixa 1)
    const connMetric = getMetricById('add_neg_conn_ratio')!;
    const rConn = render(<VisualizerRegistry metric={connMetric} />);
    const taConn = screen.getByLabelText(/teste ao vivo de add_neg_conn_ratio/i);
    fireEvent.change(taConn, {
      target: { value: 'Tentamos cedo, mas o teste falhou; porém insistimos.' },
    });
    expect(screen.getByText('0,250')).toBeInTheDocument();
    rConn.unmount();

    const fpMetric = getMetricById('first_person_pronouns')!;
    const rFp = render(<VisualizerRegistry metric={fpMetric} />);
    const taFp = screen.getByLabelText(/teste ao vivo de first_person_pronouns/i);
    fireEvent.change(taFp, {
      target: { value: 'A gente estudou tudo, mas ele discordou.' },
    });
    expect(screen.getByText(/Viés detectado:/i)).toBeInTheDocument();
    rFp.unmount();
  });
});
