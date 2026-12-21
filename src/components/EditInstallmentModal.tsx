import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import {
  ClientOperation,
  Installment,
  InstallmentPaymentTiming,
  InstallmentStatus,
  PaymentMethod,
} from '../types';
import { getTodayISO } from '../utils/formatters';

interface EditInstallmentModalProps {
  operation: ClientOperation;
  installment: Installment;
  onClose: () => void;
  onSave: (updatedInstallment: Installment) => Promise<void>;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Transferencia',
  'Efectivo',
  'Mercado Pago',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'Otro',
];

export const EditInstallmentModal: React.FC<EditInstallmentModalProps> = ({
  operation,
  installment,
  onClose,
  onSave,
}) => {
  const [monto, setMonto] = useState<string>(String(installment.monto));
  const [fechaVencimiento, setFechaVencimiento] = useState<string>(
    installment.fechaVencimiento
  );
  const [estado, setEstado] = useState<InstallmentStatus>(installment.estado);
  const [fechaPagoReal, setFechaPagoReal] = useState<string>(() => {
    if (installment.fechaPagoReal) return installment.fechaPagoReal;
    const todayISO = getTodayISO();
    const isPastMonth =
      installment.fechaVencimiento.slice(0, 7) < todayISO.slice(0, 7);
    return isPastMonth ? installment.fechaVencimiento : todayISO;
  });
  const [metodoPago, setMetodoPago] = useState<PaymentMethod>(
    installment.metodoPago || 'Transferencia'
  );
  const [estadoPago, setEstadoPago] = useState<InstallmentPaymentTiming>(
    installment.estadoPago ||
      (installment.estado === 'adelantada'
        ? 'Adelantada'
        : installment.fechaPagoReal &&
            installment.fechaPagoReal > installment.fechaVencimiento
          ? 'Atrasada'
          : 'En fecha')
  );
  const [moraMonto, setMoraMonto] = useState<string>(
    String(installment.moraMonto || 0)
  );
  const [moraNota, setMoraNota] = useState<string>(installment.moraNota || '');
  const [saving, setSaving] = useState(false);

  const isPaid = estado === 'abonada' || estado === 'adelantada';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const moraNum = Math.max(0, Number(moraMonto) || 0);
      const updated: Installment = {
        numero: installment.numero,
        monto: Math.max(0, Number(monto) || 0),
        fechaVencimiento,
        estado,
        ...(isPaid
          ? {
              fechaPagoReal: fechaPagoReal || getTodayISO(),
              metodoPago,
              estadoPago: estado === 'adelantada' ? 'Adelantada' : estadoPago,
              moraMonto: moraNum,
              ...(moraNota.trim() ? { moraNota: moraNota.trim() } : {}),
              ...(installment.reciboNumero
                ? { reciboNumero: installment.reciboNumero }
                : {}),
            }
          : {}),
        ...(installment.notas ? { notas: installment.notas } : {}),
      };
      await onSave(updated);
      onClose();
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
              Editar Cuota #{installment.numero}
            </h3>
            <p className="text-xs text-zinc-500">
              {operation.clienteNombre} • {operation.vehiculoNombre}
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Monto de la Cuota ($)
              </label>
              <input
                type="number"
                required
                min={0}
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-900 focus:outline-none focus:border-[#DC2626]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                Fecha de Vencimiento
              </label>
              <input
                type="date"
                required
                value={fechaVencimiento}
                onChange={(e) => setFechaVencimiento(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#DC2626]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1.5">
              Estado de la Cuota
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'pendiente', label: 'Pendiente' },
                  { id: 'abonada', label: 'Abonada' },
                  { id: 'adelantada', label: 'Adelantada' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEstado(opt.id)}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    estado === opt.id
                      ? 'bg-red-50 border-[#DC2626] text-[#DC2626]'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isPaid && (
            <div className="space-y-3 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="block text-[11px] font-medium text-emerald-900">
                      Fecha de pago
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFechaPagoReal(fechaVencimiento);
                          setEstadoPago('En fecha');
                        }}
                        className="text-[10px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        title="Usar fecha de vencimiento (pago histórico)"
                      >
                        Usar vto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const today = getTodayISO();
                          setFechaPagoReal(today);
                          if (today < fechaVencimiento) setEstadoPago('Adelantada');
                          else if (today > fechaVencimiento) setEstadoPago('Atrasada');
                          else setEstadoPago('En fecha');
                        }}
                        className="text-[10px] font-semibold text-zinc-600 hover:underline cursor-pointer"
                      >
                        Hoy
                      </button>
                    </div>
                  </div>
                  <input
                    type="date"
                    required
                    value={fechaPagoReal}
                    onChange={(e) => {
                      const d = e.target.value;
                      setFechaPagoReal(d);
                      if (d < fechaVencimiento) setEstadoPago('Adelantada');
                      else if (d > fechaVencimiento) setEstadoPago('Atrasada');
                      else setEstadoPago('En fecha');
                    }}
                    className="w-full bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-emerald-900 mb-1">
                    Método de Pago
                  </label>
                  <select
                    value={metodoPago}
                    onChange={(e) => setMetodoPago(e.target.value as PaymentMethod)}
                    className="w-full bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {fechaPagoReal &&
                fechaVencimiento &&
                fechaPagoReal.slice(0, 7) !== fechaVencimiento.slice(0, 7) && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Nota: esta cuota vence en <strong>{fechaVencimiento.slice(0, 7)}</strong>, pero al tener fecha de pago en <strong>{fechaPagoReal.slice(0, 7)}</strong> sumará en la caja de <strong>{fechaPagoReal.slice(0, 7)}</strong>.
                  </p>
                )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-emerald-900 mb-1">
                    Condición
                  </label>
                  <select
                    value={estadoPago}
                    onChange={(e) =>
                      setEstadoPago(e.target.value as InstallmentPaymentTiming)
                    }
                    className="w-full bg-white border border-emerald-300 rounded-lg px-2 py-1.5 text-xs text-zinc-900"
                  >
                    <option value="En fecha">En fecha</option>
                    <option value="Adelantada">Adelantada</option>
                    <option value="Atrasada">Atrasada</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-emerald-900 mb-1">
                    Mora ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={moraMonto}
                    onChange={(e) => setMoraMonto(e.target.value)}
                    className="w-full bg-white border border-emerald-300 rounded-lg px-2 py-1.5 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-emerald-900 mb-1">
                    Nota Mora
                  </label>
                  <input
                    type="text"
                    value={moraNota}
                    onChange={(e) => setMoraNota(e.target.value)}
                    placeholder="Opcional"
                    className="w-full bg-white border border-emerald-300 rounded-lg px-2 py-1.5 text-xs text-zinc-900"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shadow-sm"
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
