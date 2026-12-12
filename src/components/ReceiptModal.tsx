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

  const handleDownloadPNG = async () => {
    if (!receiptRef.current) return;
    setExporting('png');
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Recibo-${paddedReceiptNo}-${receipt.clienteNombre.replace(/\s+/g, '_')}.png`;
      link.href = url;
      link.click();
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPDF = async () => {
    if (!receiptRef.current) return;
    setExporting('pdf');
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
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

        {/* Printable Receipt Card */}
        <div className="p-5 bg-zinc-100">
          <div
            ref={receiptRef}
            className="bg-white text-zinc-900 rounded-xl p-6 shadow-md border border-zinc-200"
          >
            {/* Header with larger Logo */}
            <div className="flex items-start justify-between border-b-2 border-zinc-900 pb-4 mb-4">
              <div>
                <img
                  src="/assets/logo.png"
                  alt="Layus Motors"
                  className="h-16 w-auto object-contain mb-1.5"
                />
                <p className="text-[11px] font-semibold text-zinc-700">
                  LAYUS MOTORS
                </p>
                <p className="text-[10px] text-zinc-500">
                  Termas de Río Hondo • Santiago del Estero
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block px-2.5 py-1 rounded bg-zinc-900 text-white text-[10px] font-bold tracking-wider uppercase">
                  RECIBO OFICIAL
                </span>
                <p className="text-base font-extrabold text-zinc-900 mt-1.5 font-mono">
                  N° {paddedReceiptNo}
                </p>
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  {formatDateTimeAR(receipt.fechaEmision)}
                </p>
              </div>
            </div>

            {/* Client & Vehicle Info */}
            <div className="space-y-2 text-xs mb-5">
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500 font-medium">Cliente:</span>
                <span className="font-bold text-zinc-900 text-right">
                  {receipt.clienteNombre}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500 font-medium">D.N.I.:</span>
                <span className="font-semibold text-zinc-900">{receipt.clienteDni}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500 font-medium">Vehículo:</span>
                <span className="font-bold text-zinc-900 text-right">
                  {receipt.vehiculoNombre}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500 font-medium">Concepto:</span>
                <span className="font-bold text-[#DC2626] text-right">
                  {receipt.concepto}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500 font-medium">Forma de Pago:</span>
                <span className="font-semibold text-zinc-900">{receipt.metodoPago}</span>
              </div>
            </div>

            {/* Amount Box */}
            <div className="rounded-lg bg-zinc-100 border border-zinc-200 p-4 mb-4 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-zinc-600">
                Total Abonado
              </span>
              <span className="text-2xl font-extrabold text-zinc-900">
                {formatARS(receipt.montoAbonado)}
              </span>
            </div>

            {/* Updated Balance & Next Due Date */}
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-zinc-200">
              <div className="bg-zinc-50 rounded-lg p-2.5 border border-zinc-200">
                <span className="block text-[10px] text-zinc-500 uppercase font-semibold">
                  Saldo Pendiente
                </span>
                <span className="text-sm font-bold text-zinc-900">
                  {formatARS(receipt.saldoPendienteActualizado)}
                </span>
              </div>
              <div className="bg-zinc-50 rounded-lg p-2.5 border border-zinc-200">
                <span className="block text-[10px] text-zinc-500 uppercase font-semibold">
                  Próximo Vencimiento
                </span>
                <span className="text-sm font-bold text-zinc-900">
                  {receipt.proximoVencimiento
                    ? formatDateAR(receipt.proximoVencimiento)
                    : 'CANCELADO'}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-center text-zinc-400 mt-5">
              Documento no válido como factura fiscal • Comprobante interno Layus Motors
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-5 pt-3 bg-white border-t border-zinc-200 space-y-2.5">
          <a
            href={buildWhatsAppUrl(receipt.clienteTelefono, whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-md shadow-emerald-600/20"
          >
            <MessageCircle className="w-4 h-4" />
            Enviar Resumen por WhatsApp
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleDownloadPNG}
              disabled={exporting !== null}
              className="py-2.5 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {exporting === 'png' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Descargar Imagen (PNG)
            </button>
            <button
              onClick={handleDownloadPDF}
              disabled={exporting !== null}
              className="py-2.5 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {exporting === 'pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              Descargar PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
