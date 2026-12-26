import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen,
  Compass,
  GitCompare,
  Menu,
  Network,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { catalog } from '../../content/catalog';

interface SiteLayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/explorar', label: 'Explorar', icon: Compass },
  { to: '/analisar', label: 'Analisar Texto', icon: Sparkles },
  { to: '/trilhas', label: 'Trilhas', icon: RouteIcon },
  { to: '/mapa', label: 'Mapa de Relações', icon: Network },
  { to: '/comparar', label: 'Comparar', icon: GitCompare },
  { to: '/metodologia', label: 'Metodologia', icon: ShieldCheck },
];

export function SiteLayout({ children }: SiteLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <header className="sticky top-0 z-40 border-b border-rule bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-paper transition-transform group-hover:scale-105">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <div className="font-editorial text-lg font-bold leading-none text-ink">
                Atlas NILC-Metrix
              </div>
              <div className="text-[11px] font-medium text-ink-muted">
                Estudo Interativo de Métricas Textuais · PT-BR
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Navegação principal">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-ink text-on-ink'
                      : 'text-ink-body hover:bg-rule-soft hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="rounded-lg border border-rule p-2 text-ink lg:hidden"
            aria-label="Abrir menu de navegação"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <nav
            className="border-t border-rule bg-paper px-4 py-3 lg:hidden"
            aria-label="Navegação mobile"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive ? 'bg-ink text-on-ink' : 'text-ink-body hover:bg-rule-soft'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>

      <footer className="mt-16 border-t border-rule bg-paper-muted/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              Atlas Interativo do NILC-Metrix · Protótipo Educacional Estático-Híbrido
            </p>
            <p>
              Fórmulas e taxonomia auditadas contra{' '}
              <code className="font-code">{catalog.generatedFrom.repository}</code> (commit{' '}
              <code className="font-code">{catalog.generatedFrom.commitSha.slice(0, 7)}</code>) e
              Leal et al. (2023), <em>Language Resources and Evaluation</em>, 57, 1375–1412.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/analisar" className="underline underline-offset-2 hover:text-ink">
              Analisar Texto (12 métricas)
            </Link>
            <Link to="/metodologia" className="underline underline-offset-2 hover:text-ink">
              Auditoria &amp; Fontes
            </Link>
            <Link to="/explorar" className="underline underline-offset-2 hover:text-ink">
              14 Categorias ({catalog.generatedFrom.totalDocumentedMetrics} métricas)
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
