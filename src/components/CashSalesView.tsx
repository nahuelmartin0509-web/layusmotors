import React, { useState } from 'react';
import {
  Plus,
  Search,
  Banknote,
  FileText,
  Trash2,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react';
import { CashSale, PaymentMethod, PaymentReceipt, Vehicle } from '../types';
import { formatARS, formatDateAR } from '../utils/formatters';
import { isCashSaleConsignacion } from '../utils/finance';
import { NewCashSaleModal } from './NewCashSaleModal';
import { ReceiptModal } from './ReceiptModal';

interface CashSalesViewProps {
  sales: CashSale[];
  vehicles: Vehicle[];
  onCreateCashSale: (
    sale: CashSale,
    emitReceipt: boolean,
    addPermutaToStock: boolean
  ) => Promise<PaymentReceipt | null>;
  onDeleteCashSale: (saleId: string) => Promise<void>;
}

export const CashSalesView: React.FC<CashSalesViewProps> = ({
  sales,
  vehicles,
  onCreateCashSale,
  onDeleteCashSale,
}) => {
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceipt | null>(null);

  const filtered = sales.filter((s) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      s.vehiculoNombre.toLowerCase().includes(q) ||
      s.clienteNombre.toLowerCase().includes(q) ||
      s.metodoPago.toLowerCase().includes(q)
    );
  });

  const totalInversion = sales
    .filter((s) => !isCashSaleConsignacion(s, vehicles))
    .reduce((acc, s) => acc + (s.costoInversion || 0), 0);
  const totalARendirConsignacion = sales
    .filter((s) => isCashSaleConsignacion(s, vehicles))
    .reduce((acc, s) => acc + (s.costoInversion || 0), 0);
  const totalVendido = sales.reduce((acc, s) => acc + (s.precioVenta || 0), 0);
  const totalGanancia = sales.reduce((acc, s) => acc + (s.gananciaNeta || 0), 0);
  const roiGlobal =
    totalInversion > 0 ? Math.round((totalGanancia / totalInversion) * 100) : 0;

  const openReceiptForSale = (sale: CashSale) => {
    setActiveReceipt({
      reciboNumero: sale.reciboNumero || 2001,
      fechaEmision: `${sale.fechaVenta}T12:00:00`,
      clienteNombre: sale.clienteNombre,
      clienteDni: sale.clienteDni || '—',
      clienteTelefono: sale.clienteTelefono || '',
      vehiculoNombre: sale.vehiculoNombre,
      concepto: 'Venta de Contado (100% Abonada)',
      montoAbonado: sale.precioVenta,
      metodoPago: (sale.metodoPago === 'Permuta + Efectivo'
        ? 'Efectivo'
        : sale.metodoPago) as PaymentMethod,
      saldoPendienteActualizado: 0,
      proximoVencimiento: null,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Ventas de Contado
          </h1>
          <p className="text-sm text-zinc-500">
            Operaciones abonadas al 100% en el momento, con recuperación inmediata y ganancia neta
          </p>
        </div>
        <button
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-emerald-600/20"
        >
          <Plus className="w-4 h-4" />
          Registrar Venta de Contado
        </button>
      </div>

      {/* Explicit Trio Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-medium text-zinc-500 block">
            Inversión Total Propia (Costo)
          </span>
          <span className="text-2xl font-bold text-zinc-900 mt-1 block">
            {formatARS(totalInversion)}
          </span>
          <span className="text-[11px] text-zinc-500 mt-1 block">
            En {sales.length} {sales.length === 1 ? 'venta' : 'ventas'} de contado (excl. consignaciones)
          </span>
          {totalARendirConsignacion > 0 && (
            <span className="text-[10px] font-medium text-purple-700 mt-1 block">
              + {formatARS(totalARendirConsignacion)} rendidos a dueños (consig.)
            </span>
          )}
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-medium text-blue-700 block">
            Capital Propio Recuperado (100%)
          </span>
          <span className="text-2xl font-bold text-blue-700 mt-1 block">
            {formatARS(totalInversion)}
          </span>
          <span className="text-[11px] text-zinc-500 mt-1 block">
            Total facturado: {formatARS(totalVendido)}
          </span>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            Ganancia Total (Propia + Consig.)
          </span>
          <span className="text-2xl font-extrabold text-emerald-700 mt-1 block">
            {formatARS(totalGanancia)}
          </span>
          <span className="text-[11px] font-semibold text-emerald-700/90 mt-1 block">
            {totalInversion > 0
              ? `Rentabilidad sobre capital propio: ${roiGlobal}% ROI`
              : '100% ganancia (sin capital propio)'}
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="relative w-full md:w-80">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar unidad, cliente o método..."
          className="w-full bg-white border border-zinc-200 rounded-xl pl-10 pr-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#DC2626]"
        />
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl py-14 text-center shadow-xs">
          <Banknote className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-zinc-900">
            No hay ventas de contado registradas todavía
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Tocá &ldquo;Registrar Venta de Contado&rdquo; para cargar una operación rápida.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((sale) => {
            const esConsig = isCashSaleConsignacion(sale, vehicles);
            return (
            <div
              key={sale.id}
              className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" /> Contado 100% Abonado
                    </span>
                    {esConsig && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                        Consignación
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-zinc-900">
                    {sale.vehiculoNombre}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {formatDateAR(sale.fechaVenta)} • {sale.clienteNombre} •{' '}
                    {sale.metodoPago}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-semibold text-zinc-500 block">
                    Precio Venta
                  </span>
                  <span className="text-lg font-extrabold text-zinc-900">
                    {formatARS(sale.precioVenta)}
                  </span>
                </div>
              </div>

              {/* Explicit Trio per Operation */}
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-center text-xs">
                <div>
                  <span className="block text-[10px] text-zinc-500">
                    {esConsig ? 'Inversión Propia' : 'Inversión'}
                  </span>
                  <span className="font-bold text-zinc-900">
                    {esConsig ? formatARS(0) : formatARS(sale.costoInversion)}
                  </span>
                </div>
                <div>
                  <span
                    className={`block text-[10px] ${
                      esConsig ? 'text-purple-700' : 'text-blue-700'
                    }`}
                  >
                    {esConsig ? 'Rendido al dueño' : 'Recuperado'}
                  </span>
                  <span
                    className={`font-bold ${
                      esConsig ? 'text-purple-700' : 'text-blue-700'
                    }`}
                  >
                    {esConsig
                      ? formatARS(sale.costoInversion)
                      : `${formatARS(sale.costoInversion)} (100%)`}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-emerald-700">
                    {esConsig ? 'Tu Ganancia' : 'Ganancia'}
                  </span>
                  <span className="font-extrabold text-emerald-600">
                    {formatARS(sale.gananciaNeta)}
                    {!esConsig && sale.costoInversion > 0
                      ? ` (${sale.roiPorcentaje}%)`
                      : ''}
                  </span>
                </div>
              </div>

              {sale.permuta && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-[11px] text-blue-900">
                  <strong>Permuta:</strong> {sale.permuta.descripcion} (
                  {formatARS(sale.permuta.valorToma)}) + Efectivo:{' '}
                  {formatARS(sale.entregaEfectivo || 0)}
                </div>
              )}

              {sale.observaciones && (
                <p className="text-xs text-zinc-600">{sale.observaciones}</p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => openReceiptForSale(sale)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  Comprobante / WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      confirm(
                        `¿Eliminar el registro de venta de contado "${sale.vehiculoNombre}"?`
                      )
                    ) {
                      onDeleteCashSale(sale.id);
                    }
                  }}
                  className="p-2 rounded-xl bg-zinc-50 hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 text-zinc-500 hover:text-rose-600 transition-colors cursor-pointer"
                  title="Eliminar venta"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {showNewModal && (
        <NewCashSaleModal
          vehicles={vehicles}
          onClose={() => setShowNewModal(false)}
          onCreateCashSale={async (sale, emitReceipt, addPermuta) => {
            const receipt = await onCreateCashSale(sale, emitReceipt, addPermuta);
            if (receipt) {
              setActiveReceipt(receipt);
            }
          }}
        />
      )}

      {activeReceipt && (
        <ReceiptModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
};
