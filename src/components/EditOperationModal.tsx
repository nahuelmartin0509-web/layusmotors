import React, { useState } from 'react';
import { X, Plus, Trash2, Save, Repeat, Handshake } from 'lucide-react';
import {
  ClientOperation,
  ConsignmentProfitMode,
  Installment,
  InstallmentStatus,
  OperationType,
  Vehicle,
} from '../types';
import { addMonthsISO, formatARS, getTodayISO } from '../utils/formatters';
import { isLoanOperation, isOperationConsignacion } from '../utils/finance';

interface EditOperationModalProps {
  operation: ClientOperation;
  vehicles?: Vehicle[];
  onClose: () => void;
  onSave: (updatedOperation: ClientOperation) => Promise<void>;
}

export const EditOperationModal: React.FC<EditOperationModalProps> = ({
  operation,
  vehicles = [],
  onClose,
  onSave,
}) => {
  const [clienteNombre, setClienteNombre] = useState(operation.clienteNombre);
  const [clienteDni, setClienteDni] = useState(operation.clienteDni);
  const [clienteTelefono, setClienteTelefono] = useState(operation.clienteTelefono);
  const [clienteDomicilio, setClienteDomicilio] = useState(
    operation.clienteDomicilio || ''
  );
  const [observacionesLegales, setObservacionesLegales] = useState(
    operation.observacionesLegales || ''
  );

  const [tipoOperacion, setTipoOperacion] = useState<OperationType>(
    isLoanOperation(operation) ? 'prestamo' : 'vehiculo'
  );
  const [vehiculoNombre, setVehiculoNombre] = useState(operation.vehiculoNombre);
  const [fechaVenta, setFechaVenta] = useState(operation.fechaVenta);
  const [esConsignacion, setEsConsignacion] = useState<boolean>(
    isOperationConsignacion(operation, vehicles)
  );
  const [modoConsignacion, setModoConsignacion] =
    useState<ConsignmentProfitMode>(
      operation.modoConsignacion || 'primero_dueno'
    );
  const [vehiculoCosto, setVehiculoCosto] = useState<string>(
    String(operation.vehiculoCosto || 0)
  );

  const existingPermutas =
    operation.permutas && operation.permutas.length > 0
      ? operation.permutas
      : operation.permuta
        ? [operation.permuta]
        : [];

  const initialEfectivo =
    operation.entregaEfectivo !== undefined
      ? operation.entregaEfectivo
      : Math.max(
          0,
          operation.entregaInicial -
            existingPermutas.reduce((acc, p) => acc + (p.valorToma || 0), 0)
        );

  const [entregaEfectivo, setEntregaEfectivo] = useState<string>(
    String(initialEfectivo)
  );
  const [hasPermuta, setHasPermuta] = useState(existingPermutas.length > 0);
  const [permutasList, setPermutasList] = useState<
    Array<{
      descripcion: string;
      valorToma: string;
      agregadoAlStock: boolean;
      vehiculoStockId?: string;
    }>
  >(
    existingPermutas.length > 0
      ? existingPermutas.map((p) => ({
          descripcion: p.descripcion,
          valorToma: String(p.valorToma),
          agregadoAlStock: Boolean(p.agregadoAlStock),
          vehiculoStockId: p.vehiculoStockId,
        }))
      : [{ descripcion: '', valorToma: '0', agregadoAlStock: true }]
  );

  const [cuotas, setCuotas] = useState<Installment[]>(
    operation.cuotas.map((c) => ({ ...c }))
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const efectivoNum = Math.max(0, Number(entregaEfectivo) || 0);
  const permutaNum = hasPermuta
    ? permutasList.reduce(
        (acc, p) => acc + Math.max(0, Number(p.valorToma) || 0),
        0
      )
    : 0;
  const entregaTotal = efectivoNum + permutaNum;
  const sumaCuotas = cuotas.reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
  const precioTotalCalculado = entregaTotal + sumaCuotas;
  const costoNum = Math.max(0, Number(vehiculoCosto) || 0);
  const gananciaConsignacionCalculada = Math.max(
    0,
    precioTotalCalculado - costoNum
  );

  const addCuota = () => {
    const last = cuotas[cuotas.length - 1];
    const nextDate = last
      ? addMonthsISO(last.fechaVencimiento, 1)
      : addMonthsISO(fechaVenta || getTodayISO(), 1);
    setCuotas((prev) => [
      ...prev,
      {
        numero: prev.length + 1,
        monto: last ? last.monto : 0,
        fechaVencimiento: nextDate,
        estado: 'pendiente',
      },
    ]);
  };

  const updateCuota = (
    idx: number,
    patch: Partial<
      Pick<Installment, 'monto' | 'fechaVencimiento' | 'estado' | 'fechaPagoReal'>
    >
  ) => {
    setCuotas((prev) =>
      prev.map((c, i) => {
        if (i !== idx) return c;
        const next: Installment = { ...c, ...patch };
        if (patch.estado === 'pendiente') {
          delete next.fechaPagoReal;
          delete next.metodoPago;
        } else if (
          (patch.estado === 'abonada' || patch.estado === 'adelantada') &&
          !next.fechaPagoReal
        ) {
          const todayISO = getTodayISO();
          const isPastMonth =
            next.fechaVencimiento.slice(0, 7) < todayISO.slice(0, 7);
          next.fechaPagoReal = isPastMonth ? next.fechaVencimiento : todayISO;
          next.metodoPago = next.metodoPago || 'Transferencia';
        }
        return next;
      })
    );
  };

  const removeCuota = (idx: number) => {
    setCuotas((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((c, i) => ({ ...c, numero: i + 1 }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteNombre.trim() || !clienteDni.trim() || !clienteTelefono.trim()) {
      setError('Nombre, D.N.I. y Teléfono son obligatorios.');
      return;
    }
    if (
      hasPermuta &&
      permutasList.some(
        (p) => !p.descripcion.trim() || (Number(p.valorToma) || 0) <= 0
      )
    ) {
      setError('Completá la descripción y valor de toma de cada permuta.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const normalizedCuotas = cuotas.map((c, idx) => ({
        ...c,
        numero: idx + 1,
        monto: Math.max(0, Number(c.monto) || 0),
      }));

      const builtPermutas = hasPermuta
        ? permutasList.map((p, idx) => {
            const val = Math.max(0, Number(p.valorToma) || 0);
            const stockId = p.agregadoAlStock
              ? p.vehiculoStockId || `veh-permuta-${Date.now()}-${idx}`
              : undefined;
            return {
              descripcion: p.descripcion.trim().toUpperCase(),
              valorToma: val,
              agregadoAlStock: p.agregadoAlStock,
              ...(stockId ? { vehiculoStockId: stockId } : {}),
            };
          })
        : [];

      const finalEsConsignacion =
        tipoOperacion === 'prestamo' ? false : esConsignacion;

      const updated: ClientOperation = {
        ...operation,
        tipoOperacion,
        clienteNombre: clienteNombre.trim().toUpperCase(),
        clienteDni: clienteDni.trim(),
        clienteTelefono: clienteTelefono.trim(),
        clienteDomicilio: clienteDomicilio.trim(),
        observacionesLegales: observacionesLegales.trim(),
        vehiculoNombre: vehiculoNombre.trim().toUpperCase(),
        vehiculoCosto: costoNum,
        esConsignacion: finalEsConsignacion,
        ...(finalEsConsignacion
          ? {
              modoConsignacion,
              gananciaConsignacion: gananciaConsignacionCalculada,
            }
          : {
              modoConsignacion: undefined,
              gananciaConsignacion: undefined,
            }),
        fechaVenta,
        entregaEfectivo: efectivoNum,
        entregaInicial: entregaTotal,
        permuta: builtPermutas[0] || null,
        permutas: builtPermutas,
        saldoFinanciado: sumaCuotas,
        precioTotal: precioTotalCalculado,
        cuotas: normalizedCuotas,
      };

      await onSave(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar la operación.');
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
              Editar Operación — {operation.clienteNombre}
            </h2>
            <p className="text-xs text-zinc-500">
              Corregí datos del cliente, costo, entrega, permuta o fechas de cuotas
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
          {/* Cliente */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              1. Datos del Cliente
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
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">D.N.I. *</label>
                <input
                  type="text"
                  required
                  value={clienteDni}
                  onChange={(e) => setClienteDni(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900"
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
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">Domicilio</label>
                <input
                  type="text"
                  value={clienteDomicilio}
                  onChange={(e) => setClienteDomicilio(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Observaciones / Pagaré
                </label>
                <input
                  type="text"
                  value={observacionesLegales}
                  onChange={(e) => setObservacionesLegales(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-900"
                />
              </div>
            </div>
          </div>

          {/* Unidad, Costo y Entrega */}
          <div className="space-y-3 pt-2 border-t border-zinc-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              2. Operación, Costo Total y Entrega
            </h3>
            {/* Tipo de Operación: Vehículo vs Préstamo */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTipoOperacion('vehiculo')}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  tipoOperacion === 'vehiculo'
                    ? 'bg-red-50 border-[#DC2626] text-[#DC2626]'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                Financiación de Vehículo
              </button>
              <button
                type="button"
                onClick={() => {
                  setTipoOperacion('prestamo');
                  setEsConsignacion(false);
                }}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  tipoOperacion === 'prestamo'
                    ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                Préstamo de Dinero (sección aparte)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {tipoOperacion === 'prestamo'
                    ? 'Concepto / Referencia'
                    : 'Vehículo / Unidad'}
                </label>
                <input
                  type="text"
                  required
                  value={vehiculoNombre}
                  onChange={(e) => setVehiculoNombre(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {tipoOperacion === 'prestamo'
                    ? 'Fecha del Préstamo'
                    : 'Fecha de Venta'}
                </label>
                <input
                  type="date"
                  required
                  value={fechaVenta}
                  onChange={(e) => setFechaVenta(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {tipoOperacion === 'prestamo'
                    ? 'Capital Prestado ($)'
                    : esConsignacion
                      ? 'Monto a rendir al dueño ($)'
                      : 'Costo Total del Vehículo ($)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={vehiculoCosto}
                  onChange={(e) => setVehiculoCosto(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-zinc-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Entrega en Efectivo / Transferencia ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={entregaEfectivo}
                  onChange={(e) => setEntregaEfectivo(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-zinc-900"
                />
              </div>
            </div>

            {/* Consignación Toggle (solo vehículos) */}
            {tipoOperacion !== 'prestamo' && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                esConsignacion
                  ? 'bg-purple-50/80 border-purple-200'
                  : 'bg-zinc-50 border-zinc-200'
              }`}
            >
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                  <Handshake className="w-4 h-4 text-purple-600" />
                  Operación en Consignación (unidad de tercero — solo suma tu ganancia)
                </span>
                <input
                  type="checkbox"
                  checked={esConsignacion}
                  onChange={(e) => setEsConsignacion(e.target.checked)}
                  className="accent-purple-600 w-4 h-4"
                />
              </label>

              {esConsignacion && (
                <div className="space-y-2.5 pt-2 border-t border-purple-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-purple-900 mb-1">
                        Tu Ganancia en esta Consignación ($)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={gananciaConsignacionCalculada}
                        onChange={(e) => {
                          const g = Math.max(0, Number(e.target.value) || 0);
                          setVehiculoCosto(
                            String(Math.max(0, precioTotalCalculado - g))
                          );
                        }}
                        className="w-full bg-white border border-purple-300 rounded-lg px-3 py-1.5 text-xs font-bold text-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-purple-900 mb-1">
                        Cómo computar tu ganancia en las cuotas
                      </label>
                      <select
                        value={modoConsignacion}
                        onChange={(e) =>
                          setModoConsignacion(
                            e.target.value as ConsignmentProfitMode
                          )
                        }
                        className="w-full bg-white border border-purple-300 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                      >
                        <option value="primero_dueno">
                          Primero rendir al dueño, últimas cuotas = tu ganancia (Recomendado)
                        </option>
                        <option value="proporcional">
                          Proporcional en cada cuota
                        </option>
                      </select>
                    </div>
                  </div>
                  <p className="text-[11px] text-purple-900/90 leading-relaxed">
                    A rendir al dueño: <strong>{formatARS(costoNum)}</strong> (no suma a tu inversión ni recuperación). Solo tu ganancia (
                    <strong className="text-emerald-700">
                      {formatARS(gananciaConsignacionCalculada)}
                    </strong>
                    ) computa en el Tablero Financiero.
                  </p>
                </div>
              )}
            </div>
            )}

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                  <Repeat className="w-4 h-4 text-[#DC2626]" />
                  Incluir Permuta(s) (Vehículos en parte de pago)
                </span>
                <input
                  type="checkbox"
                  checked={hasPermuta}
                  onChange={(e) => setHasPermuta(e.target.checked)}
                  className="accent-[#DC2626] w-4 h-4"
                />
              </label>

              {hasPermuta && (
                <div className="space-y-2.5 pt-2 border-t border-zinc-200">
                  {permutasList.map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white border border-zinc-200 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-zinc-700">
                          Permuta #{idx + 1}
                        </span>
                        {permutasList.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPermutasList((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-rose-600 hover:text-rose-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Quitar
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            value={p.descripcion}
                            onChange={(e) =>
                              setPermutasList((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, descripcion: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder="Descripción / Modelo"
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            min={0}
                            value={p.valorToma}
                            onChange={(e) =>
                              setPermutasList((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, valorToma: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder="Valor de toma $"
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-900"
                          />
                        </div>
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={p.agregadoAlStock}
                          onChange={(e) =>
                            setPermutasList((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, agregadoAlStock: e.target.checked }
                                  : item
                              )
                            )
                          }
                          className="accent-emerald-600"
                        />
                        <span>
                          {p.vehiculoStockId
                            ? 'Vinculado al Stock'
                            : 'Sumar al Stock como Disponible si aún no está'}
                        </span>
                      </label>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setPermutasList((prev) => [
                        ...prev,
                        { descripcion: '', valorToma: '0', agregadoAlStock: true },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-300 text-xs font-semibold text-zinc-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#DC2626]" />
                    Agregar otra permuta
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Cuotas */}
          <div className="space-y-3 pt-2 border-t border-zinc-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
                3. Plan de Cuotas ({cuotas.length})
              </h3>
              <button
                type="button"
                onClick={addCuota}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar Cuota
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {cuotas.map((c, idx) => (
                <div
                  key={idx}
                  className="bg-zinc-50 border border-zinc-200 rounded-xl p-2.5 space-y-2"
                >
                  <div className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-2 sm:col-span-1 text-xs font-bold text-zinc-600 pl-1">
                      #{idx + 1}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={c.monto}
                      onChange={(e) =>
                        updateCuota(idx, { monto: Number(e.target.value) || 0 })
                      }
                      className="col-span-5 sm:col-span-4 bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900"
                    />
                    <input
                      type="date"
                      value={c.fechaVencimiento}
                      onChange={(e) =>
                        updateCuota(idx, { fechaVencimiento: e.target.value })
                      }
                      title="Fecha de vencimiento"
                      className="col-span-5 sm:col-span-3 bg-white border border-zinc-200 rounded-lg px-2 py-1.5 text-xs text-zinc-900"
                    />
                    <select
                      value={c.estado}
                      onChange={(e) =>
                        updateCuota(idx, {
                          estado: e.target.value as InstallmentStatus,
                        })
                      }
                      className="col-span-10 sm:col-span-3 bg-white border border-zinc-200 rounded-lg px-2 py-1.5 text-xs text-zinc-900"
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="abonada">Abonada</option>
                      <option value="adelantada">Adelantada</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeCuota(idx)}
                      className="col-span-2 sm:col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                      title="Eliminar cuota"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(c.estado === 'abonada' || c.estado === 'adelantada') && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-2 sm:pl-8 text-[11px]">
                      <span className="text-zinc-500">
                        Fecha real de cobro (define en qué mes suma):
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={c.fechaPagoReal || getTodayISO()}
                          onChange={(e) =>
                            updateCuota(idx, { fechaPagoReal: e.target.value })
                          }
                          className="bg-white border border-emerald-300 rounded-lg px-2 py-1 text-[11px] text-zinc-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCuota(idx, { fechaPagoReal: c.fechaVencimiento })
                          }
                          className="text-[10px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Usar vto
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 grid grid-cols-3 gap-3 text-center">
              <div>
                <span className="block text-[10px] text-zinc-500">Entrega Total</span>
                <span className="text-sm font-bold text-zinc-900">
                  {formatARS(entregaTotal)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-zinc-500">Saldo Financiado</span>
                <span className="text-sm font-bold text-amber-600">
                  {formatARS(sumaCuotas)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-zinc-500">Precio Total</span>
                <span className="text-sm font-bold text-emerald-600">
                  {formatARS(precioTotalCalculado)}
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
              className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shadow-md shadow-[#DC2626]/20"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
