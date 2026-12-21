import React, { useState, useMemo } from 'react';
import { X, Banknote, Repeat, TrendingUp, Handshake } from 'lucide-react';
import {
  CashSale,
  CashSalePaymentMethod,
  Vehicle,
} from '../types';
import { formatARS, getTodayISO } from '../utils/formatters';
import { isVehicleConsignacion } from '../utils/finance';

interface NewCashSaleModalProps {
  vehicles: Vehicle[];
  onClose: () => void;
  onCreateCashSale: (
    sale: CashSale,
    emitReceipt: boolean,
    addPermutaToStock: boolean
  ) => Promise<void>;
}

const CASH_METHODS: CashSalePaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Permuta + Efectivo',
  'Mercado Pago',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'Otro',
];

export const NewCashSaleModal: React.FC<NewCashSaleModalProps> = ({
  vehicles,
  onClose,
  onCreateCashSale,
}) => {
  const availableVehicles = vehicles.filter(
    (v) => v.estado === 'disponible' || v.estado === 'senado'
  );
  const initialVeh = availableVehicles[0] || null;

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    initialVeh?.id || 'manual'
  );
  const [manualNombre, setManualNombre] = useState('');
  const [esConsignacion, setEsConsignacion] = useState<boolean>(
    isVehicleConsignacion(initialVeh)
  );
  const [costoInversion, setCostoInversion] = useState<string>(
    initialVeh ? String(initialVeh.costo) : ''
  );
  const [precioVenta, setPrecioVenta] = useState<string>(
    initialVeh ? String(initialVeh.precioContado) : ''
  );
  const [fechaVenta, setFechaVenta] = useState(getTodayISO());
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteDni, setClienteDni] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [metodoPago, setMetodoPago] = useState<CashSalePaymentMethod>('Efectivo');

  const [permutaDesc, setPermutaDesc] = useState('');
  const [permutaValor, setPermutaValor] = useState('0');
  const [addPermutaToStock, setAddPermutaToStock] = useState(true);

  const [observaciones, setObservaciones] = useState('');
  const [emitReceipt, setEmitReceipt] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId]
  );

  const handleVehicleChange = (id: string) => {
    setSelectedVehicleId(id);
    const v = vehicles.find((item) => item.id === id);
    if (v) {
      setCostoInversion(String(v.costo));
      setPrecioVenta(String(v.precioContado));
      setEsConsignacion(isVehicleConsignacion(v));
      if (v.estado === 'senado' && v.reserva) {
        setClienteNombre(v.reserva.interesado);
        setClienteTelefono(v.reserva.telefono || '');
      }
    } else {
      setEsConsignacion(false);
    }
  };

  const costoNum = Math.max(0, Number(costoInversion) || 0);
  const precioNum = Math.max(0, Number(precioVenta) || 0);
  const gananciaNeta = precioNum - costoNum;
  const roiPorcentaje =
    !esConsignacion && costoNum > 0
      ? Math.round((gananciaNeta / costoNum) * 100)
      : 0;

  const isPermuta = metodoPago === 'Permuta + Efectivo';
  const permutaValorNum = isPermuta ? Math.max(0, Number(permutaValor) || 0) : 0;
  const efectivoRestante = Math.max(0, precioNum - permutaValorNum);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedVehicleId === 'manual' && !manualNombre.trim()) {
      setError('Ingresá el nombre o modelo del vehículo vendido.');
      return;
    }
    if (precioNum <= 0) {
      setError('Ingresá un precio de venta válido.');
      return;
    }
    if (isPermuta && (!permutaDesc.trim() || permutaValorNum <= 0)) {
      setError('Completá la descripción y valor de toma de la permuta.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const stockPermutaId =
        isPermuta && addPermutaToStock ? `veh-permuta-${Date.now()}` : undefined;

      const sale: CashSale = {
        id: `cash-${Date.now()}`,
        fechaVenta,
        vehiculoId: selectedVehicle ? selectedVehicle.id : 'manual',
        vehiculoNombre: selectedVehicle
          ? selectedVehicle.nombre
          : manualNombre.trim().toUpperCase(),
        esConsignacion,
        costoInversion: costoNum,
        precioVenta: precioNum,
        gananciaNeta,
        roiPorcentaje,
        clienteNombre: clienteNombre.trim().toUpperCase() || 'CONSUMIDOR FINAL',
        ...(clienteDni.trim() ? { clienteDni: clienteDni.trim() } : {}),
        ...(clienteTelefono.trim() ? { clienteTelefono: clienteTelefono.trim() } : {}),
        metodoPago,
        ...(isPermuta
          ? {
              entregaEfectivo: efectivoRestante,
              permuta: {
                descripcion: permutaDesc.trim().toUpperCase(),
                valorToma: permutaValorNum,
                agregadoAlStock: addPermutaToStock,
                ...(stockPermutaId ? { vehiculoStockId: stockPermutaId } : {}),
              },
            }
          : {
              entregaEfectivo: precioNum,
              permuta: null,
            }),
        ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
        createdAt: now,
        updatedAt: now,
      };

      await onCreateCashSale(sale, emitReceipt, isPermuta && addPermutaToStock);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la venta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <Banknote className="w-4 h-4 text-emerald-600" />
              Registrar Venta de Contado (100% Abonada)
            </h2>
            <p className="text-xs text-zinc-500">
              Recuperación inmediata del capital y cálculo automático de ganancia neta
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1.5">
              Unidad del Catálogo o Venta Rápida Manual
            </label>
            <select
              value={selectedVehicleId}
              onChange={(e) => handleVehicleChange(e.target.value)}
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
            >
              {availableVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nombre} ({v.anio}) — Contado: {formatARS(v.precioContado)}
                  {isVehicleConsignacion(v) ? ' [CONSIGNACIÓN]' : ''}
                </option>
              ))}
              <option value="manual">+ Carga rápida manual (unidad fuera de stock)</option>
            </select>
          </div>

          {selectedVehicleId === 'manual' && (
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Modelo / Descripción de la Unidad *
              </label>
              <input
                type="text"
                required
                value={manualNombre}
                onChange={(e) => setManualNombre(e.target.value)}
                placeholder="Ej: HONDA WAVE 110cc 2022"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
              />
            </div>
          )}

          {/* Consignación Toggle */}
          <label
            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs cursor-pointer ${
              esConsignacion
                ? 'bg-purple-50 border-purple-200 text-purple-900'
                : 'bg-zinc-50 border-zinc-200 text-zinc-700'
            }`}
          >
            <span className="flex items-center gap-2 font-semibold">
              <Handshake className="w-4 h-4 text-purple-600" />
              Unidad en Consignación (no suma a capital propio; solo suma tu ganancia)
            </span>
            <input
              type="checkbox"
              checked={esConsignacion}
              onChange={(e) => setEsConsignacion(e.target.checked)}
              className="accent-purple-600 w-4 h-4"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                {esConsignacion
                  ? 'Monto a rendir al dueño ($) *'
                  : 'Costo / Inversión ($) *'}
              </label>
              <input
                type="number"
                required
                min={0}
                value={costoInversion}
                onChange={(e) => setCostoInversion(e.target.value)}
                placeholder="1000000"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Precio de Venta Contado ($) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={precioVenta}
                onChange={(e) => setPrecioVenta(e.target.value)}
                placeholder="1300000"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Fecha de Venta
              </label>
              <input
                type="date"
                required
                value={fechaVenta}
                onChange={(e) => setFechaVenta(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              />
            </div>
          </div>

          {/* Live Trio Preview */}
          <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 grid grid-cols-3 gap-3 text-center">
            <div>
              <span className="block text-[10px] text-zinc-500 uppercase font-semibold">
                {esConsignacion ? 'Inversión Propia' : 'Inversión (Costo)'}
              </span>
              <span className="text-sm font-bold text-zinc-900 mt-0.5 block">
                {esConsignacion ? formatARS(0) : formatARS(costoNum)}
              </span>
            </div>
            <div>
              <span
                className={`block text-[10px] uppercase font-semibold ${
                  esConsignacion ? 'text-purple-700' : 'text-blue-700'
                }`}
              >
                {esConsignacion ? 'A rendir al dueño' : 'Recuperado (100%)'}
              </span>
              <span
                className={`text-sm font-bold mt-0.5 block ${
                  esConsignacion ? 'text-purple-700' : 'text-blue-700'
                }`}
              >
                {formatARS(costoNum)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-emerald-700 uppercase font-semibold flex items-center justify-center gap-1">
                <TrendingUp className="w-3 h-3" />{' '}
                {esConsignacion
                  ? 'Tu Ganancia Neta'
                  : `Ganancia Neta (${roiPorcentaje}% ROI)`}
              </span>
              <span
                className={`text-sm font-extrabold mt-0.5 block ${
                  gananciaNeta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {formatARS(gananciaNeta)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Nombre del Cliente (opcional)
              </label>
              <input
                type="text"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="Ej: JUAN PEREZ (o Consumidor Final)"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Teléfono (WhatsApp para comprobante)
              </label>
              <input
                type="text"
                value={clienteTelefono}
                onChange={(e) => setClienteTelefono(e.target.value)}
                placeholder="3858..."
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                D.N.I. (opcional)
              </label>
              <input
                type="text"
                value={clienteDni}
                onChange={(e) => setClienteDni(e.target.value)}
                placeholder="Opcional"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Método de Pago
              </label>
              <select
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value as CashSalePaymentMethod)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              >
                {CASH_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isPermuta && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 space-y-3">
              <div className="text-xs font-semibold text-blue-900 flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5" />
                Permuta + Efectivo (Efectivo a recibir: {formatARS(efectivoRestante)})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={permutaDesc}
                  onChange={(e) => setPermutaDesc(e.target.value)}
                  placeholder="Vehículo recibido en permuta"
                  className="sm:col-span-2 bg-white border border-blue-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                />
                <input
                  type="number"
                  min={0}
                  value={permutaValor}
                  onChange={(e) => setPermutaValor(e.target.value)}
                  placeholder="Valor de toma $"
                  className="bg-white border border-blue-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-900"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-blue-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addPermutaToStock}
                  onChange={(e) => setAddPermutaToStock(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>
                  Sumar vehículo tomado al Stock/Catálogo como Disponible (Costo:{' '}
                  {formatARS(permutaValorNum)})
                </span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
              Observaciones
            </label>
            <input
              type="text"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej: Se entregó con 08 firmado y verificación..."
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={emitReceipt}
              onChange={(e) => setEmitReceipt(e.target.checked)}
              className="accent-emerald-600"
            />
            <span>Generar Comprobante Oficial de Contado al guardar (para descargar o enviar por WhatsApp)</span>
          </label>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shadow-md shadow-emerald-600/20"
            >
              {saving ? 'Registrando...' : 'Confirmar Venta de Contado'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
