import React, { useState } from 'react';
import { X, CheckCircle2, Sparkles, AlertTriangle } from 'lucide-react';
import {
  ClientOperation,
  Installment,
  InstallmentPaymentTiming,
  PaymentMethod,
} from '../types';
import { formatARS, formatDateAR, getTodayISO } from '../utils/formatters';

interface ApprovePaymentModalProps {
  operation: ClientOperation;
  installment: Installment;
  onClose: () => void;
  onConfirm: (params: {
    fechaPagoReal: string;
    metodoPago: PaymentMethod;
    esAdelantada: boolean;
    estadoPago: InstallmentPaymentTiming;
    moraMonto: number;
    moraNota: string;
    notas: string;
  }) => Promise<void>;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Transferencia',
  'Efectivo',
  'Mercado Pago',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'Otro',
];

function inferPaymentTiming(
  fechaPagoReal: string,
  fechaVencimiento: string
): InstallmentPaymentTiming {
  if (fechaPagoReal < fechaVencimiento) return 'Adelantada';
  if (fechaPagoReal > fechaVencimiento) return 'Atrasada';
  return 'En fecha';
}

export const ApprovePaymentModal: React.FC<ApprovePaymentModalProps> = ({
  operation,
  installment,
  onClose,
  onConfirm,
}) => {
  const today = getTodayISO();
  const [fechaPagoReal, setFechaPagoReal] = useState(today);
  const [metodoPago, setMetodoPago] = useState<PaymentMethod>('Transferencia');
  const [estadoPago, setEstadoPago] = useState<InstallmentPaymentTiming>(
    inferPaymentTiming(today, installment.fechaVencimiento)
  );
  const [moraMonto, setMoraMonto] = useState<string>('0');
  const [moraNota, setMoraNota] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  const handleDateChange = (newDate: string) => {
    setFechaPagoReal(newDate);
    setEstadoPago(inferPaymentTiming(newDate, installment.fechaVencimiento));
  };

  const moraNum = Math.max(0, Number(moraMonto) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm({
        fechaPagoReal,
        metodoPago,
        esAdelantada: estadoPago === 'Adelantada',
        estadoPago,
        moraMonto: moraNum,
        moraNota: moraNota.trim(),
        notas: notas.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-zinc-900">
              Registrar / Aprobar Pago
            </h3>
            <p className="text-xs text-zinc-500">
              {operation.clienteNombre} • Cuota {installment.numero}/
              {operation.cuotas.length}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 block">Monto de la Cuota</span>
              <span className="text-xl font-bold text-emerald-600">
                {formatARS(installment.monto)}
              </span>
              {moraNum > 0 && (
                <span className="text-[11px] font-semibold text-rose-600 block mt-0.5">
                  + {formatARS(moraNum)} mora = {formatARS(installment.monto + moraNum)}
                </span>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs text-zinc-500 block">Vencimiento</span>
              <span className="text-sm font-medium text-zinc-900">
                {formatDateAR(installment.fechaVencimiento)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-zinc-600">
                  Fecha de pago
                </label>
                <button
                  type="button"
                  onClick={() => handleDateChange(installment.fechaVencimiento)}
                  className="text-[10px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
                  title="Autocompletar con la fecha de vencimiento de esta cuota"
                >
                  Usar vto (histórico)
                </button>
              </div>
              <input
                type="date"
                required
                value={fechaPagoReal}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Método de Pago
              </label>
              <select
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value as PaymentMethod)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#DC2626]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Estado de pago calculado y editable */}
          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1.5">
              Condición del Pago
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'En fecha',
                    active: 'bg-emerald-50 border-emerald-500 text-emerald-800',
                  },
                  {
                    id: 'Adelantada',
                    active: 'bg-blue-50 border-blue-500 text-blue-800',
                  },
                  {
                    id: 'Atrasada',
                    active: 'bg-amber-50 border-amber-500 text-amber-800',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEstadoPago(opt.id)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    estadoPago === opt.id
                      ? opt.active
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {opt.id}
                </button>
              ))}
            </div>
          </div>

          {estadoPago === 'Adelantada' && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Cuota Adelantada: este ingreso se imputa al mes real de cobro (
                {formatDateAR(fechaPagoReal)}).
              </span>
            </div>
          )}

          {/* Mora / Interés por atraso */}
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              estadoPago === 'Atrasada' || moraNum > 0
                ? 'bg-rose-50/70 border-rose-200'
                : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
                <AlertTriangle
                  className={`w-3.5 h-3.5 ${
                    moraNum > 0 ? 'text-rose-600' : 'text-amber-600'
                  }`}
                />
                Interés / Mora cobrada ($, opcional)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={0}
                value={moraMonto}
                onChange={(e) => setMoraMonto(e.target.value)}
                placeholder="0"
                className="bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-900"
              />
              <input
                type="text"
                value={moraNota}
                onChange={(e) => setMoraNota(e.target.value)}
                placeholder="Detalle mora (opcional)"
                className="bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1.5">
              Observación (opcional)
            </label>
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: Pagó por transferencia CBU..."
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#DC2626]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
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
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Procesando...' : 'Aprobar y Generar Recibo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
