import { catalog } from '../content/catalog';
import { MetricRelationGraph } from '../components/graph/MetricRelationGraph';

export function MapPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-[#E4DEC9] pb-6">
        <h1 className="font-editorial text-3xl font-bold text-[#181A1F] sm:text-4xl">
          Mapa de Relações entre Métricas
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[#4E5460]">
          Nenhuma métrica de PLN deve ser interpretada isoladamente. Explore como as métricas do
          núcleo aprofundado corrigem vieses umas das outras, compartilham riscos de parser ou
          capturam dimensões complementares do texto.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {catalog.axes.map((a) => (
            <span
              key={a.id}
              style={{ backgroundColor: a.badgeBg, color: a.accentColor }}
              className="rounded-full px-3 py-1 text-xs font-semibold"
            >
              ● {a.namePt}
            </span>
          ))}
        </div>
      </header>

      <MetricRelationGraph />
    </div>
  );
}
