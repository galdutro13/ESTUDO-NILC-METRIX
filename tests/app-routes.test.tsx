import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SiteLayout } from '../src/components/layout/SiteLayout';
import { HomePage } from '../src/pages/HomePage';
import { ExplorePage } from '../src/pages/ExplorePage';
import { MetricDetailPage } from '../src/pages/MetricDetailPage';
import { TracksPage } from '../src/pages/TracksPage';
import { MapPage } from '../src/pages/MapPage';
import { ComparePage } from '../src/pages/ComparePage';
import { MethodologyPage } from '../src/pages/MethodologyPage';
import { AnalyzePage } from '../src/pages/AnalyzePage';
import { LIVE_MAX_CHARS, LIVE_TRAP_PRESETS } from '../src/engine/liveTextAnalyzer';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SiteLayout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explorar" element={<ExplorePage />} />
          <Route path="/metrica/:slug" element={<MetricDetailPage />} />
          <Route path="/trilhas" element={<TracksPage />} />
          <Route path="/mapa" element={<MapPage />} />
          <Route path="/comparar" element={<ComparePage />} />
          <Route path="/analisar" element={<AnalyzePage />} />
          <Route path="/metodologia" element={<MethodologyPage />} />
        </Routes>
      </SiteLayout>
    </MemoryRouter>
  );
}

describe('Integração das rotas principais do Atlas NILC-Metrix', () => {
  it('renderiza a página inicial com os 5 eixos e pares dialéticos', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: /Como funcionam as métricas do NILC-Metrix\s*\?/i })).toBeInTheDocument();
    expect(screen.getByText(/Cinco eixos para navegar as 14 categorias oficiais/i)).toBeInTheDocument();
  });

  it('renderiza a página de exploração com filtros e cards MVP', () => {
    renderAt('/explorar');
    expect(screen.getByText(/Explorar Catálogo do NILC-Metrix/i)).toBeInTheDocument();
    expect(screen.getByText(/Índice de Facilidade de Leitura de Flesch/i)).toBeInTheDocument();
  });

  it('renderiza a página de métrica cumprindo os 5 blocos do contrato pedagógico', () => {
    renderAt('/metrica/ttr');
    expect(screen.getByRole('heading', { name: /Intuição Conceitual/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Definição Formal e Algoritmo Passo a Passo/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Contraste Empírico em Português Brasileiro/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Laboratório Interativo/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Implicações Práticas, Casos de Uso e Armadilhas/i })
    ).toBeInTheDocument();
  });

  it('renderiza trilhas, mapa de relações, comparador e metodologia', () => {
    const r1 = renderAt('/trilhas');
    expect(screen.getByText(/O Tamanho do Texto Mente\?/i)).toBeInTheDocument();
    r1.unmount();

    const r2 = renderAt('/mapa');
    expect(screen.getByText(/Mapa de Relações entre Métricas/i)).toBeInTheDocument();
    r2.unmount();

    const r3 = renderAt('/comparar?a=ttr&b=brunet');
    expect(screen.getByText(/Comparador Lado a Lado/i)).toBeInTheDocument();
    expect(screen.getByText(/Correlação \(Pearson r/i)).toBeInTheDocument();
    r3.unmount();

    const r4 = renderAt('/metodologia');
    expect(screen.getByText(/Os 12 Golden Snapshots Oficiais do NILC-Metrix/i)).toBeInTheDocument();
    r4.unmount();
  });

  it('renderiza métrica PALAVRAS (verbal_time_moods_diversity) e aviso de comparação sem goldens open-source', () => {
    const r1 = renderAt('/metrica/verbal_time_moods_diversity');
    expect(screen.getByText(/Métrica dependente do parser proprietário PALAVRAS/i)).toBeInTheDocument();
    r1.unmount();

    const r2 = renderAt('/comparar?a=cw_freq_brwac&b=verbal_time_moods_diversity');
    expect(
      screen.getByText(/Comparação empírica indisponível nos 12 goldens open-source/i)
    ).toBeInTheDocument();
    r2.unmount();
  });

  it('renderiza pares dialéticos da Onda 2 e Onda 3 e mapa de 34 nós com filtro por eixo', () => {
    const r1 = renderAt('/comparar?a=yngve&b=frazier');
    expect(screen.getByText(/Correlação \(Pearson r, n=12\)/i)).toBeInTheDocument();
    r1.unmount();

    const r2 = renderAt('/comparar?a=lsa_adj_mean&b=cross_entropy');
    expect(screen.getByText(/Correlação \(Pearson r, n=12\)/i)).toBeInTheDocument();
    r2.unmount();

    const r3 = renderAt('/comparar?a=flesch&b=gunning_fox');
    expect(screen.getByText(/Correlação \(Pearson r, n=12\)/i)).toBeInTheDocument();
    r3.unmount();

    const r4 = renderAt('/mapa');
    expect(screen.getByText(/Todos os 5 eixos \(34\)/i)).toBeInTheDocument();
    r4.unmount();
  });

  it('filtra as 13 métricas de texto livre em /explorar e renderiza o painel unificado /analisar', () => {
    const rExp = renderAt('/explorar');
    const toggle = screen.getByRole('checkbox', {
      name: /Somente métricas com texto próprio ao vivo \(13\)/i,
    });
    fireEvent.click(toggle);
    expect(screen.getByText(/Exibindo/i).textContent).toMatch(/Exibindo 13 de 34/);
    rExp.unmount();

    const rAn = renderAt('/analisar');
    expect(
      screen.getByRole('heading', { name: /Analisar Meu Texto no Navegador/i })
    ).toBeInTheDocument();
    const ta = screen.getByLabelText(/análise simultânea das 13 métricas/i);
    fireEvent.change(ta, {
      target: { value: 'A gente revisou o relatório antes da aula, mas ele discordou.' },
    });
    expect(screen.getByRole('link', { name: /dalechall_adapted/ })).toHaveTextContent('fora da lista');
    expect(screen.getByText(/"a gente" ignorado/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Pronomes 1ªP/i }));
    expect(screen.getByRole('tab', { name: /Pronomes 1ªP/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    rAn.unmount();
  });

  it('avisa quando só o início do texto é analisado e preserva o texto integral', () => {
    renderAt('/analisar');
    const editor = screen.getByRole('textbox');
    const prefix = 'casa '.repeat(LIVE_MAX_CHARS / 5);
    const fullText = prefix + 'Eu saí.';
    fireEvent.change(editor, { target: { value: fullText } });
    expect(editor).toHaveValue(fullText);
    expect(screen.getByRole('status')).toHaveTextContent(/primeiros 25\.000 caracteres/i);
    expect(screen.getByRole('link', { name: /first_person_pronouns/ })).toHaveTextContent('0/0 pronomes');
    fireEvent.change(editor, { target: { value: prefix } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('diferencia o desvio amostral indefinido do zero no painel unificado', () => {
    renderAt('/analisar');
    const editor = screen.getByRole('textbox');
    const card = screen.getByRole('link', { name: /sentence_length_standard_deviation/ });
    fireEvent.change(editor, { target: { value: 'Uma frase.' } });
    expect(card).toHaveTextContent('ddof=1: —');
    fireEvent.change(editor, { target: { value: 'Uma frase. Outra frase.' } });
    expect(card).toHaveTextContent('ddof=1: 0,00');
  });

  it('reinicia a armadilha ao avançar para a próxima métrica', () => {
    renderAt('/metrica/sentence_length_standard_deviation');
    fireEvent.click(screen.getByRole('button', { name: /Armadilha: 1 frase/ }));
    const box = screen.getByTestId('live-sandbox-sentence_length_standard_deviation');
    expect(box).toHaveTextContent('Armadilha ativa');
    expect(box).toHaveTextContent('σ populacional (ddof=0): 0,00');
    expect(box).toHaveTextContent('s amostral (ddof=1): —');

    fireEvent.click(screen.getByRole('link', { name: /Próxima: long_sentence_ratio/ }));
    const next = screen.getByTestId('live-sandbox-long_sentence_ratio');
    expect(next).not.toHaveTextContent('Armadilha ativa');
    expect(screen.getByRole('textbox')).not.toHaveValue(
      LIVE_TRAP_PRESETS.sentence_length_standard_deviation.text
    );
    fireEvent.click(screen.getByRole('button', { name: /Armadilha: Fronteira/ }));
    expect(next).toHaveTextContent('long_sentence_ratio ao vivo: 0,000');
    expect(screen.getByRole('textbox')).toHaveValue(LIVE_TRAP_PRESETS.long_sentence_ratio.text);
  });
});
