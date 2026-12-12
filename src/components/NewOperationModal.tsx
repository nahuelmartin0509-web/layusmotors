import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Calendar, Layers } from 'lucide-react';
import {
  ClientOperation,
  Installment,
  PaymentMethod,
  Vehicle,
} from '../types';
import { addMonthsISO, formatARS, getTodayISO } from '../utils/formatters';

export interface PrefillSaleData {
  vehicle?: Vehicle | null;
  precioTotal?: number;
  entregaInicial?: number;
  cuotas?: Installment[];
}

interface NewOperationModalProps {
  vehicles: Vehicle[];
  prefill?: PrefillSaleData | null;
  onClose: () => void;
  onCreateOperation: (
    operation: ClientOperation,
    emitInitialReceipt: boolean,
    initialMethod: PaymentMethod
  ) => Promise<void>;
}

export const NewOperationModal: React.FC<NewOperationModalProps> = ({
  vehicles,
  prefill,
  onClose,
  onCreateOperation,
}) => {
  const availableVehicles = vehicles.filter(
    (v) => v.estado === 'disponible' || v.estado === 'senado'
  );

  const initialVeh = prefill?.vehicle || availableVehicles[0] || null;

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    initialVeh?.id || 'manual'
  );
  const [manualVehicleName, setManualVehicleName] = useState('');
  const [manualVehicleCost, setManualVehicleCost] = useState('0');

  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteDni, setClienteDni] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteDomicilio, setClienteDomicilio] = useState('');
  const [observacionesLegales, setObservacionesLegales] = useState('NIL - PAGARÉ');

  const [fechaVenta, setFechaVenta] = useState(getTodayISO());
  const [precioTotal, setPrecioTotal] = useState<string>(
    prefill?.precioTotal
      ? String(prefill.precioTotal)
      : initialVeh
        ? String(initialVeh.precioContado)
        : ''
  );
  const [entregaInicial, setEntregaInicial] = useState<string>(
    prefill?.entregaInicial !== undefined ? String(prefill.entregaInicial) : '0'
  );

  const [planMode, setPlanMode] = useState<'iguales' | 'personalizado'>(
    prefill?.cuotas && prefill.cuotas.length > 0 ? 'personalizado' : 'iguales'
  );
  const [cantidadCuotas, setCantidadCuotas] = useState<number>(6);
  const [primerVencimiento, setPrimerVencimiento] = useState<string>(
    addMonthsISO(getTodayISO(), 1)
  );
  const [recargoPorcentaje, setRecargoPorcentaje] = useState<string>('0');

  const [customCuotas, setCustomCuotas] = useState<Installment[]>(
    prefill?.cuotas && prefill.cuotas.length > 0
      ? prefill.cuotas
      : [
          {
            numero: 1,
            monto: 0,
            fechaVencimiento: addMonthsISO(getTodayISO(), 1),
            estado: 'pendiente',
          },
        ]
  );

  const [emitInitialReceipt, setEmitInitialReceipt] = useState(true);
  const [initialMethod, setInitialMethod] = useState<PaymentMethod>('Efectivo');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId]
  );

  const handleVehicleSelect = (id: string) => {
    setSelectedVehicleId(id);
    const v = vehicles.find((item) => item.id === id);
    if (v) {
      setPrecioTotal(String(v.precioContado));
      if (v.estado === 'senado' && v.reserva) {
        setClienteNombre(v.reserva.interesado);
        setClienteTelefono(v.reserva.telefono || '');
        setEntregaInicial(String(v.reserva.montoSena));
      }
    }
  };

  const precioTotalNum = Number(precioTotal) || 0;
  const entregaNum = Number(entregaInicial) || 0;
  const saldoBase = Math.max(0, precioTotalNum - entregaNum);
  const recargoNum = Number(recargoPorcentaje) || 0;
  const saldoConRecargo = Math.round(saldoBase * (1 + recargoNum / 100));

  const generatedEqualCuotas: Installment[] = useMemo(() => {
    const n = Math.max(1, cantidadCuotas);
    const baseQuota = Math.floor(saldoConRecargo / n);
    const remainder = saldoConRecargo - baseQuota * n;
    return Array.from({ length: n }, (_, idx) => ({
      numero: idx + 1,
      monto: idx === 0 ? baseQuota + remainder : baseQuota,
      fechaVencimiento: addMonthsISO(primerVencimiento, idx),
      estado: 'pendiente' as const,
    }));
  }, [cantidadCuotas, saldoConRecargo, primerVencimiento]);

  const activeCuotas =
    planMode === 'iguales' ? generatedEqualCuotas : customCuotas;

  const sumaCuotas = activeCuotas.reduce((acc, c) => acc + c.monto, 0);

  const switchToCustomFromEqual = () => {
    setCustomCuotas(generatedEqualCuotas);
    setPlanMode('personalizado');
  };

  const addCustomCuota = () => {
    const last = customCuotas[customCuotas.length - 1];
    const nextDate = last
      ? addMonthsISO(last.fechaVencimiento, 1)
      : addMonthsISO(fechaVenta, 1);
    setCustomCuotas((prev) => [
      ...prev,
      {
        numero: prev.length + 1,
        monto: last ? last.monto : 0,
        fechaVencimiento: nextDate,
        estado: 'pendiente',
      },
    ]);
  };

  const updateCustomCuota = (
    idx: number,
    patch: Partial<Pick<Installment, 'monto' | 'fechaVencimiento'>>
  ) => {
    setCustomCuotas((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    );
  };

  const removeCustomCuota = (idx: number) => {
    setCustomCuotas((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((c, i) => ({ ...c, numero: i + 1 }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteNombre.trim() || !clienteDni.trim() || !clienteTelefono.trim()) {
      setError('Completá Nombre, D.N.I. y Teléfono del cliente.');
      return;
    }
    if (selectedVehicleId === 'manual' && !manualVehicleName.trim()) {
      setError('Ingresá el nombre de la unidad.');
      return;
    }
    if (precioTotalNum <= 0) {
      setError('Ingresá un precio total válido.');
      return;
    }
    if (saldoBase > 0 && activeCuotas.length === 0) {
      setError('Debe haber al menos 1 cuota para el saldo financiado.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const opId = `op-${Date.now()}`;
      const finalCuotas =
        saldoBase === 0 && sumaCuotas === 0
          ? []
          : activeCuotas.map((c, i) => ({ ...c, numero: i + 1 }));

      const operation: ClientOperation = {
        id: opId,
        clienteNombre: clienteNombre.trim().toUpperCase(),
        clienteDni: clienteDni.trim(),
        clienteTelefono: clienteTelefono.trim(),
        clienteDomicilio: clienteDomicilio.trim(),
        observacionesLegales: observacionesLegales.trim(),
        vehiculoId: selectedVehicle ? selectedVehicle.id : `veh-manual-${Date.now()}`,
        vehiculoNombre: selectedVehicle
          ? selectedVehicle.nombre
          : manualVehicleName.trim().toUpperCase(),
        vehiculoCosto: selectedVehicle
          ? selectedVehicle.costo
          : Number(manualVehicleCost) || 0,
        vehiculoPrecioContado: selectedVehicle
          ? selectedVehicle.precioContado
          : precioTotalNum,
        fechaVenta,
        precioTotal: entregaNum + sumaCuotas,
        entregaInicial: entregaNum,
        saldoFinanciado: sumaCuotas,
        cuotas: finalCuotas,
        createdAt: now,
        updatedAt: now,
      };

      await onCreateOperation(
        operation,
        emitInitialReceipt && entregaNum > 0,
        initialMethod
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar operación.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              Nueva Operación / Venta Financiada
            </h2>
            <p className="text-xs text-zinc-500">
              Vinculá una unidad del stock y generá un plan de cuotas flexible
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* 1. Unidad */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              1. Unidad del Catálogo
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <select
                  value={selectedVehicleId}
                  onChange={(e) => handleVehicleSelect(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                >
                  {availableVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nombre} ({v.anio}) — {formatARS(v.precioContado)} [
                      {v.estado === 'senado' ? 'SEÑADO' : 'DISPONIBLE'}]
                    </option>
                  ))}
                  <option value="manual">+ Cargar unidad manual (fuera de stock)</option>
                </select>
              </div>
              {selectedVehicleId === 'manual' && (
                <>
                  <input
                    type="text"
                    placeholder="Nombre de la unidad"
                    value={manualVehicleName}
                    onChange={(e) => setManualVehicleName(e.target.value)}
                    className="bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900"
                  />
                  <input
                    type="number"
                    placeholder="Costo inversión ($)"
                    value={manualVehicleCost}
                    onChange={(e) => setManualVehicleCost(e.target.value)}
                    className="bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900"
                  />
                </>
              )}
            </div>
          </div>

          {/* 2. Datos del Cliente */}
          <div className="space-y-3 pt-2 border-t border-zinc-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              2. Datos del Cliente
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={clienteNombre}
                  onChange={(e) => setClienteNombre(e.target.value)}
                  placeholder="APELLIDO Y NOMBRE"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">D.N.I. *</label>
                <input
                  type="text"
                  required
                  value={clienteDni}
                  onChange={(e) => setClienteDni(e.target.value)}
                  placeholder="35.240.156"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Teléfono (WhatsApp) *
                </label>
                <input
                  type="text"
                  required
                  value={clienteTelefono}
                  onChange={(e) => setClienteTelefono(e.target.value)}
                  placeholder="3858487133"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Domicilio
                </label>
                <input
                  type="text"
                  value={clienteDomicilio}
                  onChange={(e) => setClienteDomicilio(e.target.value)}
                  placeholder="Calle, Altura, Barrio - TRH"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Observaciones Legales / Garantía
                </label>
                <input
                  type="text"
                  value={observacionesLegales}
                  onChange={(e) => setObservacionesLegales(e.target.value)}
                  placeholder="NIL - PAGARÉ"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
            </div>
          </div>

          {/* 3. Estructura Financiera */}
          <div className="space-y-3 pt-2 border-t border-zinc-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              3. Estructura Financiera y Plan de Cuotas
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Fecha de Venta
                </label>
                <input
                  type="date"
                  value={fechaVenta}
                  onChange={(e) => setFechaVenta(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Precio Base / Venta ($) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={precioTotal}
                  onChange={(e) => setPrecioTotal(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Entrega Inicial ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={entregaInicial}
                  onChange={(e) => setEntregaInicial(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                />
              </div>
            </div>

            {entregaNum > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-emerald-900">
                  <input
                    type="checkbox"
                    checked={emitInitialReceipt}
                    onChange={(e) => setEmitInitialReceipt(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  <span>Emitir comprobante oficial por la Entrega Inicial</span>
                </label>
                {emitInitialReceipt && (
                  <select
                    value={initialMethod}
                    onChange={(e) => setInitialMethod(e.target.value as PaymentMethod)}
                    className="bg-white border border-emerald-300 rounded-lg px-2.5 py-1 text-xs text-zinc-900"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Mercado Pago">Mercado Pago</option>
                    <option value="Tarjeta Débito">Tarjeta Débito</option>
                  </select>
                )}
              </div>
            )}

            {/* Mode Switcher */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPlanMode('iguales')}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                  planMode === 'iguales'
                    ? 'bg-red-50 border-[#DC2626] text-[#DC2626]'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Cuotas Iguales
              </button>
              <button
                type="button"
                onClick={switchToCustomFromEqual}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                  planMode === 'personalizado'
                    ? 'bg-red-50 border-[#DC2626] text-[#DC2626]'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Cuotas Personalizadas / Escalonadas
              </button>
            </div>

            {planMode === 'iguales' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-zinc-50 border border-zinc-200 rounded-xl p-4">
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Cantidad de Cuotas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={cantidadCuotas}
                    onChange={(e) => setCantidadCuotas(Number(e.target.value))}
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Recargo Financiación (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={recargoPorcentaje}
                    onChange={(e) => setRecargoPorcentaje(e.target.value)}
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    1er Vencimiento
                  </label>
                  <input
                    type="date"
                    value={primerVencimiento}
                    onChange={(e) => setPrimerVencimiento(e.target.value)}
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-600">
                    Editá cada cuota individualmente (monto y vencimiento)
                  </span>
                  <button
                    type="button"
                    onClick={addCustomCuota}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Agregar Cuota
                  </button>
                </div>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {customCuotas.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-16 text-xs font-semibold text-zinc-600">
                        Cuota {idx + 1}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={c.monto}
                        onChange={(e) =>
                          updateCustomCuota(idx, { monto: Number(e.target.value) || 0 })
                        }
                        className="flex-1 bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                        placeholder="Monto $"
                      />
                      <input
                        type="date"
                        value={c.fechaVencimiento}
                        onChange={(e) =>
                          updateCustomCuota(idx, { fechaVencimiento: e.target.value })
                        }
                        className="bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                      />
                      {customCuotas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCustomCuota(idx)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Summary Bar */}
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <span className="block text-[11px] text-zinc-500">Entrega Inicial</span>
                <span className="text-sm font-bold text-zinc-900">
                  {formatARS(entregaNum)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-zinc-500">
                  Saldo Financiado ({activeCuotas.length} ctas)
                </span>
                <span className="text-sm font-bold text-amber-600">
                  {formatARS(sumaCuotas)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-zinc-500">Total Operación</span>
                <span className="text-sm font-bold text-emerald-600">
                  {formatARS(entregaNum + sumaCuotas)}
                </span>
              </div>
            </div>
          </div>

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
              className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shadow-md shadow-[#DC2626]/20"
            >
              {saving ? 'Registrando...' : 'Confirmar Venta y Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
