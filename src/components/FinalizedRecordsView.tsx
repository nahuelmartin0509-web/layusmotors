import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Award,
  Search,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FileText,
  Download,
  MessageCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Layers,
} from 'lucide-react';
import {
  ClientOperation,
  InstallmentPaymentTiming,
  PaymentMethod,
  PaymentReceipt,
} from '../types';
import { getOperationSummary } from '../utils/finance';
import { buildWhatsAppUrl, formatARS, formatDateAR } from '../utils/formatters';
import { ReceiptModal } from './ReceiptModal';

interface FinalizedRecordsViewProps {
  operations: ClientOperation[];
}

interface TimelinePaymentItem {
  id: string;
  reciboNumero: number;
  concepto: string;
  fechaVencimiento: string;
  fechaPagoReal: string;
  estadoPago: InstallmentPaymentTiming;
  moraMonto: number;
  moraNota?: string;
  montoBase: number;
  montoTotal: number;
  metodoPago: PaymentMethod;
  esAdelantada?: boolean;
}

const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function buildTimelineItems(op: ClientOperation): TimelinePaymentItem[] {
  const items: TimelinePaymentItem[] = [];

  if (op.entregaInicial > 0) {
    items.push({
      id: 'entrega-inicial',
      reciboNumero: op.reciboEntregaInicial || 1000,
      concepto: op.permuta
        ? `Entrega Inicial (Efectivo + Permuta)`
        : 'Entrega Inicial / Anticipo',
      fechaVencimiento: op.fechaVenta,
      fechaPagoReal: op.fechaVenta,
      estadoPago: 'En fecha',
      moraMonto: 0,
      montoBase: op.entregaInicial,
      montoTotal: op.entregaInicial,
      metodoPago: op.metodoEntregaInicial || 'Efectivo',
    });
  }

  const sortedCuotas = [...op.cuotas].sort((a, b) => a.numero - b.numero);
  for (const c of sortedCuotas) {
    const pagoDate = c.fechaPagoReal || c.fechaVencimiento;
    const timing: InstallmentPaymentTiming =
      c.estadoPago ||
      (c.estado === 'adelantada'
        ? 'Adelantada'
        : pagoDate > c.fechaVencimiento
          ? 'Atrasada'
          : 'En fecha');
    const mora = c.moraMonto || 0;
    items.push({
      id: `cuota-${c.numero}`,
      reciboNumero: c.reciboNumero || 1000 + c.numero,
      concepto: `Cuota ${c.numero}/${op.cuotas.length}`,
      fechaVencimiento: c.fechaVencimiento,
      fechaPagoReal: pagoDate,
      estadoPago: timing,
      moraMonto: mora,
      moraNota: c.moraNota,
      montoBase: c.monto,
      montoTotal: c.monto + mora,
      metodoPago: c.metodoPago || 'Transferencia',
      esAdelantada: c.estado === 'adelantada' || timing === 'Adelantada',
    });
  }

  return items;
}

async function loadLogoBase64(): Promise<string | null> {
  try {
    const res = await fetch('/assets/logo.png');
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export const FinalizedRecordsView: React.FC<FinalizedRecordsViewProps> = ({
  operations,
}) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceipt | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState<'single' | 'multi' | null>(null);

  const finalizedList = useMemo(() => {
    return operations
      .map((op) => ({
        op,
        summary: getOperationSummary(op),
        timeline: buildTimelineItems(op),
      }))
      .filter(({ summary }) => summary.grupoEstado === 'cancelado')
      .map((item) => {
        const lastDate =
          item.op.fechaFinalizacion ||
          item.timeline[item.timeline.length - 1]?.fechaPagoReal ||
          item.op.fechaVenta;
        return {
          ...item,
          fechaCancelacion: lastDate,
        };
      })
      .sort((a, b) => b.fechaCancelacion.localeCompare(a.fechaCancelacion));
  }, [operations]);

  const filtered = finalizedList.filter(({ op }) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      op.clienteNombre.toLowerCase().includes(q) ||
      op.clienteDni.toLowerCase().includes(q) ||
      op.vehiculoNombre.toLowerCase().includes(q)
    );
  });

  const selected =
    finalizedList.find((f) => f.op.id === selectedId) || null;

  // Calendar state based on selected operation
  const paymentMonths = useMemo(() => {
    if (!selected) return [];
    const set = new Set<string>();
    for (const item of selected.timeline) {
      if (item.fechaPagoReal) set.add(item.fechaPagoReal.slice(0, 7));
    }
    return Array.from(set).sort();
  }, [selected]);

  const [calendarMonth, setCalendarMonth] = useState<string>('');

  const activeMonth =
    calendarMonth && selected
      ? calendarMonth
      : paymentMonths[paymentMonths.length - 1] ||
        new Date().toISOString().slice(0, 7);

  const [calYear, calMonthNum] = activeMonth.split('-').map(Number);

  const calendarDays = useMemo(() => {
    if (!calYear || !calMonthNum) return [];
    const firstDay = new Date(calYear, calMonthNum - 1, 1);
    const daysInMonth = new Date(calYear, calMonthNum, 0).getDate();
    // Monday=0 .. Sunday=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; iso?: string }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonthNum).padStart(2, '0')}-${String(
        d
      ).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calYear, calMonthNum]);

  const paymentsByDay = useMemo(() => {
    const map: Record<string, TimelinePaymentItem[]> = {};
    if (!selected) return map;
    for (const item of selected.timeline) {
      if (!item.fechaPagoReal) continue;
      if (!map[item.fechaPagoReal]) map[item.fechaPagoReal] = [];
      map[item.fechaPagoReal].push(item);
    }
    return map;
  }, [selected]);

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonthNum - 1 + delta, 1);
    const next = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    setCalendarMonth(next);
    setSelectedDayKey(null);
  };

  // --- PDF 1: Todo en 1 Hoja (Constancia Completa / Libre Deuda) ---
  const handleDownloadSinglePageCertificate = async () => {
    if (!selected) return;
    setExportingPdf('single');
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const logoB64 = await loadLogoBase64();

      // Header bar
      pdf.setFillColor(10, 10, 11);
      pdf.rect(0, 0, pageW, 28, 'F');
      if (logoB64) {
        pdf.addImage(logoB64, 'PNG', 12, 4, 42, 19);
      }
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.text('CONSTANCIA DE LIBRE DEUDA', pageW - 14, 12, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(200, 200, 205);
      pdf.text(
        'LAYUS MOTORS OK • Termas de Río Hondo, Santiago del Estero',
        pageW - 14,
        18,
        { align: 'right' }
      );
      pdf.text(
        `Fecha de emisión: ${formatDateAR(new Date().toISOString().slice(0, 10))}`,
        pageW - 14,
        23,
        { align: 'right' }
      );

      // Libre Deuda Banner
      pdf.setFillColor(236, 253, 245);
      pdf.setDrawColor(167, 243, 208);
      pdf.roundedRect(14, 34, pageW - 28, 16, 2, 2, 'FD');
      pdf.setTextColor(6, 95, 70);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.text(
        'FINANCIACIÓN CANCELADA AL 100% — LIBRE DEUDA OFICIAL',
        pageW / 2,
        41,
        { align: 'center' }
      );
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(
        'Se deja constancia de que el titular ha abonado la totalidad de las cuotas pactadas sin registrar deuda pendiente.',
        pageW / 2,
        46.5,
        { align: 'center' }
      );

      // Client & Vehicle Summary Box
      pdf.setDrawColor(228, 228, 231);
      pdf.setFillColor(250, 250, 250);
      pdf.roundedRect(14, 55, pageW - 28, 28, 2, 2, 'FD');
      pdf.setTextColor(24, 24, 27);
      pdf.setFontSize(9);

      pdf.setFont('helvetica', 'bold');
      pdf.text('Cliente:', 18, 62);
      pdf.setFont('helvetica', 'normal');
      pdf.text(selected.op.clienteNombre, 36, 62);

      pdf.setFont('helvetica', 'bold');
      pdf.text('D.N.I.:', 120, 62);
      pdf.setFont('helvetica', 'normal');
      pdf.text(selected.op.clienteDni, 134, 62);

      pdf.setFont('helvetica', 'bold');
      pdf.text('Domicilio:', 18, 68.5);
      pdf.setFont('helvetica', 'normal');
      pdf.text(selected.op.clienteDomicilio || '—', 38, 68.5);

      pdf.setFont('helvetica', 'bold');
      pdf.text('Vehículo:', 18, 75);
      pdf.setFont('helvetica', 'normal');
      pdf.text(selected.op.vehiculoNombre, 38, 75);

      pdf.setFont('helvetica', 'bold');
      pdf.text('Inicio:', 120, 75);
      pdf.setFont('helvetica', 'normal');
      pdf.text(formatDateAR(selected.op.fechaVenta), 134, 75);

      pdf.setFont('helvetica', 'bold');
      pdf.text('Cancelación:', 158, 75);
      pdf.setFont('helvetica', 'normal');
      pdf.text(formatDateAR(selected.fechaCancelacion), 180, 75);

      // Table Header
      let y = 90;
      pdf.setFillColor(24, 24, 27);
      pdf.rect(14, y, pageW - 28, 7.5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.text('N° RECIBO', 17, y + 5);
      pdf.text('CONCEPTO', 39, y + 5);
      pdf.text('VENCIMIENTO', 84, y + 5);
      pdf.text('FECHA PAGO', 110, y + 5);
      pdf.text('ESTADO', 135, y + 5);
      pdf.text('MORA', 161, y + 5);
      pdf.text('MONTO', pageW - 17, y + 5, { align: 'right' });

      y += 7.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);

      const rowHeight = Math.min(7, Math.max(5.2, 130 / Math.max(1, selected.timeline.length)));

      selected.timeline.forEach((item, idx) => {
        if (idx % 2 === 1) {
          pdf.setFillColor(248, 250, 252);
          pdf.rect(14, y, pageW - 28, rowHeight, 'F');
        }
        pdf.setTextColor(24, 24, 27);
        pdf.text(`#${String(item.reciboNumero).padStart(6, '0')}`, 17, y + rowHeight - 2);
        pdf.text(item.concepto.slice(0, 26), 39, y + rowHeight - 2);
        pdf.text(formatDateAR(item.fechaVencimiento), 84, y + rowHeight - 2);
        pdf.text(formatDateAR(item.fechaPagoReal), 110, y + rowHeight - 2);
        pdf.text(item.estadoPago, 135, y + rowHeight - 2);
        pdf.text(item.moraMonto > 0 ? formatARS(item.moraMonto) : '—', 161, y + rowHeight - 2);
        pdf.setFont('helvetica', 'bold');
        pdf.text(formatARS(item.montoTotal), pageW - 17, y + rowHeight - 2, {
          align: 'right',
        });
        pdf.setFont('helvetica', 'normal');
        y += rowHeight;
      });

      // Total Box
      y += 4;
      pdf.setFillColor(244, 244, 245);
      pdf.setDrawColor(212, 212, 216);
      pdf.roundedRect(14, y, pageW - 28, 12, 2, 2, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(24, 24, 27);
      pdf.text(
        `TOTAL FINAL ABONADO (${selected.op.cuotas.length} cuotas${
          selected.summary.totalMoraCobrada > 0
            ? ` + Mora ${formatARS(selected.summary.totalMoraCobrada)}`
            : ''
        }):`,
        18,
        y + 7.5
      );
      pdf.setFontSize(11);
      pdf.setTextColor(5, 150, 105);
      pdf.text(formatARS(selected.summary.totalIngresadoReal), pageW - 18, y + 7.5, {
        align: 'right',
      });

      // Signature Footer
      const sigY = Math.max(y + 30, 260);
      pdf.setDrawColor(161, 161, 170);
      pdf.line(25, sigY, 85, sigY);
      pdf.line(pageW - 85, sigY, pageW - 25, sigY);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(82, 82, 91);
      pdf.text(`Titular: ${selected.op.clienteNombre}`, 55, sigY + 5, {
        align: 'center',
      });
      pdf.text('Firma y Sello LAYUS MOTORS OK', pageW - 55, sigY + 5, {
        align: 'center',
      });

      pdf.save(
        `Constancia-Libre-Deuda-${selected.op.clienteNombre.replace(/\s+/g, '_')}.pdf`
      );
    } finally {
      setExportingPdf(null);
    }
  };

  // --- PDF 2: Todos los Comprobantes en PDF Multipágina (1 por hoja) ---
  const handleDownloadMultiPageReceipts = async () => {
    if (!selected) return;
    setExportingPdf('multi');
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const logoB64 = await loadLogoBase64();

      selected.timeline.forEach((item, index) => {
        if (index > 0) pdf.addPage();
        const paddedNo = String(item.reciboNumero).padStart(6, '0');

        // Card border
        pdf.setDrawColor(212, 212, 216);
        pdf.roundedRect(16, 18, pageW - 32, 140, 3, 3, 'S');

        if (logoB64) {
          pdf.addImage(logoB64, 'PNG', 22, 24, 45, 20);
        }
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(24, 24, 27);
        pdf.text('LAYUS MOTORS OK', 22, 50);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(113, 113, 122);
        pdf.text('Termas de Río Hondo • Santiago del Estero', 22, 55);

        pdf.setFillColor(24, 24, 27);
        pdf.roundedRect(pageW - 62, 24, 40, 8, 1.5, 1.5, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.5);
        pdf.text('RECIBO OFICIAL', pageW - 42, 29.5, { align: 'center' });

        pdf.setTextColor(24, 24, 27);
        pdf.setFontSize(13);
        pdf.text(`N° ${paddedNo}`, pageW - 22, 40, { align: 'right' });
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(113, 113, 122);
        pdf.text(`Fecha pago: ${formatDateAR(item.fechaPagoReal)}`, pageW - 22, 46, {
          align: 'right',
        });

        pdf.setDrawColor(24, 24, 27);
        pdf.line(22, 60, pageW - 22, 60);

        const rows = [
          ['Cliente:', selected.op.clienteNombre],
          ['D.N.I.:', selected.op.clienteDni],
          ['Vehículo:', selected.op.vehiculoNombre],
          ['Concepto:', item.concepto],
          ['Vencimiento pactado:', formatDateAR(item.fechaVencimiento)],
          ['Condición de pago:', item.estadoPago],
          ['Forma de pago:', item.metodoPago],
          ...(item.moraMonto > 0
            ? [['Mora cobrada:', `${formatARS(item.moraMonto)} ${item.moraNota ? `(${item.moraNota})` : ''}`]]
            : []),
        ];

        let ry = 70;
        pdf.setFontSize(9.5);
        rows.forEach(([lbl, val]) => {
          pdf.setTextColor(113, 113, 122);
          pdf.setFont('helvetica', 'normal');
          pdf.text(lbl, 22, ry);
          pdf.setTextColor(24, 24, 27);
          pdf.setFont('helvetica', 'bold');
          pdf.text(val, pageW - 22, ry, { align: 'right' });
          ry += 7.5;
        });

        pdf.setFillColor(244, 244, 245);
        pdf.roundedRect(22, ry + 3, pageW - 44, 15, 2, 2, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(82, 82, 91);
        pdf.text('TOTAL ABONADO', 28, ry + 12.5);
        pdf.setFontSize(15);
        pdf.setTextColor(24, 24, 27);
        pdf.text(formatARS(item.montoTotal), pageW - 28, ry + 13, {
          align: 'right',
        });
      });

      pdf.save(
        `Comprobantes-Separados-${selected.op.clienteNombre.replace(/\s+/g, '_')}.pdf`
      );
    } finally {
      setExportingPdf(null);
    }
  };

  if (selected) {
    const whatsappLibreDeuda = [
      `*LAYUS MOTORS OK* — Termas de Río Hondo`,
      `✅ *CONSTANCIA DE CANCELACIÓN / LIBRE DEUDA*`,
      ``,
      `👤 *Titular:* ${selected.op.clienteNombre} (DNI ${selected.op.clienteDni})`,
      `🏍️ *Unidad:* ${selected.op.vehiculoNombre}`,
      `📅 *Fecha inicio:* ${formatDateAR(selected.op.fechaVenta)}`,
      `🏁 *Fecha cancelación:* ${formatDateAR(selected.fechaCancelacion)}`,
      `💵 *Total abonado (${selected.op.cuotas.length} cuotas):* ${formatARS(selected.summary.totalIngresadoReal)}`,
      ``,
      `¡Muchas gracias por confiar en Layus Motors!`,
    ].join('\n');

    return (
      <div className="space-y-6">
        {/* Back & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setCalendarMonth('');
                setSelectedDayKey(null);
              }}
              className="p-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-zinc-900">
                  {selected.op.clienteNombre}
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Cancelada 100% (Libre Deuda)
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                DNI {selected.op.clienteDni} • {selected.op.vehiculoNombre} • Inicio:{' '}
                {formatDateAR(selected.op.fechaVenta)} • Finalizada:{' '}
                {formatDateAR(selected.fechaCancelacion)}
              </p>
            </div>
          </div>

          <a
            href={buildWhatsAppUrl(selected.op.clienteTelefono, whatsappLibreDeuda)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <MessageCircle className="w-4 h-4" />
            Compartir Libre Deuda por WhatsApp
          </a>
        </div>

        {/* Download Actions Bar */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              Opciones de Descarga Oficial (PDF)
            </h3>
            <p className="text-xs text-zinc-500">
              Total abonado: <strong>{formatARS(selected.summary.totalIngresadoReal)}</strong>{' '}
              {selected.summary.totalMoraCobrada > 0 &&
                `(incluye ${formatARS(selected.summary.totalMoraCobrada)} de mora)`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadSinglePageCertificate}
              disabled={exportingPdf !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer shadow-md shadow-[#DC2626]/20 disabled:opacity-50"
            >
              {exportingPdf === 'single' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Descargar Todo en 1 Hoja (Constancia Completa)
            </button>
            <button
              type="button"
              onClick={handleDownloadMultiPageReceipts}
              disabled={exportingPdf !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {exportingPdf === 'multi' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
              Descargar Comprobantes por Separado (PDF)
            </button>
          </div>
        </div>

        {/* Two Integrated Views: Calendar + Chronological Receipts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 1. Calendario de Pagos Realizados */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-sm font-bold text-zinc-900">
                  Calendario de Pagos
                </h3>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-lg hover:bg-zinc-100 border border-zinc-200 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-semibold text-zinc-900 px-2 min-w-[110px] text-center">
                  {MESES_ES[(calMonthNum || 1) - 1]} {calYear}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-lg hover:bg-zinc-100 border border-zinc-200 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick-jump month pills */}
            {paymentMonths.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {paymentMonths.map((ym) => {
                  const [y, m] = ym.split('-').map(Number);
                  return (
                    <button
                      key={ym}
                      type="button"
                      onClick={() => {
                        setCalendarMonth(ym);
                        setSelectedDayKey(null);
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer border ${
                        ym === activeMonth
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:text-zinc-900'
                      }`}
                    >
                      {MESES_ES[m - 1].slice(0, 3)} {y}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {DIAS_SEMANA.map((d) => (
                <div
                  key={d}
                  className="text-[10px] font-semibold text-zinc-400 py-1"
                >
                  {d}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="h-9" />;
                }
                const dayPayments = paymentsByDay[cell.iso] || [];
                const hasMora = dayPayments.some((p) => p.moraMonto > 0);
                const hasLateNoMora = dayPayments.some(
                  (p) => p.estadoPago === 'Atrasada' && p.moraMonto === 0
                );
                const isSelectedDay = selectedDayKey === cell.iso;

                let dayClass =
                  'bg-zinc-50 text-zinc-700 hover:bg-zinc-100 border-transparent';
                if (dayPayments.length > 0) {
                  if (hasMora) {
                    dayClass =
                      'bg-rose-600 text-white font-bold border-rose-700 shadow-xs';
                  } else if (hasLateNoMora) {
                    dayClass =
                      'bg-amber-400 text-amber-950 font-bold border-amber-500 shadow-xs';
                  } else {
                    dayClass =
                      'bg-emerald-500 text-white font-bold border-emerald-600 shadow-xs';
                  }
                }

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() =>
                      dayPayments.length > 0 && setSelectedDayKey(cell.iso!)
                    }
                    title={
                      dayPayments.length > 0
                        ? dayPayments
                            .map(
                              (p) =>
                                `${p.concepto}: ${formatARS(p.montoTotal)} (Recibo #${p.reciboNumero})`
                            )
                            .join('\n')
                        : undefined
                    }
                    className={`h-9 rounded-lg border text-xs flex items-center justify-center transition-all ${
                      dayPayments.length > 0 ? 'cursor-pointer' : 'cursor-default'
                    } ${dayClass} ${
                      isSelectedDay ? 'ring-2 ring-zinc-900 ring-offset-1' : ''
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100 text-[11px] text-zinc-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> En fecha / Adelantada
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Atraso sin mora
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Con Mora
              </span>
            </div>

            {/* Selected Day Detail */}
            {selectedDayKey && paymentsByDay[selectedDayKey] && (
              <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 space-y-2 text-xs">
                <div className="font-bold text-zinc-900">
                  Pagos del {formatDateAR(selectedDayKey)}
                </div>
                {paymentsByDay[selectedDayKey].map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-zinc-200 rounded-lg p-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-zinc-900">
                        {p.concepto} • Recibo #{String(p.reciboNumero).padStart(6, '0')}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {p.estadoPago} • {p.metodoPago}
                        {p.moraMonto > 0 && (
                          <span className="text-rose-600 font-semibold">
                            {' '}
                            • Mora: {formatARS(p.moraMonto)}
                            {p.moraNota ? ` (${p.moraNota})` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-bold text-zinc-900">
                      {formatARS(p.montoTotal)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Listado Cronológico de Comprobantes Entregados */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-zinc-900 mb-3">
              Listado Cronológico de Comprobantes Entregados
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-[10px] font-semibold text-zinc-500 uppercase">
                    <th className="pb-2.5 pr-2">Recibo</th>
                    <th className="pb-2.5 px-2">Concepto</th>
                    <th className="pb-2.5 px-2">Vto / Pago Real</th>
                    <th className="pb-2.5 px-2">Estado / Mora</th>
                    <th className="pb-2.5 px-2 text-right">Monto</th>
                    <th className="pb-2.5 pl-2 text-right">PDF/PNG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {selected.timeline.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50">
                      <td className="py-2.5 pr-2 font-mono font-semibold text-zinc-700">
                        #{String(item.reciboNumero).padStart(6, '0')}
                      </td>
                      <td className="py-2.5 px-2 font-semibold text-zinc-900">
                        {item.concepto}
                      </td>
                      <td className="py-2.5 px-2 text-zinc-600">
                        <div>Vto: {formatDateAR(item.fechaVencimiento)}</div>
                        <div className="text-[11px] font-medium text-zinc-900">
                          Pagó: {formatDateAR(item.fechaPagoReal)}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            item.moraMonto > 0
                              ? 'bg-rose-100 text-rose-800'
                              : item.estadoPago === 'Atrasada'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.estadoPago}
                        </span>
                        {item.moraMonto > 0 && (
                          <div className="text-[10px] font-semibold text-rose-600 mt-0.5">
                            +{formatARS(item.moraMonto)} mora
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-zinc-900">
                        {formatARS(item.montoTotal)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveReceipt({
                              reciboNumero: item.reciboNumero,
                              fechaEmision: `${item.fechaPagoReal}T12:00:00`,
                              clienteNombre: selected.op.clienteNombre,
                              clienteDni: selected.op.clienteDni,
                              clienteTelefono: selected.op.clienteTelefono,
                              vehiculoNombre: selected.op.vehiculoNombre,
                              concepto: `${item.concepto}${
                                item.esAdelantada ? ' (Adelantada)' : ''
                              }${
                                item.moraMonto > 0
                                  ? ` + Mora ${formatARS(item.moraMonto)}`
                                  : ''
                              }`,
                              montoAbonado: item.montoTotal,
                              metodoPago: item.metodoPago,
                              saldoPendienteActualizado: 0,
                              proximoVencimiento: null,
                              esAdelantada: item.esAdelantada,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-medium text-zinc-800 cursor-pointer"
                        >
                          <FileText className="w-3 h-3 text-emerald-600" />
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {activeReceipt && (
          <ReceiptModal
            receipt={activeReceipt}
            onClose={() => setActiveReceipt(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-600" />
            Historial / Constancias Finalizadas
          </h2>
          <p className="text-xs text-zinc-500">
            Expedientes de clientes que completaron su financiación al 100% (Libre Deuda)
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, DNI o vehículo..."
            className="w-full bg-white border border-zinc-200 rounded-xl pl-10 pr-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl py-16 text-center shadow-xs">
          <Award className="w-10 h-10 text-zinc-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-zinc-900">
            Aún no hay financiaciones finalizadas
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Cuando se apruebe la última cuota de un cliente, su expediente aparecerá aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(({ op, summary, fechaCancelacion }) => (
            <button
              key={op.id}
              type="button"
              onClick={() => {
                setSelectedId(op.id);
                setCalendarMonth('');
                setSelectedDayKey(null);
              }}
              className="text-left bg-white border border-zinc-200 hover:border-emerald-400 rounded-2xl p-5 space-y-3 transition-all shadow-xs hover:shadow-md cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1.5">
                    <CheckCircle2 className="w-3 h-3" /> Cancelada 100%
                  </span>
                  <h3 className="text-base font-bold text-zinc-900">
                    {op.clienteNombre}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    DNI {op.clienteDni} • {op.vehiculoNombre}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 text-xs">
                <div>
                  <span className="block text-[10px] text-zinc-500">Inicio</span>
                  <span className="font-medium text-zinc-800">
                    {formatDateAR(op.fechaVenta)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500">Cancelación</span>
                  <span className="font-semibold text-emerald-700">
                    {formatDateAR(fechaCancelacion)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500">Cuotas</span>
                  <span className="font-medium text-zinc-800">
                    {op.cuotas.length} abonadas
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500">Total Abonado</span>
                  <span className="font-bold text-zinc-900">
                    {formatARS(summary.totalIngresadoReal)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
