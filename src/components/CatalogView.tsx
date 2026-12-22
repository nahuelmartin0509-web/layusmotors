import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Bike,
  Calculator,
  Edit3,
  Bookmark,
  ShoppingBag,
  Trash2,
  UserCheck,
  Link2,
  ExternalLink,
  RefreshCw,
  Check,
  Phone,
  Receipt,
} from 'lucide-react';
import { Vehicle, VehicleStatus } from '../types';
import { formatARS, formatDateAR } from '../utils/formatters';
import {
  getPublicWhatsAppNumber,
  savePublicWhatsAppNumber,
  syncAllPublicCatalog,
} from '../services/dataService';
import { VehicleModal } from './VehicleModal';
import { PurchaseReceiptModal } from './PurchaseReceiptModal';

interface CatalogViewProps {
  vehicles: Vehicle[];
  onSaveVehicle: (vehicle: Vehicle) => Promise<void>;
  onDeleteVehicle: (vehicleId: string) => Promise<void>;
  onQuoteVehicle: (vehicle: Vehicle) => void;
  onSellVehicle: (vehicle: Vehicle) => void;
  onViewOperation: (operationId: string) => void;
}

type FilterType = 'todos' | VehicleStatus | 'consignacion';

export const CatalogView: React.FC<CatalogViewProps> = ({
  vehicles,
  onSaveVehicle,
  onDeleteVehicle,
  onQuoteVehicle,
  onSellVehicle,
  onViewOperation,
}) => {
  const [filter, setFilter] = useState<FilterType>('todos');
  const [search, setSearch] = useState('');
  const [modalState, setModalState] = useState<{
    open: boolean;
    vehicle?: Vehicle | null;
    mode?: 'edit' | 'reserve';
  }>({ open: false });

  const [copiedLink, setCopiedLink] = useState(false);
  const [syncingPublic, setSyncingPublic] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [salesWhatsapp, setSalesWhatsapp] = useState('3858487133');
  const [savingWa, setSavingWa] = useState(false);
  const [showPurchaseReceipt, setShowPurchaseReceipt] = useState(false);

  useEffect(() => {
    getPublicWhatsAppNumber().then(setSalesWhatsapp);
  }, []);

  const publicUrl = `${window.location.origin}/catalogo`;

  const handleCopyPublicLink = async () => {
    await navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSyncPublic = async () => {
    setSyncingPublic(true);
    setSyncMessage('');
    try {
      const count = await syncAllPublicCatalog(vehicles);
      setSyncMessage(`Sincronizado (${count} disponibles)`);
      setTimeout(() => setSyncMessage(''), 3000);
    } finally {
      setSyncingPublic(false);
    }
  };

  const handleSaveWhatsApp = async () => {
    setSavingWa(true);
    try {
      await savePublicWhatsAppNumber(salesWhatsapp);
      setSyncMessage('WhatsApp guardado');
      setTimeout(() => setSyncMessage(''), 2500);
    } finally {
      setSavingWa(false);
    }
  };

  const isConsignacion = (v: Vehicle) =>
    Boolean(v.esConsignacion || v.modalidad === 'consignacion');

  const filtered = vehicles.filter((v) => {
    const matchesStatus =
      filter === 'todos'
        ? true
        : filter === 'consignacion'
          ? isConsignacion(v)
          : v.estado === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.nombre.toLowerCase().includes(q) ||
      v.modelo.toLowerCase().includes(q) ||
      (v.categoria?.toLowerCase().includes(q) ?? false) ||
      String(v.anio).includes(q) ||
      (v.reserva?.interesado.toLowerCase().includes(q) ?? false);
    return matchesStatus && matchesSearch;
  });

  const consignaciones = vehicles.filter(isConsignacion);
  const totalCostoConsignacion = consignaciones.reduce((acc, v) => acc + (v.costo || 0), 0);
  const totalGananciaConsignacion = consignaciones.reduce(
    (acc, v) =>
      acc +
      (v.gananciaConsignacion !== undefined
        ? v.gananciaConsignacion
        : Math.max(0, v.precioContado - v.costo)),
    0
  );

  const counts = {
    todos: vehicles.length,
    disponible: vehicles.filter((v) => v.estado === 'disponible').length,
    senado: vehicles.filter((v) => v.estado === 'senado').length,
    vendido: vehicles.filter((v) => v.estado === 'vendido').length,
    consignacion: consignaciones.length,
  };

  const getStatusBadge = (estado: VehicleStatus) => {
    switch (estado) {
      case 'disponible':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 backdrop-blur-md text-emerald-700 border border-emerald-300 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Disponible
          </span>
        );
      case 'senado':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 backdrop-blur-md text-amber-700 border border-amber-300 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Señado / Reservado
          </span>
        );
      case 'vendido':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 backdrop-blur-md text-rose-700 border border-rose-300 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Vendido / Financiado
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Catálogo Interno & Stock
          </h1>
          <p className="text-sm text-zinc-500">
            Control de unidades, costos, márgenes de contado y reservas
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPurchaseReceipt(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white transition-colors cursor-pointer shadow-xs"
          >
            <Receipt className="w-4 h-4" />
            Recibo de Compra
          </button>
          <button
            onClick={() => setModalState({ open: true, vehicle: null, mode: 'edit' })}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-[#DC2626]/20"
          >
            <Plus className="w-4 h-4" />
            Agregar Unidad
          </button>
        </div>
      </div>

      {/* Public Catalog Quick Access & Sync Bar */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPublicLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                ¡Link copiado!
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5 text-[#DC2626]" />
                Copiar link del catálogo público
              </>
            )}
          </button>

          <a
            href="/catalogo"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir /catalogo
          </a>

          <button
            type="button"
            onClick={handleSyncPublic}
            disabled={syncingPublic}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer disabled:opacity-50"
            title="Respaldo: vuelve a publicar todos los vehículos disponibles en catalogo_publico"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingPublic ? 'animate-spin' : ''}`} />
            Sincronizar catálogo público
          </button>

          {syncMessage && (
            <span className="text-xs font-medium text-emerald-600 px-2">
              {syncMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-500 flex items-center gap-1 whitespace-nowrap">
            <Phone className="w-3.5 h-3.5 text-emerald-600" />
            WhatsApp Ventas:
          </span>
          <input
            type="text"
            value={salesWhatsapp}
            onChange={(e) => setSalesWhatsapp(e.target.value)}
            className="w-32 bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900"
          />
          <button
            type="button"
            onClick={handleSaveWhatsApp}
            disabled={savingWa}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            Guardar
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'disponible', label: 'Disponibles' },
              { id: 'senado', label: 'Señado / Reservado' },
              { id: 'vendido', label: 'Vendido / Financiado' },
              { id: 'consignacion', label: 'Consignaciones' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                filter === tab.id
                  ? tab.id === 'consignacion'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-[#DC2626] text-white border-[#DC2626] shadow-sm'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900 hover:bg-zinc-50'
              }`}
            >
              {tab.label}{' '}
              <span className="ml-1 opacity-75">({counts[tab.id]})</span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar modelo, tipo, año..."
            className="w-full bg-white border border-zinc-200 rounded-xl pl-10 pr-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {/* Consignaciones Summary Strip */}
      {filter === 'consignacion' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4">
          <div>
            <span className="text-[11px] font-medium text-indigo-700 block">
              Unidades en Consignación
            </span>
            <span className="text-lg font-bold text-indigo-950">
              {consignaciones.length}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-indigo-700 block">
              Costo de Venta (Consignación)
            </span>
            <span className="text-lg font-bold text-indigo-950">
              {formatARS(totalCostoConsignacion)}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-emerald-700 block">
              Ganancia Estimada Total
            </span>
            <span className="text-lg font-extrabold text-emerald-700">
              {formatARS(totalGananciaConsignacion)}
            </span>
          </div>
        </div>
      )}

      {/* Vehicle Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl py-16 text-center shadow-xs">
          <Bike className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-zinc-900">
            No se encontraron vehículos con ese filtro
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Probá cambiando el estado o agregá una nueva unidad al stock.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((v) => {
            const ganancia = v.precioContado - v.costo;
            return (
              <div
                key={v.id}
                className="bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-zinc-300 hover:shadow-md transition-all shadow-xs"
              >
                <div>
                  {/* Image Header */}
                  <div className="relative aspect-[16/10] bg-zinc-100 overflow-hidden">
                    {v.fotos.length > 0 ? (
                      <img
                        src={v.fotos[0]}
                        alt={v.nombre}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400">
                        <Bike className="w-12 h-12 mb-1" />
                        <span className="text-[11px]">Sin foto cargada</span>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      {getStatusBadge(v.estado)}
                      {isConsignacion(v) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white shadow-sm">
                          Consignación
                        </span>
                      )}
                      {v.estado !== 'vendido' && (v.cantidad || 1) > 1 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-900 text-white shadow-sm">
                          Stock: {v.cantidad} u.
                        </span>
                      )}
                    </div>
                    <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-md text-[11px] font-semibold text-zinc-900 border border-zinc-200 shadow-xs">
                      {v.anio}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-zinc-900 leading-snug">
                        {v.nombre}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {v.modelo}
                        {v.kilometraje ? ` • ${v.kilometraje}` : ''}
                      </p>
                      {v.detalles && (
                        <p className="text-xs text-zinc-600 mt-2 line-clamp-2">
                          {v.detalles}
                        </p>
                      )}
                    </div>

                    {/* Financials */}
                    <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500">Precio Contado:</span>
                        <span className="font-bold text-sm text-zinc-900">
                          {formatARS(v.precioContado)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500">
                          {v.modalidad === 'consignacion'
                            ? 'Costo en Consignación:'
                            : 'Costo / Inversión:'}
                        </span>
                        <span className="text-zinc-700">
                          {formatARS(v.costo)}
                          {v.estado !== 'vendido' && (v.cantidad || 1) > 1
                            ? ` × ${v.cantidad} = ${formatARS(v.costo * (v.cantidad || 1))}`
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-zinc-200">
                        <span className="text-zinc-500">
                          {v.modalidad === 'consignacion'
                            ? 'Ganancia Estimada (Manual):'
                            : 'Ganancia Contado:'}
                        </span>
                        <span
                          className={`font-semibold ${
                            (v.modalidad === 'consignacion' &&
                            v.gananciaConsignacion !== undefined
                              ? v.gananciaConsignacion
                              : ganancia) >= 0
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {formatARS(
                            v.modalidad === 'consignacion' &&
                              v.gananciaConsignacion !== undefined
                              ? v.gananciaConsignacion
                              : ganancia
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Reservation info */}
                    {v.estado === 'senado' && v.reserva && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs space-y-1">
                        <div className="font-semibold text-amber-900">
                          Reservado por: {v.reserva.interesado}
                        </div>
                        <div className="text-amber-700 flex items-center justify-between">
                          <span>Seña: {formatARS(v.reserva.montoSena)}</span>
                          <span>{formatDateAR(v.reserva.fecha)}</span>
                        </div>
                        {v.reserva.observaciones && (
                          <p className="text-[11px] text-amber-700">
                            {v.reserva.observaciones}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="px-4 pb-4 pt-2 space-y-2">
                  {v.estado !== 'vendido' ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => onSellVehicle(v)}
                          className="flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                          Vender
                        </button>
                        <button
                          onClick={() => onQuoteVehicle(v)}
                          className="flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 transition-colors cursor-pointer"
                          title="Cotizar financiación"
                        >
                          <Calculator className="w-3.5 h-3.5 shrink-0" />
                          Cotizar
                        </button>
                        {v.estado === 'disponible' && (
                          <button
                            onClick={() =>
                              setModalState({ open: true, vehicle: v, mode: 'reserve' })
                            }
                            className="flex-1 min-w-[115px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            title="Registrar Seña / Reserva"
                          >
                            <Bookmark className="w-3.5 h-3.5 shrink-0" />
                            Seña / Reserva
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
                        <button
                          onClick={() =>
                            setModalState({ open: true, vehicle: v, mode: 'edit' })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
                          title="Editar unidad"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`¿Eliminar "${v.nombre}" del catálogo?`)) {
                              onDeleteVehicle(v.id);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-50 hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 text-[11px] font-medium text-zinc-500 hover:text-rose-600 transition-colors cursor-pointer"
                          title="Eliminar unidad"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Eliminar
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      {v.operacionId && (
                        <button
                          onClick={() => onViewOperation(v.operacionId!)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 transition-colors cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Ver Operación / Cliente
                        </button>
                      )}
                      <button
                        onClick={() =>
                          setModalState({ open: true, vehicle: v, mode: 'edit' })
                        }
                        className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
                        title="Editar unidad o cambiar estado"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              `¿Eliminar "${v.nombre}" del catálogo? (La operación del cliente en Financiación NO se borra.)`
                            )
                          ) {
                            onDeleteVehicle(v.id);
                          }
                        }}
                        className="p-2 rounded-xl bg-zinc-50 hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 text-zinc-500 hover:text-rose-600 transition-colors cursor-pointer"
                        title="Eliminar unidad del catálogo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalState.open && (
        <VehicleModal
          vehicle={modalState.vehicle}
          initialMode={modalState.mode}
          onClose={() => setModalState({ open: false })}
          onSave={onSaveVehicle}
        />
      )}

      {showPurchaseReceipt && (
        <PurchaseReceiptModal onClose={() => setShowPurchaseReceipt(false)} />
      )}
    </div>
  );
};
