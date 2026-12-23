import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { catalog, getMetricById } from '../content/catalog';
import { MetricPedagogicalView } from '../components/metric/MetricPedagogicalView';

export function MetricDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const metric = slug ? getMetricById(slug) : undefined;

  if (!metric) {
    return (
      <div className="rounded-2xl border border-[#E4DEC9] bg-white p-10 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-bold text-[#181A1F]">
          Métrica ainda não publicada no núcleo interativo
        </h1>
        <p className="mx-auto max-w-lg text-sm text-[#4E5460]">
          O slug <code className="font-code">{slug}</code> não pertence ao recorte MVP atual de 10
          métricas, ou ainda está planejado para a Fase 4 (gerável via{' '}
          <code className="font-code">pipeline/scripts/scaffold_metric.py</code>).
        </p>
        <Link
          to="/explorar"
          className="inline-flex items-center gap-2 rounded-xl bg-[#181A1F] px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const idx = catalog.metrics.findIndex((m) => m.id === metric.id);
  const prev = idx > 0 ? catalog.metrics[idx - 1] : null;
  const next = idx < catalog.metrics.length - 1 ? catalog.metrics[idx + 1] : null;

  return (
    <div className="space-y-10">
      <MetricPedagogicalView metric={metric} />

      <nav
        aria-label="Navegação sequencial entre métricas"
        className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E4DEC9] pt-6"
      >
        {prev ? (
          <Link
            to={`/metrica/${prev.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4DEC9] bg-white px-4 py-2.5 text-sm font-medium text-[#181A1F] hover:border-[#181A1F]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>
              Anterior: <strong className="font-code">{prev.audit.officialSlug}</strong>
            </span>
          </Link>
        ) : (
          <div />
        )}

        {next && (
          <Link
            to={`/metrica/${next.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4DEC9] bg-white px-4 py-2.5 text-sm font-medium text-[#181A1F] hover:border-[#181A1F]"
          >
            <span>
              Próxima: <strong className="font-code">{next.audit.officialSlug}</strong>
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </nav>
    </div>
  );
}
