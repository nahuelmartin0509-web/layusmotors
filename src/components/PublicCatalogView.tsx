import React, { useEffect, useState } from 'react';
import {
  Search,
  MessageCircle,
  Bike,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Lock,
  X,
} from 'lucide-react';
import { PublicCatalogVehicle } from '../types';
import {
  getPublicWhatsAppNumber,
  subscribePublicCatalog,
} from '../services/dataService';
import { buildWhatsAppUrl } from '../utils/formatters';

interface PublicCatalogViewProps {
  onNavigateStaff: () => void;
}

export const PublicCatalogView: React.FC<PublicCatalogViewProps> = ({
  onNavigateStaff,
}) => {
  const [vehicles, setVehicles] = useState<PublicCatalogVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todos');
  const [whatsappSales, setWhatsappSales] = useState<string>('3858487133');
  const [photoIndexByVehicle, setPhotoIndexByVehicle] = useState<
    Record<string, number>
  >({});
  const [lightboxVehicle, setLightboxVehicle] =
    useState<PublicCatalogVehicle | null>(null);

  useEffect(() => {
    const unsub = subscribePublicCatalog((list) => {
      setVehicles(list);
      setLoading(false);
    });
    getPublicWhatsAppNumber().then(setWhatsappSales);
    return unsub;
  }, []);

  const categories = [
    'Todos',
    ...Array.from(new Set(vehicles.map((v) => v.categoria).filter(Boolean))),
  ];

  const filtered = vehicles.filter((v) => {
    const matchesCat =
      categoryFilter === 'Todos' || v.categoria === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.marca.toLowerCase().includes(q) ||
      v.modelo.toLowerCase().includes(q) ||
      v.descripcion.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const cyclePhoto = (id: string, total: number, delta: number) => {
    setPhotoIndexByVehicle((prev) => {
      const current = prev[id] || 0;
      const next = (current + delta + total) % total;
      return { ...prev, [id]: next };
    });
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#FAFAFA] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0A0A0B]/95 backdrop-blur-xl border-b border-[#27272A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/assets/logo.png"
              alt="Layus Motors OK"
              className="h-14 sm:h-16 w-auto object-contain drop-shadow-[0_0_8px_rgba(255,255,255,0.35)]"
            />
            <div className="border-l border-[#27272A] pl-4">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                Catálogo Disponible
              </h1>
              <p className="text-xs text-[#A1A1AA] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                Termas de Río Hondo, Santiago del Estero
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar marca o modelo..."
              className="w-full bg-[#121214] border border-[#27272A] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#FAFAFA] placeholder:text-zinc-500 focus:outline-none focus:border-[#DC2626] transition-colors"
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Category Pills */}
        {categories.length > 2 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                  categoryFilter === cat
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-[#121214] text-[#A1A1AA] border-[#27272A] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-sm text-[#A1A1AA]">
            Cargando unidades disponibles...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-[#121214] border border-[#27272A] rounded-2xl py-16 px-4 text-center">
            <Bike className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
            <p className="text-base font-semibold text-white">
              No encontramos unidades con esa búsqueda
            </p>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Probá borrando el filtro o escribinos directamente por WhatsApp para consultar ingresos.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((v) => {
              const currentIdx = photoIndexByVehicle[v.id] || 0;
              const currentPhoto = v.fotos[currentIdx];
              const whatsappMsg = `Hola Layus Motors, vi el ${v.marca} ${v.modelo} en el catálogo y quería consultar precio y financiación.`;

              return (
                <article
                  key={v.id}
                  className="bg-[#121214] border border-[#27272A] rounded-2xl overflow-hidden flex flex-col justify-between hover:border-zinc-700 transition-all shadow-lg"
                >
                  <div>
                    {/* Photo / Gallery */}
                    <div className="relative aspect-[16/10] bg-[#18181B] overflow-hidden group">
                      {currentPhoto ? (
                        <img
                          src={currentPhoto}
                          alt={`${v.marca} ${v.modelo}`}
                          onClick={() => setLightboxVehicle(v)}
                          className="w-full h-full object-cover cursor-pointer group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600">
                          <Bike className="w-12 h-12 mb-1" />
                          <span className="text-[11px]">Consultar fotos por WhatsApp</span>
                        </div>
                      )}

                      {/* Category & Year Badges */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-black/75 backdrop-blur-md text-emerald-300 border border-emerald-500/30">
                          Disponible
                        </span>
                        {v.categoria && (
                          <span className="px-2 py-1 rounded-full text-[10px] font-medium bg-black/75 backdrop-blur-md text-zinc-200 border border-white/10">
                            {v.categoria}
                          </span>
                        )}
                      </div>

                      {v.anio && (
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-[11px] font-semibold text-white border border-white/10">
                          {v.anio}
                        </div>
                      )}

                      {/* Gallery Navigation if > 1 photo */}
                      {v.fotos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cyclePhoto(v.id, v.fotos.length, -1);
                            }}
                            aria-label="Foto anterior"
                            className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/70 text-white hover:bg-[#DC2626] transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cyclePhoto(v.id, v.fotos.length, 1);
                            }}
                            aria-label="Siguiente foto"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/70 text-white hover:bg-[#DC2626] transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/60">
                            {v.fotos.map((_, idx) => (
                              <span
                                key={idx}
                                className={`w-1.5 h-1.5 rounded-full ${
                                  idx === currentIdx ? 'bg-white' : 'bg-white/40'
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Info: Only Marca, Modelo and Descripción */}
                    <div className="p-4 sm:p-5 space-y-2">
                      <div className="text-[11px] font-bold tracking-wider uppercase text-[#EF4444]">
                        {v.marca}
                      </div>
                      <h2 className="text-lg font-bold text-white leading-snug">
                        {v.modelo}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                        {v.descripcion}
                      </p>
                    </div>
                  </div>

                  {/* WhatsApp CTA */}
                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1">
                    <a
                      href={buildWhatsAppUrl(whatsappSales, whatsappMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/20"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Consultar por WhatsApp
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#27272A] bg-[#0A0A0B] py-6 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A1A1AA]">
          <div className="text-center sm:text-left">
            <span className="font-semibold text-white">Layus Motors OK</span> • Termas de
            Río Hondo, Santiago del Estero
          </div>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateStaff();
            }}
            className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <Lock className="w-3 h-3" />
            Acceso Staff
          </a>
        </div>
      </footer>

      {/* Lightbox Gallery Modal */}
      {lightboxVehicle && lightboxVehicle.fotos.length > 0 && (
        <div
          onClick={() => setLightboxVehicle(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-[#121214] border border-[#27272A] rounded-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                {lightboxVehicle.marca} {lightboxVehicle.modelo}
              </span>
              <button
                onClick={() => setLightboxVehicle(null)}
                className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#18181B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={
                  lightboxVehicle.fotos[
                    photoIndexByVehicle[lightboxVehicle.id] || 0
                  ]
                }
                alt={lightboxVehicle.modelo}
                className="max-h-[75vh] w-auto object-contain"
              />
              {lightboxVehicle.fotos.length > 1 && (
                <>
                  <button
                    onClick={() =>
                      cyclePhoto(
                        lightboxVehicle.id,
                        lightboxVehicle.fotos.length,
                        -1
                      )
                    }
                    className="absolute left-3 p-2 rounded-full bg-black/70 text-white hover:bg-[#DC2626] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      cyclePhoto(
                        lightboxVehicle.id,
                        lightboxVehicle.fotos.length,
                        1
                      )
                    }
                    className="absolute right-3 p-2 rounded-full bg-black/70 text-white hover:bg-[#DC2626] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
