import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Clock } from 'lucide-react';
import { DIFFICULTY_LABEL, catalog, getMetricById } from '../content/catalog';
import { RichInline } from '../components/common/RichProse';

const STORAGE_KEY = 'atlas-nilc-metrix-completed-v1';

export function TracksPage() {
  const [completed, setCompleted] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // ignora restrições de armazenamento privado
    }
  }, [completed]);

  const toggleMetric = (id: string) => {
    setCompleted((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-[#E4DEC9] pb-6">
        <h1 className="font-editorial text-3xl font-bold text-[#181A1F] sm:text-4xl">
          Trilhas Guiadas de Estudo
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[#4E5460]">
          Sequências didáticas desenhadas para construir pensamento crítico progressivo sobre
          métricas do NILC-Metrix. Marque cada etapa conforme concluir os experimentos interativos
          (o progresso fica salvo localmente no seu navegador).
        </p>
      </header>

      <div className="space-y-6">
        {catalog.tracks.map((track, tIdx) => {
          const doneCount = track.metricIds.filter((id) => completed.includes(id)).length;
          const pct = Math.round((doneCount / track.metricIds.length) * 100);

          return (
            <section
              key={track.id}
              className="rounded-2xl border border-[#E4DEC9] bg-white p-6 space-y-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-[#181A1F] px-2.5 py-0.5 font-code font-bold text-white">
                      Trilha 0{tIdx + 1}
                    </span>
                    <span className="rounded-full bg-[#F3EFE7] px-2.5 py-0.5 font-medium text-[#343944]">
                      {DIFFICULTY_LABEL[track.level]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#4E5460]">
                      <Clock className="h-3.5 w-3.5" /> ~{track.estimatedMinutes} min
                    </span>
                  </div>
                  <h2 className="font-editorial text-2xl font-bold text-[#181A1F]">
                    {track.titlePt}
                  </h2>
                  <p className="text-sm text-[#4E5460]">{track.summaryPt}</p>
                </div>

                <div className="shrink-0 rounded-xl border border-[#E4DEC9] bg-[#FAF8F4] px-4 py-2.5 text-center">
                  <div className="font-code text-xl font-bold text-[#0F766E]">{pct}%</div>
                  <div className="text-[11px] text-[#4E5460]">
                    {doneCount}/{track.metricIds.length} concluídas
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#4E5460]">
                  Objetivos de aprendizagem
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-[#343944] list-disc pl-4">
                  {track.learningObjectivesPt.map((obj, i) => (
                    <li key={i}>{obj}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {track.metricIds.map((mid, stepIdx) => {
                  const metric = getMetricById(mid);
                  if (!metric) return null;
                  const isDone = completed.includes(mid);

                  return (
                    <div
                      key={mid}
                      className={`rounded-xl border p-4 flex flex-col justify-between transition-colors ${
                        isDone
                          ? 'border-teal-300 bg-teal-50/40'
                          : 'border-[#E4DEC9] bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-code text-xs font-bold text-[#4E5460]">
                            Etapa {stepIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleMetric(mid)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                          >
                            {isDone ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" /> Concluída
                              </>
                            ) : (
                              <>
                                <Circle className="h-4 w-4 text-[#9CA3AF]" /> Marcar
                              </>
                            )}
                          </button>
                        </div>
                        <div className="mt-2 font-code text-xs font-bold text-[#0F766E]">
                          {metric.audit.officialSlug}
                        </div>
                        <h3 className="font-editorial text-lg font-bold text-[#181A1F]">
                          {metric.audit.officialNamePt}
                        </h3>
                        <p className="mt-1 text-xs text-[#4E5460]">
                          <RichInline text={metric.intuition.oneLinerPt} />
                        </p>
                      </div>

                      <Link
                        to={`/metrica/${metric.id}`}
                        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#181A1F] hover:text-[#0F766E]"
                      >
                        Abrir ficha e laboratório
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
