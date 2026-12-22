import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Calendar, Layers, Repeat, TrendingUp, Handshake } from 'lucide-react';
import {
  ClientOperation,
  ConsignmentProfitMode,
  Installment,
  PaymentMethod,
  Vehicle,
} from '../types';
import { addMonthsISO, formatARS, getTodayISO } from '../utils/formatters';
import { isVehicleConsignacion } from '../utils/finance';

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
  const [esConsignacion, setEsConsignacion] = useState<boolean>(
    isVehicleConsignacion(initialVeh)
  );
  const [modoConsignacion, setModoConsignacion] =
    useState<ConsignmentProfitMode>('primero_dueno');
  const [costoTotal, setCostoTotal] = useState<string>(
    initialVeh ? String(initialVeh.costo) : '0'
  );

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

  // Entrega inicial: Efectivo + Permuta
  const [entregaEfectivo, setEntregaEfectivo] = useState<string>(
    prefill?.entregaInicial !== undefined ? String(prefill.entregaInicial) : '0'
  );
  const [hasPermuta, setHasPermuta] = useState(false);
  const [permutasList, setPermutasList] = useState<
    Array<{
      descripcion: string;
      valorToma: string;
      agregadoAlStock: boolean;
    }>
  >([{ descripcion: '', valorToma: '0', agregadoAlStock: true }]);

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
      setCostoTotal(String(v.costo));
      setEsConsignacion(isVehicleConsignacion(v));
      if (v.estado === 'senado' && v.reserva) {
        setClienteNombre(v.reserva.interesado);
        setClienteTelefono(v.reserva.telefono || '');
        setEntregaEfectivo(String(v.reserva.montoSena));
      }
    } else {
      setEsConsignacion(false);
    }
  };

  const costoTotalNum = Math.max(0, Number(costoTotal) || 0);
  const precioTotalNum = Math.max(0, Number(precioTotal) || 0);
  const efectivoNum = Math.max(0, Number(entregaEfectivo) || 0);
  const permutaNum = hasPermuta
    ? permutasList.reduce(
        (acc, p) => acc + Math.max(0, Number(p.valorToma) || 0),
        0
      )
    : 0;
  const entregaTotalNum = efectivoNum + permutaNum;

  const saldoBase = Math.max(0, precioTotalNum - entregaTotalNum);
  const tasaAnualNum = Number(recargoPorcentaje) || 0;
  const cuotasValidas = Math.max(1, cantidadCuotas);
  const recargoTotalPorcentaje = tasaAnualNum * (cuotasValidas / 12);
  const saldoConRecargo = Math.round(
    saldoBase * (1 + recargoTotalPorcentaje / 100)
  );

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
  const totalOperacionFinal = entregaTotalNum + sumaCuotas;
  const gananciaConsignacionCalculada = Math.max(
    0,
    totalOperacionFinal - costoTotalNum
  );
  const faltaRecuperarCapital = Math.max(0, costoTotalNum - entregaTotalNum);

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
    if (
      hasPermuta &&
      permutasList.some(
        (p) => !p.descripcion.trim() || (Number(p.valorToma) || 0) <= 0
      )
    ) {
      setError('Completá la descripción y valor de toma de cada permuta.');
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

      const builtPermutas = hasPermuta
        ? permutasList.map((p, idx) => {
            const val = Math.max(0, Number(p.valorToma) || 0);
            const stockId = p.agregadoAlStock
              ? `veh-permuta-${Date.now()}-${idx}`
              : undefined;
            return {
              descripcion: p.descripcion.trim().toUpperCase(),
              valorToma: val,
              agregadoAlStock: p.agregadoAlStock,
              ...(stockId ? { vehiculoStockId: stockId } : {}),
            };
          })
        : [];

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
        vehiculoCosto: costoTotalNum,
        vehiculoPrecioContado: selectedVehicle
          ? selectedVehicle.precioContado
          : precioTotalNum,
        esConsignacion,
        ...(esConsignacion
          ? {
              modoConsignacion,
              gananciaConsignacion: gananciaConsignacionCalculada,
            }
          : {}),
        fechaVenta,
        precioTotal: entregaTotalNum + sumaCuotas,
        entregaInicial: entregaTotalNum,
        entregaEfectivo: efectivoNum,
        permuta: builtPermutas[0] || null,
        permutas: builtPermutas,
        saldoFinanciado: sumaCuotas,
        cuotas: finalCuotas,
        createdAt: now,
        updatedAt: now,
      };

      await onCreateOperation(
        operation,
        emitInitialReceipt && entregaTotalNum > 0,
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
              Soporte para Permutas, Costo Total y Punto de Equilibrio automático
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
          {/* 1. Unidad y Costo Total */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              1. Unidad del Catálogo y Costo Total
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-zinc-600 mb-1">
                  Vehículo vendido
                </label>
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
              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">
                  {esConsignacion
                    ? 'Monto a rendir al dueño ($)'
                    : 'Costo Total (Compra + Gastos $)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={costoTotal}
                  onChange={(e) => setCostoTotal(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
              {selectedVehicleId === 'manual' && (
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    placeholder="Nombre / Modelo de la unidad vendida"
                    value={manualVehicleName}
                    onChange={(e) => setManualVehicleName(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900"
                  />
                </div>
              )}
            </div>

            {/* Consignación Toggle */}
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
                          const nuevoMontoDueno = Math.max(
                            0,
                            totalOperacionFinal - g
                          );
                          setCostoTotal(String(nuevoMontoDueno));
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
                    El monto a rendir al propietario (<strong>{formatARS(costoTotalNum)}</strong>) NO suma a tu capital invertido ni a tus cobros propios. Solo tu ganancia (
                    <strong className="text-emerald-700">
                      {formatARS(gananciaConsignacionCalculada)}
                    </strong>
                    ) computará en el Tablero.
                  </p>
                </div>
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

          {/* 3. Estructura Financiera + Permuta */}
          <div className="space-y-3 pt-2 border-t border-zinc-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              3. Entrega Inicial, Permuta y Plan de Cuotas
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
                  Entrega Efectivo / Transf. ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={entregaEfectivo}
                  onChange={(e) => setEntregaEfectivo(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                />
              </div>
            </div>

            {/* Permuta Box (soporta múltiples vehículos en parte de pago) */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                  <Repeat className="w-4 h-4 text-[#DC2626]" />
                  ¿Recibe vehículo(s) en parte de pago (Permuta)?
                </span>
                <input
                  type="checkbox"
                  checked={hasPermuta}
                  onChange={(e) => setHasPermuta(e.target.checked)}
                  className="accent-[#DC2626] w-4 h-4"
                />
              </label>

              {hasPermuta && (
                <div className="space-y-3 pt-2 border-t border-zinc-200">
                  {permutasList.map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white border border-zinc-200 p-3 space-y-2.5"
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
                            placeholder="Modelo / Descripción (ej: Honda Wave 110cc)"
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
                          Sumar al Stock como <strong className="text-emerald-700">Disponible</strong> (Costo:{' '}
                          {formatARS(Math.max(0, Number(p.valorToma) || 0))})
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
                    Agregar otra moto / vehículo en parte de pago
                  </button>
                </div>
              )}
            </div>

            {entregaTotalNum > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-emerald-900">
                  <input
                    type="checkbox"
                    checked={emitInitialReceipt}
                    onChange={(e) => setEmitInitialReceipt(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  <span>
                    Emitir comprobante por Entrega Inicial Total ({formatARS(entregaTotalNum)})
                  </span>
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
                    Cantidad de Cuotas (Meses)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={cantidadCuotas}
                    onChange={(e) => setCantidadCuotas(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Interés Anual (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={recargoPorcentaje}
                    onChange={(e) => setRecargoPorcentaje(e.target.value)}
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                  <span className="block text-[10px] text-zinc-500 mt-1">
                    Recargo total ({(cuotasValidas / 12).toFixed(cuotasValidas % 12 === 0 ? 0 : 1)}{' '}
                    {cuotasValidas === 12 ? 'año' : 'años'}):{' '}
                    <strong className="text-zinc-800">
                      {Number(recargoTotalPorcentaje.toFixed(2))}%
                    </strong>
                  </span>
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
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <span className="block text-[11px] text-zinc-500">
                    Entrega Inicial Total
                  </span>
                  <span className="text-sm font-bold text-zinc-900">
                    {formatARS(entregaTotalNum)}
                  </span>
                  {hasPermuta && (
                    <span className="block text-[10px] text-zinc-500">
                      ({formatARS(efectivoNum)} + {formatARS(permutaNum)} permuta)
                    </span>
                  )}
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
                    {formatARS(entregaTotalNum + sumaCuotas)}
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-zinc-200 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-zinc-600">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                  {esConsignacion
                    ? 'A rendir al propietario tras entrega inicial:'
                    : 'Capital a recuperar tras entrega inicial:'}
                </span>
                {esConsignacion ? (
                  <span className="font-bold text-purple-700">
                    Falta rendir {formatARS(faltaRecuperarCapital)} • Tu ganancia:{' '}
                    <span className="text-emerald-600">
                      {formatARS(gananciaConsignacionCalculada)}
                    </span>
                  </span>
                ) : faltaRecuperarCapital === 0 ? (
                  <span className="font-bold text-emerald-600">
                    100% Recuperado (todas las cuotas son Ganancia Neta)
                  </span>
                ) : (
                  <span className="font-bold text-blue-700">
                    Faltan {formatARS(faltaRecuperarCapital)} de {formatARS(costoTotalNum)}
                  </span>
                )}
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
