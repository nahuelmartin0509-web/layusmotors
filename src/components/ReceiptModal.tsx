import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { X, Download, MessageCircle, FileText, CheckCircle2, Loader2 } from 'lucide-react';
import { PaymentReceipt } from '../types';
import {
  buildWhatsAppUrl,
  formatARS,
  formatDateAR,
  formatDateTimeAR,
} from '../utils/formatters';

interface ReceiptModalProps {
  receipt: PaymentReceipt;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, onClose }) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState('');

  const paddedReceiptNo = String(receipt.reciboNumero).padStart(6, '0');

  const whatsappMessage = [
    `*LAYUS MOTORS* - Termas de Río Hondo`,
    `✅ *Comprobante de Pago N° ${paddedReceiptNo}*`,
    ``,
    `👤 *Cliente:* ${receipt.clienteNombre} (DNI ${receipt.clienteDni})`,
    `🏍️ *Unidad:* ${receipt.vehiculoNombre}`,
    `📄 *Concepto:* ${receipt.concepto}`,
    `💵 *Monto abonado:* ${formatARS(receipt.montoAbonado)} (${receipt.metodoPago})`,
    `📅 *Fecha de pago:* ${formatDateTimeAR(receipt.fechaEmision)}`,
    ``,
    `💰 *Saldo pendiente actualizado:* ${formatARS(receipt.saldoPendienteActualizado)}`,
    receipt.proximoVencimiento
      ? `📆 *Próximo vencimiento:* ${formatDateAR(receipt.proximoVencimiento)}`
      : `🎉 *¡Cuenta totalmente cancelada!*`,
    ``,
    `¡Muchas gracias por tu pago!`,
  ].join('\n');

  const renderReceiptCanvas = async () => {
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
    setExportError('');
    try {
      const canvas = await renderReceiptCanvas();
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Recibo-${paddedReceiptNo}-${receipt.clienteNombre.replace(/\s+/g, '_')}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'No se pudo generar la imagen PNG.'
      );
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPDF = async () => {
    setExporting('pdf');
    setExportError('');
    try {
      const canvas = await renderReceiptCanvas();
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
      pdf.save(`Recibo-${paddedReceiptNo}-${receipt.clienteNombre.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'No se pudo generar el archivo PDF.'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
        {/* Modal Top Bar */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-semibold text-zinc-900">
              Comprobante Oficial Generado
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Card: Pure hex colors inline so html2canvas never fails on Tailwind v4 oklch() */}
        <div className="p-5 bg-zinc-100">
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
            {/* Header with Logo */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                borderBottom: '2px solid #18181b',
                paddingBottom: '16px',
                marginBottom: '16px',
              }}
            >
              <div>
                <img
                  src="/assets/logo.png"
                  alt="Layus Motors"
                  style={{ height: '64px', width: 'auto', objectFit: 'contain', marginBottom: '6px' }}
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
                    backgroundColor: '#18181b',
                    color: '#ffffff',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                  }}
                >
                  RECIBO OFICIAL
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
                  N° {paddedReceiptNo}
                </p>
                <p style={{ fontSize: '10px', color: '#71717a', margin: '2px 0 0 0' }}>
                  {formatDateTimeAR(receipt.fechaEmision)}
                </p>
              </div>
            </div>

            {/* Client & Vehicle Info */}
            <div style={{ fontSize: '12px', marginBottom: '20px' }}>
              {[
                { label: 'Cliente:', value: receipt.clienteNombre, bold: true, color: '#18181b' },
                { label: 'D.N.I.:', value: receipt.clienteDni, bold: false, color: '#18181b' },
                { label: 'Vehículo:', value: receipt.vehiculoNombre, bold: true, color: '#18181b' },
                { label: 'Concepto:', value: receipt.concepto, bold: true, color: '#dc2626' },
                { label: 'Forma de Pago:', value: receipt.metodoPago, bold: false, color: '#18181b' },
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
                      color: row.color,
                      textAlign: 'right',
                    }}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Amount Box */}
            <div
              style={{
                borderRadius: '8px',
                backgroundColor: '#f4f4f5',
                border: '1px solid #e4e4e7',
                padding: '16px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: '#52525b',
                }}
              >
                Total Abonado
              </span>
              <span style={{ fontSize: '24px', fontWeight: 800, color: '#18181b' }}>
                {formatARS(receipt.montoAbonado)}
              </span>
            </div>

            {/* Updated Balance & Next Due Date */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                fontSize: '12px',
                paddingTop: '8px',
                borderTop: '1px solid #e4e4e7',
              }}
            >
              <div
                style={{
                  backgroundColor: '#fafafa',
                  borderRadius: '8px',
                  padding: '10px',
                  border: '1px solid #e4e4e7',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: '#71717a',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                  }}
                >
                  Saldo Pendiente
                </span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#18181b' }}>
                  {formatARS(receipt.saldoPendienteActualizado)}
                </span>
              </div>
              <div
                style={{
                  backgroundColor: '#fafafa',
                  borderRadius: '8px',
                  padding: '10px',
                  border: '1px solid #e4e4e7',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: '#71717a',
                    textTransform: 'uppercase',
                    fontWeight: 600,
                  }}
                >
                  Próximo Vencimiento
                </span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#18181b' }}>
                  {receipt.proximoVencimiento
                    ? formatDateAR(receipt.proximoVencimiento)
                    : 'CANCELADO'}
                </span>
              </div>
            </div>

            <p
              style={{
                fontSize: '10px',
                textAlign: 'center',
                color: '#a1a1aa',
                marginTop: '20px',
                marginBottom: 0,
              }}
            >
              Documento no válido como factura fiscal • Comprobante interno Layus Motors
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-5 pt-3 bg-white border-t border-zinc-200 space-y-2.5">
          {exportError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {exportError}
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
            href={buildWhatsAppUrl(receipt.clienteTelefono, whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-md shadow-emerald-600/20"
          >
            <MessageCircle className="w-4 h-4" />
            Enviar Resumen por WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
};
