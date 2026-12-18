import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  X,
  Download,
  FileText,
  MessageCircle,
  CheckCircle2,
  Loader2,
  Receipt,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatARS,
  formatDateAR,
  getTodayISO,
} from '../utils/formatters';
import { getNextReceiptNumber } from '../services/dataService';

export interface PurchaseReceiptPrefill {
  vehiculo?: string;
  tipo?: string;
  monto?: number;
  formaPago?: string;
}

interface PurchaseReceiptModalProps {
  prefill?: PurchaseReceiptPrefill;
  onClose: () => void;
}

export const PurchaseReceiptModal: React.FC<PurchaseReceiptModalProps> = ({
  prefill,
  onClose,
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);

  // Form state
  const [fechaCompra, setFechaCompra] = useState(getTodayISO());
  const [vendedorNombre, setVendedorNombre] = useState('');
  const [vendedorDni, setVendedorDni] = useState('');
  const [vendedorTelefono, setVendedorTelefono] = useState('');
  const [vendedorDomicilio, setVendedorDomicilio] = useState('');

  const [vehiculoNombre, setVehiculoNombre] = useState(prefill?.vehiculo || '');
  const [vehiculoTipo, setVehiculoTipo] = useState(prefill?.tipo || 'Moto');
  const [patente, setPatente] = useState('');
  const [motorChasis, setMotorChasis] = useState('');

  const [montoPagado, setMontoPagado] = useState<string>(
    prefill?.monto ? String(prefill.monto) : ''
  );
  const [formaPago, setFormaPago] = useState(
    prefill?.formaPago === 'POR TRANSFERENCIA'
      ? 'Transferencia'
      : prefill?.formaPago === 'EFECTIVO Y TRANSFERENCIA'
        ? 'Efectivo y Transferencia'
        : 'Efectivo'
  );
  const [observaciones, setObservaciones] = useState(
    'Se recibe unidad con documentación correspondiente (Título, Cédula, 08).'
  );

  // Generated receipt state
  const [reciboNumero, setReciboNumero] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [error, setError] = useState('');

  const montoNum = Math.max(0, Number(montoPagado) || 0);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendedorNombre.trim() || !vendedorDni.trim()) {
      setError('Completá Nombre y D.N.I. del vendedor.');
      return;
    }
    if (!vehiculoNombre.trim() || montoNum <= 0) {
      setError('Completá los datos del vehículo y el monto abonado.');
      return;
    }

    setGenerating(true);
    setError('');
    try {
      const nextNo = await getNextReceiptNumber();
      setReciboNumero(nextNo);
    } catch {
      setReciboNumero(Math.floor(3000 + Math.random() * 900));
    } finally {
      setGenerating(false);
    }
  };

  const paddedNo = reciboNumero ? String(reciboNumero).padStart(6, '0') : '000000';

  const whatsappMessage = [
    `*LAYUS MOTORS* - Termas de Río Hondo`,
    `🧾 *Recibo de Compra N° ${paddedNo}*`,
    ``,
    `👤 *Vendedor:* ${vendedorNombre.trim().toUpperCase()} (DNI ${vendedorDni.trim()})`,
    `🏍️ *Unidad adquirida:* ${vehiculoNombre.trim().toUpperCase()} (${vehiculoTipo})`,
    ...(patente.trim() ? [`🔖 *Dominio/Patente:* ${patente.trim().toUpperCase()}`] : []),
    `💵 *Monto abonado:* ${formatARS(montoNum)} (${formaPago})`,
    `📅 *Fecha:* ${formatDateAR(fechaCompra)}`,
    ``,
    `¡Muchas gracias!`,
  ].join('\n');

  const renderCanvas = async () => {
    if (!receiptRef.current) throw new Error('No se encontró el comprobante.');
    return html2canvas(receiptRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });
  };

  const handleDownloadPNG = async () => {
    setExporting('png');
    setError('');
    try {
      const canvas = await renderCanvas();
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Recibo-Compra-${paddedNo}-${vendedorNombre.trim().replace(/\s+/g, '_')}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo generar la imagen PNG.'
      );
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPDF = async () => {
    setExporting('pdf');
    setError('');
    try {
      const canvas = await renderCanvas();
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const imgWidth = pageWidth - 30;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 15, 15, imgWidth, imgHeight);
      pdf.save(`Recibo-Compra-${paddedNo}-${vendedorNombre.trim().replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo generar el archivo PDF.'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {reciboNumero ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Receipt className="w-4 h-4 text-[#DC2626]" />
            )}
            <span className="text-sm font-bold text-zinc-900">
              {reciboNumero
                ? `Recibo de Compra N° ${paddedNo}`
                : 'Generar Recibo de Compra de Vehículo'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!reciboNumero ? (
          <form
            onSubmit={handleGenerate}
            className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
          >
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
                1. Datos de la Persona (Vendedor)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Nombre y Apellido Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={vendedorNombre}
                    onChange={(e) => setVendedorNombre(e.target.value)}
                    placeholder="APELLIDO Y NOMBRE"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    D.N.I. *
                  </label>
                  <input
                    type="text"
                    required
                    value={vendedorDni}
                    onChange={(e) => setVendedorDni(e.target.value)}
                    placeholder="35.123.456"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Teléfono (WhatsApp)
                  </label>
                  <input
                    type="text"
                    value={vendedorTelefono}
                    onChange={(e) => setVendedorTelefono(e.target.value)}
                    placeholder="3858..."
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Domicilio (opcional)
                  </label>
                  <input
                    type="text"
                    value={vendedorDomicilio}
                    onChange={(e) => setVendedorDomicilio(e.target.value)}
                    placeholder="Dirección del vendedor"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-zinc-200">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
                2. Datos del Vehículo y Pago
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Tipo
                  </label>
                  <input
                    type="text"
                    value={vehiculoTipo}
                    onChange={(e) => setVehiculoTipo(e.target.value)}
                    placeholder="Moto, Auto..."
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Marca, Modelo y Año *
                  </label>
                  <input
                    type="text"
                    required
                    value={vehiculoNombre}
                    onChange={(e) => setVehiculoNombre(e.target.value)}
                    placeholder="Ej: HONDA XR 150 - MODELO 2018"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Patente / Dominio
                  </label>
                  <input
                    type="text"
                    value={patente}
                    onChange={(e) => setPatente(e.target.value)}
                    placeholder="Opcional"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    N° de Motor / Chasis (opcional)
                  </label>
                  <input
                    type="text"
                    value={motorChasis}
                    onChange={(e) => setMotorChasis(e.target.value)}
                    placeholder="Opcional"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Monto Abonado ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={montoPagado}
                    onChange={(e) => setMontoPagado(e.target.value)}
                    placeholder="900000"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm font-bold text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Forma de Pago
                  </label>
                  <select
                    value={formaPago}
                    onChange={(e) => setFormaPago(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Efectivo y Transferencia">
                      Efectivo y Transferencia
                    </option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Fecha de Compra
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaCompra}
                    onChange={(e) => setFechaCompra(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] text-zinc-600 mb-1">
                    Observaciones / Documentación recibida
                  </label>
                  <input
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {error}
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
                disabled={generating}
                className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer shadow-md shadow-[#DC2626]/20"
              >
                {generating ? 'Generando...' : 'Emitir Recibo de Compra'}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Printable Purchase Receipt (pure hex inline styles for html2canvas) */}
            <div className="p-5 bg-zinc-100 max-h-[65vh] overflow-y-auto">
              <div
                ref={receiptRef}
                style={{
                  backgroundColor: '#ffffff',
                  color: '#18181b',
                  borderColor: '#e4e4e7',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderRadius: '12px',
                  padding: '24px',
                  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    borderBottom: '2px solid #18181b',
                    paddingBottom: '14px',
                    marginBottom: '16px',
                  }}
                >
                  <div>
                    <img
                      src="/assets/logo.png"
                      alt="Layus Motors"
                      style={{
                        height: '60px',
                        width: 'auto',
                        objectFit: 'contain',
                        marginBottom: '6px',
                      }}
                    />
                    <p style={{ fontSize: '11px', fontWeight: 700, color: '#3f3f46', margin: 0 }}>
                      LAYUS MOTORS
                    </p>
                    <p style={{ fontSize: '10px', color: '#71717a', margin: '2px 0 0 0' }}>
                      Termas de Río Hondo • Santiago del Estero
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '4px 10px',
                        borderRadius: '4px',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontSize: '10px',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase',
                      }}
                    >
                      RECIBO DE COMPRA
                    </span>
                    <p
                      style={{
                        fontSize: '16px',
                        fontWeight: 800,
                        color: '#18181b',
                        margin: '6px 0 0 0',
                        fontFamily: 'monospace',
                      }}
                    >
                      N° {paddedNo}
                    </p>
                    <p style={{ fontSize: '10px', color: '#71717a', margin: '2px 0 0 0' }}>
                      Fecha: {formatDateAR(fechaCompra)}
                    </p>
                  </div>
                </div>

                <div style={{ fontSize: '12px', marginBottom: '16px' }}>
                  {[
                    { label: 'Vendedor:', value: vendedorNombre.trim().toUpperCase(), bold: true },
                    { label: 'D.N.I.:', value: vendedorDni.trim(), bold: false },
                    ...(vendedorTelefono.trim()
                      ? [{ label: 'Teléfono:', value: vendedorTelefono.trim(), bold: false }]
                      : []),
                    ...(vendedorDomicilio.trim()
                      ? [{ label: 'Domicilio:', value: vendedorDomicilio.trim(), bold: false }]
                      : []),
                    {
                      label: 'Vehículo adquirido:',
                      value: `${vehiculoNombre.trim().toUpperCase()} (${vehiculoTipo})`,
                      bold: true,
                    },
                    ...(patente.trim()
                      ? [{ label: 'Patente / Dominio:', value: patente.trim().toUpperCase(), bold: true }]
                      : []),
                    ...(motorChasis.trim()
                      ? [{ label: 'Motor / Chasis:', value: motorChasis.trim().toUpperCase(), bold: false }]
                      : []),
                    { label: 'Forma de Pago:', value: formaPago, bold: false },
                  ].map((row) => (
                    <div
                      key={row.label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '5px 0',
                        borderBottom: '1px solid #f4f4f5',
                      }}
                    >
                      <span style={{ color: '#71717a', fontWeight: 500 }}>{row.label}</span>
                      <span
                        style={{
                          fontWeight: row.bold ? 700 : 600,
                          color: '#18181b',
                          textAlign: 'right',
                        }}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    borderRadius: '8px',
                    backgroundColor: '#f4f4f5',
                    border: '1px solid #e4e4e7',
                    padding: '14px 16px',
                    marginBottom: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      color: '#52525b',
                    }}
                  >
                    Importe Total Abonado
                  </span>
                  <span style={{ fontSize: '22px', fontWeight: 800, color: '#18181b' }}>
                    {formatARS(montoNum)}
                  </span>
                </div>

                {observaciones.trim() && (
                  <p
                    style={{
                      fontSize: '11px',
                      color: '#52525b',
                      backgroundColor: '#fafafa',
                      border: '1px solid #e4e4e7',
                      borderRadius: '6px',
                      padding: '8px 10px',
                      margin: '0 0 22px 0',
                    }}
                  >
                    <strong>Observaciones:</strong> {observaciones.trim()}
                  </p>
                )}

                {/* Signatures */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '24px',
                    paddingTop: '24px',
                    fontSize: '10px',
                    color: '#52525b',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ borderTop: '1px solid #a1a1aa', paddingTop: '6px' }}>
                    Firma del Vendedor
                    <br />
                    DNI {vendedorDni.trim()}
                  </div>
                  <div style={{ borderTop: '1px solid #a1a1aa', paddingTop: '6px' }}>
                    Por LAYUS MOTORS
                    <br />
                    Recibí conforme unidad
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="p-5 pt-3 bg-white border-t border-zinc-200 space-y-2.5">
              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPNG}
                  disabled={exporting !== null}
                  className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {exporting === 'png' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Descargar Imagen (PNG)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={exporting !== null}
                  className="py-2.5 px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {exporting === 'pdf' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  Descargar PDF
                </button>
              </div>

              <a
                href={buildWhatsAppUrl(vendedorTelefono, whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-md shadow-emerald-600/20"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar Resumen por WhatsApp
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
