import React, { useState } from 'react';
import { X, CheckCircle2, Sparkles } from 'lucide-react';
import { ClientOperation, Installment, PaymentMethod } from '../types';
import { formatARS, formatDateAR, getTodayISO } from '../utils/formatters';

interface ApprovePaymentModalProps {
  operation: ClientOperation;
  installment: Installment;
  onClose: () => void;
  onConfirm: (params: {
    fechaPagoReal: string;
    metodoPago: PaymentMethod;
    esAdelantada: boolean;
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

export const ApprovePaymentModal: React.FC<ApprovePaymentModalProps> = ({
  operation,
  installment,
  onClose,
  onConfirm,
}) => {
  const today = getTodayISO();
  const [fechaPagoReal, setFechaPagoReal] = useState(today);
  const [metodoPago, setMetodoPago] = useState<PaymentMethod>('Transferencia');
  const [esAdelantada, setEsAdelantada] = useState(
    today < installment.fechaVencimiento
  );
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  const handleDateChange = (newDate: string) => {
    setFechaPagoReal(newDate);
    setEsAdelantada(newDate < installment.fechaVencimiento);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm({
        fechaPagoReal,
        metodoPago,
        esAdelantada,
        notas: notas.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden">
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
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Fecha Real de Pago
              </label>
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

          <label className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={esAdelantada}
              onChange={(e) => setEsAdelantada(e.target.checked)}
              className="mt-0.5 accent-[#DC2626]"
            />
            <div className="text-xs">
              <span className="font-semibold text-amber-900 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                Marcar como Cuota Adelantada
              </span>
              <span className="text-amber-700 block mt-0.5">
                Imputa este ingreso al mes real de cobro ({formatDateAR(fechaPagoReal)}) en el tablero.
              </span>
            </div>
          </label>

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
