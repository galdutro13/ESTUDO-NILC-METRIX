import { useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SiteLayout } from './components/layout/SiteLayout';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { MetricDetailPage } from './pages/MetricDetailPage';
import { TracksPage } from './pages/TracksPage';
import { MapPage } from './pages/MapPage';
import { ComparePage } from './pages/ComparePage';
import { MethodologyPage } from './pages/MethodologyPage';
import { AnalyzePage } from './pages/AnalyzePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <HashRouter>
      <ScrollToTop />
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
          <Route path="*" element={<HomePage />} />
        </Routes>
      </SiteLayout>
    </HashRouter>
  );
}

export default App;
