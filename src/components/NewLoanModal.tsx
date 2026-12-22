import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Calendar, Layers, HandCoins } from 'lucide-react';
import { ClientOperation, Installment } from '../types';
import { addMonthsISO, formatARS, getTodayISO } from '../utils/formatters';

interface NewLoanModalProps {
  onClose: () => void;
  onCreateLoan: (operation: ClientOperation) => Promise<void>;
}

export const NewLoanModal: React.FC<NewLoanModalProps> = ({
  onClose,
  onCreateLoan,
}) => {
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteDni, setClienteDni] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [clienteDomicilio, setClienteDomicilio] = useState('');
  const [observacionesLegales, setObservacionesLegales] = useState('PAGARÉ');

  const [concepto, setConcepto] = useState('PRÉSTAMO PERSONAL');
  const [fechaPrestamo, setFechaPrestamo] = useState(getTodayISO());
  const [capitalPrestado, setCapitalPrestado] = useState<string>('');

  const [planMode, setPlanMode] = useState<'iguales' | 'personalizado'>('iguales');
  const [cantidadCuotas, setCantidadCuotas] = useState<number>(6);
  const [interesTotalPct, setInteresTotalPct] = useState<string>('30');
  const [primerVencimiento, setPrimerVencimiento] = useState<string>(
    addMonthsISO(getTodayISO(), 1)
  );
  const [customCuotas, setCustomCuotas] = useState<Installment[]>([
    {
      numero: 1,
      monto: 0,
      fechaVencimiento: addMonthsISO(getTodayISO(), 1),
      estado: 'pendiente',
    },
  ]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const capitalNum = Math.max(0, Number(capitalPrestado) || 0);
  const interesPctNum = Math.max(0, Number(interesTotalPct) || 0);
  const totalConInteres = Math.round(capitalNum * (1 + interesPctNum / 100));

  const generatedEqualCuotas: Installment[] = useMemo(() => {
    const n = Math.max(1, cantidadCuotas);
    const baseQuota = Math.floor(totalConInteres / n);
    const remainder = totalConInteres - baseQuota * n;
    return Array.from({ length: n }, (_, idx) => ({
      numero: idx + 1,
      monto: idx === 0 ? baseQuota + remainder : baseQuota,
      fechaVencimiento: addMonthsISO(primerVencimiento, idx),
      estado: 'pendiente' as const,
    }));
  }, [cantidadCuotas, totalConInteres, primerVencimiento]);

  const activeCuotas =
    planMode === 'iguales' ? generatedEqualCuotas : customCuotas;
  const totalADevolver = activeCuotas.reduce((acc, c) => acc + c.monto, 0);
  const gananciaInteres = totalADevolver - capitalNum;

  const switchToCustom = () => {
    setCustomCuotas(generatedEqualCuotas);
    setPlanMode('personalizado');
  };

  const addCustomCuota = () => {
    const last = customCuotas[customCuotas.length - 1];
    const nextDate = last
      ? addMonthsISO(last.fechaVencimiento, 1)
      : addMonthsISO(fechaPrestamo, 1);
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
    if (!clienteNombre.trim() || !clienteTelefono.trim()) {
      setError('Completá al menos el Nombre y Teléfono del cliente.');
      return;
    }
    if (capitalNum <= 0) {
      setError('Ingresá un capital prestado mayor a $0.');
      return;
    }
    if (activeCuotas.length === 0 || totalADevolver <= 0) {
      setError('Definí al menos 1 cuota válida a devolver.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const loanOp: ClientOperation = {
        id: `loan-${Date.now()}`,
        tipoOperacion: 'prestamo',
        clienteNombre: clienteNombre.trim().toUpperCase(),
        clienteDni: clienteDni.trim() || '—',
        clienteTelefono: clienteTelefono.trim(),
        clienteDomicilio: clienteDomicilio.trim(),
        observacionesLegales: observacionesLegales.trim(),
        vehiculoId: `prestamo-${Date.now()}`,
        vehiculoNombre: concepto.trim().toUpperCase() || 'PRÉSTAMO PERSONAL',
        vehiculoCosto: capitalNum,
        vehiculoPrecioContado: capitalNum,
        esConsignacion: false,
        fechaVenta: fechaPrestamo,
        precioTotal: totalADevolver,
        entregaInicial: 0,
        entregaEfectivo: 0,
        permuta: null,
        permutas: [],
        saldoFinanciado: totalADevolver,
        cuotas: activeCuotas.map((c, i) => ({ ...c, numero: i + 1 })),
        estado: 'activo',
        createdAt: now,
        updatedAt: now,
      };
      await onCreateLoan(loanOp);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el préstamo.');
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
              <HandCoins className="w-4 h-4 text-indigo-600" />
              Registrar Nuevo Préstamo
            </h2>
            <p className="text-xs text-zinc-500">
              Se guarda en la sección independiente de Préstamos sin mezclar con vehículos ni stock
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
          {/* Datos Cliente */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Nombre Completo *
              </label>
              <input
                type="text"
                required
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="Ej: ROLLI ROBERTO"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                D.N.I.
              </label>
              <input
                type="text"
                value={clienteDni}
                onChange={(e) => setClienteDni(e.target.value)}
                placeholder="Opcional"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Teléfono (WhatsApp) *
              </label>
              <input
                type="text"
                required
                value={clienteTelefono}
                onChange={(e) => setClienteTelefono(e.target.value)}
                placeholder="3858..."
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Domicilio
              </label>
              <input
                type="text"
                value={clienteDomicilio}
                onChange={(e) => setClienteDomicilio(e.target.value)}
                placeholder="Opcional"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Garantía / Observaciones
              </label>
              <input
                type="text"
                value={observacionesLegales}
                onChange={(e) => setObservacionesLegales(e.target.value)}
                placeholder="PAGARÉ"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
          </div>

          {/* Capital y Concepto */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-zinc-200">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Concepto / Referencia
              </label>
              <input
                type="text"
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Fecha del Préstamo
              </label>
              <input
                type="date"
                value={fechaPrestamo}
                onChange={(e) => setFechaPrestamo(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                Capital Prestado ($) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={capitalPrestado}
                onChange={(e) => setCapitalPrestado(e.target.value)}
                placeholder="1000000"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm font-bold text-zinc-900"
              />
            </div>
          </div>

          {/* Plan de Cuotas */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlanMode('iguales')}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                  planMode === 'iguales'
                    ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Cuotas Iguales
              </button>
              <button
                type="button"
                onClick={switchToCustom}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                  planMode === 'personalizado'
                    ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Cuotas Personalizadas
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
                    onChange={(e) =>
                      setCantidadCuotas(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Recargo / Interés Total (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={interesTotalPct}
                    onChange={(e) => setInteresTotalPct(e.target.value)}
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
                    Editá cada cuota individualmente
                  </span>
                  <button
                    type="button"
                    onClick={addCustomCuota}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Agregar Cuota
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {customCuotas.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-14 text-xs font-semibold text-zinc-600">
                        #{idx + 1}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={c.monto}
                        onChange={(e) =>
                          updateCustomCuota(idx, {
                            monto: Number(e.target.value) || 0,
                          })
                        }
                        className="flex-1 bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                      />
                      <input
                        type="date"
                        value={c.fechaVencimiento}
                        onChange={(e) =>
                          updateCustomCuota(idx, {
                            fechaVencimiento: e.target.value,
                          })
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

            {/* Resumen */}
            <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <span className="block text-[10px] uppercase font-semibold text-indigo-800">
                  Capital Prestado
                </span>
                <span className="text-sm font-bold text-zinc-900">
                  {formatARS(capitalNum)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-semibold text-indigo-800">
                  Total a Devolver ({activeCuotas.length} ctas)
                </span>
                <span className="text-sm font-bold text-indigo-700">
                  {formatARS(totalADevolver)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-semibold text-emerald-800">
                  Interés / Ganancia
                </span>
                <span className="text-sm font-extrabold text-emerald-700">
                  {formatARS(gananciaInteres)}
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
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shadow-md shadow-indigo-600/20"
            >
              {saving ? 'Guardando...' : 'Confirmar Préstamo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
