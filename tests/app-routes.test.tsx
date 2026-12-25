import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SiteLayout } from '../src/components/layout/SiteLayout';
import { HomePage } from '../src/pages/HomePage';
import { ExplorePage } from '../src/pages/ExplorePage';
import { MetricDetailPage } from '../src/pages/MetricDetailPage';
import { TracksPage } from '../src/pages/TracksPage';
import { MapPage } from '../src/pages/MapPage';
import { ComparePage } from '../src/pages/ComparePage';
import { MethodologyPage } from '../src/pages/MethodologyPage';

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
});
