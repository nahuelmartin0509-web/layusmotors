import React, { useState, useMemo, useEffect } from 'react';
import {
  Calculator,
  Copy,
  Check,
  MessageCircle,
  ShoppingBag,
  Layers,
  Calendar,
  Plus,
  Trash2,
  Handshake,
  Receipt,
} from 'lucide-react';
import { Installment, Vehicle } from '../types';
import {
  addMonthsISO,
  buildWhatsAppUrl,
  formatARS,
  formatDateAR,
  getTodayISO,
} from '../utils/formatters';
import { PrefillSaleData } from './NewOperationModal';
import { PurchaseReceiptModal } from './PurchaseReceiptModal';

interface QuoterViewProps {
  vehicles: Vehicle[];
  preselectedVehicle: Vehicle | null;
  onConvertToSale: (prefill: PrefillSaleData) => void;
}

export const QuoterView: React.FC<QuoterViewProps> = ({
  vehicles,
  preselectedVehicle,
  onConvertToSale,
}) => {
  const availableVehicles = vehicles.filter((v) => v.estado !== 'vendido');

  const [quoterMode, setQuoterMode] = useState<'venta' | 'compra'>('venta');

  // --- VENTA STATE ---
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    preselectedVehicle?.id || availableVehicles[0]?.id || 'libre'
  );
  const [libreNombre, setLibreNombre] = useState('CUATRICICLO / UNIDAD LIBRE');
  const [libreCosto, setLibreCosto] = useState<string>('0');

  const [precioVenta, setPrecioVenta] = useState<string>(
    preselectedVehicle
      ? String(preselectedVehicle.precioContado)
      : availableVehicles[0]
        ? String(availableVehicles[0].precioContado)
        : '0'
  );
  const [entregaInicial, setEntregaInicial] = useState<string>('0');
  const [planMode, setPlanMode] = useState<'iguales' | 'personalizado'>('iguales');
  const [cantidadCuotas, setCantidadCuotas] = useState<number>(6);
  const [recargoPorcentaje, setRecargoPorcentaje] = useState<string>('15');
  const [primerVencimiento, setPrimerVencimiento] = useState<string>(
    addMonthsISO(getTodayISO(), 1)
  );
  const [customCuotas, setCustomCuotas] = useState<Installment[]>([
    {
      numero: 1,
      monto: 150000,
      fechaVencimiento: addMonthsISO(getTodayISO(), 1),
      estado: 'pendiente',
    },
  ]);
  const [telefonoCliente, setTelefonoCliente] = useState('');
  const [copied, setCopied] = useState(false);

  // --- COMPRA (PROPUESTA FORMAL) STATE ---
  const [compraTipo, setCompraTipo] = useState('Moto');
  const [compraVehiculo, setCompraVehiculo] = useState('HONDA XR 150 – MODELO 2018');
  const [compraPrecio, setCompraPrecio] = useState<string>('900000');
  const [compraFormaPago, setCompraFormaPago] = useState<
    'EN EFECTIVO' | 'POR TRANSFERENCIA' | 'EFECTIVO Y TRANSFERENCIA'
  >('EN EFECTIVO');
  const [compraPeritajeHecho, setCompraPeritajeHecho] = useState<boolean>(false);
  const [compraIncluyeEscribano, setCompraIncluyeEscribano] = useState<boolean>(true);
  const [compraTelefono, setCompraTelefono] = useState('');
  const [copiedCompra, setCopiedCompra] = useState(false);
  const [showPurchaseReceipt, setShowPurchaseReceipt] = useState(false);

  useEffect(() => {
    if (preselectedVehicle) {
      setQuoterMode('venta');
      setSelectedVehicleId(preselectedVehicle.id);
      setPrecioVenta(String(preselectedVehicle.precioContado));
    }
  }, [preselectedVehicle]);

  const selectedVehicle = useMemo(
    () =>
      selectedVehicleId === 'libre'
        ? null
        : vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId]
  );

  const handleSelectVehicle = (id: string) => {
    setSelectedVehicleId(id);
    if (id === 'libre') return;
    const v = vehicles.find((item) => item.id === id);
    if (v) {
      setPrecioVenta(String(v.precioContado));
    }
  };

  const precioNum = Number(precioVenta) || 0;
  const entregaNum = Number(entregaInicial) || 0;
  const saldoBase = Math.max(0, precioNum - entregaNum);
  const tasaAnualNum = Number(recargoPorcentaje) || 0;
  const cuotasValidas = Math.max(1, cantidadCuotas);
  const recargoTotalPorcentaje = tasaAnualNum * (cuotasValidas / 12);
  const saldoFinanciado = Math.round(
    saldoBase * (1 + recargoTotalPorcentaje / 100)
  );

  const equalCuotas: Installment[] = useMemo(() => {
    const n = Math.max(1, cantidadCuotas);
    const base = Math.floor(saldoFinanciado / n);
    const rem = saldoFinanciado - base * n;
    return Array.from({ length: n }, (_, idx) => ({
      numero: idx + 1,
      monto: idx === 0 ? base + rem : base,
      fechaVencimiento: addMonthsISO(primerVencimiento, idx),
      estado: 'pendiente' as const,
    }));
  }, [cantidadCuotas, saldoFinanciado, primerVencimiento]);

  const activeCuotas = planMode === 'iguales' ? equalCuotas : customCuotas;
  const totalCuotasSum = activeCuotas.reduce((acc, c) => acc + c.monto, 0);
  const totalFinanciadoFinal = entregaNum + totalCuotasSum;
  const costoVehiculo = selectedVehicle
    ? selectedVehicle.costo
    : Number(libreCosto) || 0;
  const gananciaFinal = totalFinanciadoFinal - costoVehiculo;

  const switchToCustom = () => {
    setCustomCuotas(equalCuotas);
    setPlanMode('personalizado');
  };

  const unitLabel = selectedVehicle
    ? `${selectedVehicle.nombre} (${selectedVehicle.anio})`
    : libreNombre.trim() || 'Unidad a definir';

  const quoteSummaryText = [
    `*LAYUS MOTORS* — Cotización`,
    `📍 Termas de Río Hondo, Santiago del Estero`,
    ``,
    `🏍️ *Unidad:* ${unitLabel}`,
    `💵 *Precio Contado:* ${formatARS(precioNum)}`,
    `🤝 *Entrega Inicial:* ${formatARS(entregaNum)}`,
    ``,
    `📋 *Plan de Financiación (${activeCuotas.length} cuotas):*`,
    ...(planMode === 'iguales'
      ? [
          `• ${activeCuotas.length} cuotas de *${formatARS(activeCuotas[0]?.monto || 0)}*`,
          `• 1er vencimiento: ${formatDateAR(primerVencimiento)}`,
        ]
      : activeCuotas.map(
          (c) =>
            `• Cuota ${c.numero}: *${formatARS(c.monto)}* (Vto: ${formatDateAR(c.fechaVencimiento)})`
        )),
    ``,
    `💰 *Total Financiado:* ${formatARS(totalFinanciadoFinal)}`,
    `¡Consultanos cualquier duda!`,
  ].join('\n');

  const handleCopy = async () => {
    await navigator.clipboard.writeText(quoteSummaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsappHref = buildWhatsAppUrl(telefonoCliente, quoteSummaryText);

  // --- PURCHASE PROPOSAL TEXT ---
  const compraPrecioNum = Math.max(0, Number(compraPrecio) || 0);
  const compraEmoji =
    compraTipo.toLowerCase().includes('auto') ||
    compraTipo.toLowerCase().includes('camioneta')
      ? '🚗'
      : '🏍️';

  const purchaseProposalText = [
    `${compraEmoji} *LAYUSMOTORSOK – PROPUESTA FORMAL DE COMPRA*`,
    ``,
    `Hola, ¿cómo estás? Desde LAYUSMOTORSOK queremos acercarte nuestra propuesta de compra por tu *${compraVehiculo.trim().toUpperCase() || 'VEHÍCULO'}*${compraTipo.trim() ? ` (${compraTipo.trim()})` : ''}.`,
    ``,
    compraPeritajeHecho
      ? `Luego de realizar el peritaje técnico y evaluar su estado general y reacondicionamiento, nuestra propuesta es:`
      : `Luego de evaluar su estado general y los trabajos de reacondicionamiento que requiere, nuestra propuesta es:`,
    ``,
    `💰 *${formatARS(compraPrecioNum)} ${compraFormaPago}*`,
    ...(compraIncluyeEscribano
      ? [
          `📝 *Más el pago de la firma ante escribano público* (no incluye formulario 08).`,
        ]
      : []),
    ``,
    compraPeritajeHecho
      ? `El peritaje mecánico ya fue realizado. La operación queda sujeta únicamente a la verificación de la documentación correspondiente.`
      : `La propuesta queda sujeta a la revisión mecánica y verificación de la documentación correspondiente.`,
    ``,
    `Si estás de acuerdo, podemos coordinar y avanzar con la operación.`,
    ``,
    `*LAYUSMOTORSOK*`,
    `_Compramos motos y autos. Tasaciones y propuestas de compra._`,
  ].join('\n');

  const handleCopyCompra = async () => {
    await navigator.clipboard.writeText(purchaseProposalText);
    setCopiedCompra(true);
    setTimeout(() => setCopiedCompra(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Cotizador Interno Rápido
          </h1>
          <p className="text-sm text-zinc-500">
            Simulá financiación de venta (stock o libre) o generá propuestas formales de compra
          </p>
        </div>

        {/* Mode Switcher: Venta vs Compra */}
        <div className="inline-flex items-center bg-white border border-zinc-200 p-1 rounded-xl shadow-xs self-start">
          <button
            type="button"
            onClick={() => setQuoterMode('venta')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              quoterMode === 'venta'
                ? 'bg-[#DC2626] text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            Cotizador de Venta
          </button>
          <button
            type="button"
            onClick={() => setQuoterMode('compra')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              quoterMode === 'compra'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" />
            Propuesta de Compra
          </button>
        </div>
      </div>

      {quoterMode === 'venta' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Controls */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 space-y-5 shadow-xs">
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Seleccionar Unidad del Stock o Cotización Libre
              </label>
              <select
                value={selectedVehicleId}
                onChange={(e) => handleSelectVehicle(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
              >
                {availableVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nombre} ({v.anio}) — Contado: {formatARS(v.precioContado)}
                  </option>
                ))}
                <option value="libre">
                  + Cotización libre (ingresar cualquier vehículo o ítem a mano)
                </option>
              </select>
            </div>

            {selectedVehicleId === 'libre' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-zinc-50 border border-zinc-200 rounded-xl p-3.5">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Descripción / Unidad a cotizar
                  </label>
                  <input
                    type="text"
                    value={libreNombre}
                    onChange={(e) => setLibreNombre(e.target.value)}
                    placeholder="Ej: Cuatriciclo 250cc / iPhone / Moto"
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                    Costo / Inversión base ($, opcional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={libreCosto}
                    onChange={(e) => setLibreCosto(e.target.value)}
                    className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Precio de Venta ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={precioVenta}
                  onChange={(e) => setPrecioVenta(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Entrega Inicial ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={entregaInicial}
                  onChange={(e) => setEntregaInicial(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#DC2626]"
                />
              </div>
            </div>

            {/* Mode */}
            <div className="flex items-center gap-2">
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
                onClick={switchToCustom}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                  planMode === 'personalizado'
                    ? 'bg-red-50 border-[#DC2626] text-[#DC2626]'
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
                  <span className="text-xs text-zinc-600">
                    Definí montos escalonados
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const last = customCuotas[customCuotas.length - 1];
                      setCustomCuotas((prev) => [
                        ...prev,
                        {
                          numero: prev.length + 1,
                          monto: last ? last.monto : 0,
                          fechaVencimiento: last
                            ? addMonthsISO(last.fechaVencimiento, 1)
                            : primerVencimiento,
                          estado: 'pendiente',
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Cuota
                  </button>
                </div>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {customCuotas.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-16 text-xs text-zinc-600">Cuota {idx + 1}</span>
                      <input
                        type="number"
                        min={0}
                        value={c.monto}
                        onChange={(e) =>
                          setCustomCuotas((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, monto: Number(e.target.value) || 0 }
                                : item
                            )
                          )
                        }
                        className="flex-1 bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                      />
                      <input
                        type="date"
                        value={c.fechaVencimiento}
                        onChange={(e) =>
                          setCustomCuotas((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, fechaVencimiento: e.target.value }
                                : item
                            )
                          )
                        }
                        className="bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
                      />
                      {customCuotas.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomCuotas((prev) =>
                              prev
                                .filter((_, i) => i !== idx)
                                .map((item, i) => ({ ...item, numero: i + 1 }))
                            )
                          }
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

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                WhatsApp del Interesado (opcional)
              </label>
              <input
                type="text"
                value={telefonoCliente}
                onChange={(e) => setTelefonoCliente(e.target.value)}
                placeholder="Ej: 3858487133 (si lo dejás vacío podés elegir el contacto en WhatsApp)"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
          </div>

          {/* Right Live Result Card */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between space-y-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#DC2626]" />
                  <span className="text-sm font-bold text-zinc-900">
                    Resultado de Cotización
                  </span>
                </div>
                <img
                  src="/assets/logo.png"
                  alt="Layus Motors"
                  className="h-9 w-auto object-contain"
                />
              </div>

              {planMode === 'iguales' ? (
                <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 text-center">
                  <span className="text-xs text-zinc-500 block">
                    {activeCuotas.length} cuotas mensuales de
                  </span>
                  <span className="text-3xl font-extrabold text-zinc-900 tracking-tight mt-1 block">
                    {formatARS(activeCuotas[0]?.monto || 0)}
                  </span>
                </div>
              ) : (
                <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-1.5 max-h-40 overflow-y-auto text-xs">
                  {activeCuotas.map((c) => (
                    <div key={c.numero} className="flex justify-between">
                      <span className="text-zinc-600">
                        Cuota {c.numero} ({formatDateAR(c.fechaVencimiento)})
                      </span>
                      <span className="font-bold text-zinc-900">{formatARS(c.monto)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500">Saldo a financiar:</span>
                  <span className="font-semibold text-zinc-900">
                    {formatARS(totalCuotasSum)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500">Total Financiado (Entrega + Cuotas):</span>
                  <span className="font-bold text-amber-600">
                    {formatARS(totalFinanciadoFinal)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-zinc-500">
                    Ganancia Final (vs. Costo {formatARS(costoVehiculo)}):
                  </span>
                  <span
                    className={`font-bold ${
                      gananciaFinal >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {formatARS(gananciaFinal)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-zinc-200">
              <button
                onClick={() =>
                  onConvertToSale({
                    vehicle: selectedVehicle,
                    precioTotal: totalFinanciadoFinal,
                    entregaInicial: entregaNum,
                    cuotas: activeCuotas,
                  })
                }
                className="w-full py-3 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md shadow-[#DC2626]/20"
              >
                <ShoppingBag className="w-4 h-4" />
                Convertir en Venta / Financiación
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Enviar WhatsApp
                </a>
                <button
                  onClick={handleCopy}
                  className="py-2.5 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ¡Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar Texto
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* --- COTIZADOR DE COMPRA (PROPUESTA FORMAL) --- */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Form */}
          <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
              <Handshake className="w-4 h-4 text-[#DC2626]" />
              <h2 className="text-sm font-bold text-zinc-900">
                Datos de la Propuesta de Compra
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Tipo de Vehículo
                </label>
                <input
                  type="text"
                  list="compra-tipos-list"
                  value={compraTipo}
                  onChange={(e) => setCompraTipo(e.target.value)}
                  placeholder="Moto, Auto, Cuatri..."
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-xs text-zinc-900"
                />
                <datalist id="compra-tipos-list">
                  <option value="Moto" />
                  <option value="Auto" />
                  <option value="Cuatriciclo" />
                  <option value="Triciclo" />
                  <option value="Camioneta" />
                  <option value="Monopatín" />
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Marca, Modelo y Año *
                </label>
                <input
                  type="text"
                  value={compraVehiculo}
                  onChange={(e) => setCompraVehiculo(e.target.value)}
                  placeholder="Ej: HONDA XR 150 – MODELO 2018"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Precio de Compra Propuesto ($) *
                </label>
                <input
                  type="number"
                  min={0}
                  value={compraPrecio}
                  onChange={(e) => setCompraPrecio(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Forma de Pago
                </label>
                <select
                  value={compraFormaPago}
                  onChange={(e) =>
                    setCompraFormaPago(
                      e.target.value as
                        | 'EN EFECTIVO'
                        | 'POR TRANSFERENCIA'
                        | 'EFECTIVO Y TRANSFERENCIA'
                    )
                  }
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900"
                >
                  <option value="EN EFECTIVO">Efectivo</option>
                  <option value="POR TRANSFERENCIA">Transferencia</option>
                  <option value="EFECTIVO Y TRANSFERENCIA">
                    Efectivo y Transferencia
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Estado del Peritaje Mecánico
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCompraPeritajeHecho(false)}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    !compraPeritajeHecho
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                  }`}
                >
                  Pendiente de Peritaje
                </button>
                <button
                  type="button"
                  onClick={() => setCompraPeritajeHecho(true)}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    compraPeritajeHecho
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                  }`}
                >
                  Peritaje Ya Realizado
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={compraIncluyeEscribano}
                onChange={(e) => setCompraIncluyeEscribano(e.target.checked)}
                className="accent-[#DC2626]"
              />
              <span>
                Incluir: &ldquo;Más el pago de la firma ante escribano público (no incluye formulario 08)&rdquo;
              </span>
            </label>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                WhatsApp del Vendedor (opcional)
              </label>
              <input
                type="text"
                value={compraTelefono}
                onChange={(e) => setCompraTelefono(e.target.value)}
                placeholder="Ej: 3858..."
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
          </div>

          {/* Right Live Preview & Copy */}
          <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xs">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-200">
                <span className="text-sm font-bold text-zinc-900">
                  Vista Previa para Copiar / WhatsApp
                </span>
                <img
                  src="/assets/logo.png"
                  alt="Layus Motors"
                  className="h-8 w-auto object-contain"
                />
              </div>

              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-zinc-800 bg-zinc-50 border border-zinc-200 rounded-xl p-4 leading-relaxed">
                {purchaseProposalText}
              </pre>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-zinc-200">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCompra}
                  className="py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedCompra ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      ¡Propuesta Copiada!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copiar Propuesta
                    </>
                  )}
                </button>
                <a
                  href={buildWhatsAppUrl(compraTelefono, purchaseProposalText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-emerald-600/20"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar por WhatsApp
                </a>
              </div>

              <button
                type="button"
                onClick={() => setShowPurchaseReceipt(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
              >
                <Receipt className="w-4 h-4" />
                Generar Recibo de Compra (PNG / PDF)
              </button>
            </div>
          </div>
        </div>
      )}

      {showPurchaseReceipt && (
        <PurchaseReceiptModal
          prefill={{
            vehiculo: compraVehiculo,
            tipo: compraTipo,
            monto: compraPrecioNum,
            formaPago: compraFormaPago,
          }}
          onClose={() => setShowPurchaseReceipt(false)}
        />
      )}
    </div>
  );
};
