import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  TrendingUp,
  Wallet,
  Clock,
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  ArrowUpRight,
  CalendarClock,
  DollarSign,
  Layers,
  Banknote,
  Copy,
  Check,
  FileSpreadsheet,
  Download,
  Loader2,
  Eye,
  X,
} from 'lucide-react';
import { CashSale, ClientOperation, Vehicle } from '../types';
import { computeDashboardMetrics, computeMonthlyReport } from '../utils/finance';
import {
  buildWhatsAppUrl,
  formatARS,
  formatDateAR,
  getTodayISO,
} from '../utils/formatters';

interface DashboardViewProps {
  operations: ClientOperation[];
  vehicles: Vehicle[];
  cashSales: CashSale[];
  onSelectOperation: (operationId: string) => void;
  onNavigateTab: (tab: 'catalogo' | 'contado' | 'clientes' | 'cotizador') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  operations,
  vehicles,
  cashSales,
  onSelectOperation,
  onNavigateTab,
}) => {
  const [profitScope, setProfitScope] = useState<'mes' | 'historico'>('mes');
  const [reportMonth, setReportMonth] = useState<string>(() =>
    getTodayISO().slice(0, 7)
  );
  const [copiedReport, setCopiedReport] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showMonthDetail, setShowMonthDetail] = useState<string | null>(null);

  const metrics = computeDashboardMetrics(operations, vehicles, cashSales);
  const monthlyReport = computeMonthlyReport(operations, reportMonth);

  const whatsappReportText = [
    `📊 *LAYUSMOTORSOK — INGRESOS Y GANANCIAS*`,
    `📅 *${monthlyReport.mesLabelUpper}*`,
    ``,
    `━━━━━━━━━━━━━━`,
    `💰 *1. INGRESOS POR CUOTAS*`,
    `━━━━━━━━━━━━━━`,
    ``,
    `💵 Total de cuotas programadas: ${formatARS(monthlyReport.totalProgramadoCuotas)}`,
    ``,
    `✅ Cuotas ya cobradas: ${formatARS(monthlyReport.totalCobradoCuotas)}`,
    ``,
    `⏳ Cuotas pendientes de cobro: ${formatARS(monthlyReport.totalPendienteCuotas)}`,
    ``,
    `━━━━━━━━━━━━━━`,
    `📈 *2. GANANCIA DEL MES*`,
    `━━━━━━━━━━━━━━`,
    ``,
    ...(monthlyReport.gananciaPorCliente.length > 0
      ? monthlyReport.gananciaPorCliente.flatMap((c) => [
          `🏍️ ${c.clienteNombre}: ${formatARS(c.gananciaMes)}`,
          ``,
        ])
      : [`Sin ganancias registradas en este mes.`, ``]),
    `━━━━━━━━━━━━━━`,
    ``,
    `💰 *GANANCIA TOTAL ESTIMADA: ${formatARS(monthlyReport.gananciaPrevistaMes)}*`,
    ``,
    `━━━━━━━━━━━━━━`,
    `📌 *RESUMEN*`,
    ``,
    `💵 Ingresos totales previstos: ${formatARS(monthlyReport.totalProgramadoCuotas)}`,
    ``,
    `📈 Ganancia estimada: ${formatARS(monthlyReport.gananciaPrevistaMes)}`,
    ``,
    `💼 Recuperación de capital: ${formatARS(monthlyReport.recuperacionPrevistaMes)}`,
    ``,
    `⏳ Pendiente de ingresar: ${formatARS(monthlyReport.totalPendienteCuotas)}`,
    ``,
    `*LAYUSMOTORSOK*`,
  ].join('\n');

  const handleCopyReport = async () => {
    await navigator.clipboard.writeText(whatsappReportText);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  const handleDownloadMonthlyPdf = async () => {
    setDownloadingPdf(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();

      let logoB64: string | null = null;
      try {
        const res = await fetch('/assets/logo.png');
        const blob = await res.blob();
        logoB64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      } catch {
        logoB64 = null;
      }

      // Black branded header
      pdf.setFillColor(10, 10, 11);
      pdf.rect(0, 0, pageW, 28, 'F');
      if (logoB64) {
        pdf.addImage(logoB64, 'PNG', 12, 4, 42, 19);
      }
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.text('REPORTE DE INGRESOS Y GANANCIAS', pageW - 14, 11, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(220, 38, 38);
      pdf.text(monthlyReport.mesLabelUpper, pageW - 14, 17, { align: 'right' });
      pdf.setFontSize(8);
      pdf.setTextColor(200, 200, 205);
      pdf.text(
        `LAYUS MOTORS OK • Emitido: ${formatDateAR(getTodayISO())}`,
        pageW - 14,
        23,
        { align: 'right' }
      );

      // Section 1: Ingresos por Cuotas
      let y = 36;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(24, 24, 27);
      pdf.text('1. INGRESOS POR CUOTAS DEL MES', 14, y);
      y += 4;

      const boxW = (pageW - 34) / 3;
      const boxes = [
        {
          label: 'TOTAL PROGRAMADAS',
          val: formatARS(monthlyReport.totalProgramadoCuotas),
          bg: [248, 250, 252] as const,
          txt: [24, 24, 27] as const,
        },
        {
          label: 'YA COBRADAS',
          val: formatARS(monthlyReport.totalCobradoCuotas),
          bg: [236, 253, 245] as const,
          txt: [5, 150, 105] as const,
        },
        {
          label: 'PENDIENTES DE COBRO',
          val: formatARS(monthlyReport.totalPendienteCuotas),
          bg: [255, 251, 235] as const,
          txt: [217, 119, 6] as const,
        },
      ];

      boxes.forEach((b, idx) => {
        const bx = 14 + idx * (boxW + 3);
        pdf.setFillColor(b.bg[0], b.bg[1], b.bg[2]);
        pdf.setDrawColor(228, 228, 231);
        pdf.roundedRect(bx, y, boxW, 16, 2, 2, 'FD');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7);
        pdf.setTextColor(113, 113, 122);
        pdf.text(b.label, bx + 4, y + 5.5);
        pdf.setFontSize(11);
        pdf.setTextColor(b.txt[0], b.txt[1], b.txt[2]);
        pdf.text(b.val, bx + 4, y + 12.5);
      });

      y += 24;

      // Section 2: Ganancia del Mes por Cliente
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(24, 24, 27);
      pdf.text('2. DETALLE DE GANANCIA DEL MES POR CLIENTE', 14, y);
      y += 4;

      const drawTableHeader = (startY: number) => {
        pdf.setFillColor(24, 24, 27);
        pdf.rect(14, startY, pageW - 28, 7.5, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        pdf.text('CLIENTE', 17, startY + 5);
        pdf.text('UNIDAD', 84, startY + 5);
        pdf.text('COBRADO MES', 152, startY + 5, { align: 'right' });
        pdf.text('GANANCIA MES', pageW - 17, startY + 5, { align: 'right' });
        return startY + 7.5;
      };

      y = drawTableHeader(y);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);

      if (monthlyReport.gananciaPorCliente.length === 0) {
        pdf.setTextColor(113, 113, 122);
        pdf.text('No se registran movimientos de cuotas en este mes.', 17, y + 6);
        y += 10;
      } else {
        monthlyReport.gananciaPorCliente.forEach((c, idx) => {
          if (y > pageH - 45) {
            pdf.addPage();
            y = drawTableHeader(16);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8);
          }
          if (idx % 2 === 1) {
            pdf.setFillColor(248, 250, 252);
            pdf.rect(14, y, pageW - 28, 6.5, 'F');
          }
          pdf.setTextColor(24, 24, 27);
          pdf.text(c.clienteNombre.slice(0, 32), 17, y + 4.5);
          pdf.setTextColor(82, 82, 91);
          pdf.text(c.vehiculoNombre.slice(0, 28), 84, y + 4.5);
          pdf.setTextColor(24, 24, 27);
          pdf.text(formatARS(c.cobradoMes), 152, y + 4.5, { align: 'right' });
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(5, 150, 105);
          pdf.text(formatARS(c.gananciaMes), pageW - 17, y + 4.5, { align: 'right' });
          pdf.setFont('helvetica', 'normal');
          y += 6.5;
        });
      }

      if (y > pageH - 55) {
        pdf.addPage();
        y = 18;
      } else {
        y += 8;
      }

      // Section 3: Resumen Ejecutivo
      pdf.setFillColor(244, 244, 245);
      pdf.setDrawColor(212, 212, 216);
      pdf.roundedRect(14, y, pageW - 28, 36, 2, 2, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(24, 24, 27);
      pdf.text(`RESUMEN EJECUTIVO — ${monthlyReport.mesLabelUpper}`, 18, y + 7);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      const summaryLeft = [
        `Ingresos totales previstos: ${formatARS(monthlyReport.totalProgramadoCuotas)}`,
        `Ganancia total estimada: ${formatARS(monthlyReport.gananciaPrevistaMes)}`,
        `Recuperación de capital prevista: ${formatARS(monthlyReport.recuperacionPrevistaMes)}`,
        `Pendiente de ingresar: ${formatARS(monthlyReport.totalPendienteCuotas)}`,
      ];
      summaryLeft.forEach((line, i) => {
        pdf.text(line, 18, y + 14 + i * 5.2);
      });

      const summaryRight = [
        `Cobrado en recuperación (real): ${formatARS(monthlyReport.cobradoRecuperacionMes)}`,
        `Cobrado de ganancia (real): ${formatARS(monthlyReport.cobradoGananciaMes)}`,
        `Total financiado en la calle: ${formatARS(metrics.totalEnLaCalle)}`,
        `Inversión total a costo: ${formatARS(metrics.inversionTotalACosto)}`,
      ];
      summaryRight.forEach((line, i) => {
        pdf.text(line, pageW - 18, y + 14 + i * 5.2, { align: 'right' });
      });

      pdf.setFontSize(7.5);
      pdf.setTextColor(161, 161, 170);
      pdf.text(
        'LAYUS MOTORS OK • Termas de Río Hondo, Santiago del Estero • Reporte interno',
        pageW / 2,
        pageH - 10,
        { align: 'center' }
      );

      pdf.save(`Reporte-LayusMotors-${reportMonth}.pdf`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const porcentajeCobroMes =
    metrics.proyectadoMesActual > 0
      ? Math.min(100, Math.round((metrics.cobradoMesActual / metrics.proyectadoMesActual) * 100))
      : metrics.cobradoMesActual > 0
        ? 100
        : 0;

  const diferenciaFinanciacion = metrics.gananciaFinanciadaTotal - metrics.gananciaContadoTotal;

  const disponiblesCount = vehicles.filter((v) => v.estado === 'disponible').length;
  const senadosCount = vehicles.filter((v) => v.estado === 'senado').length;

  const gananciaContadoScope =
    profitScope === 'mes'
      ? metrics.gananciaContadoMes
      : metrics.gananciaContadoHistorico;
  const gananciaFinanciacionScope =
    profitScope === 'mes'
      ? metrics.gananciaFinanciacionCobradaMes
      : metrics.gananciaFinanciacionCobradaHistorico;
  const gananciaUnificadaScope =
    profitScope === 'mes'
      ? metrics.gananciaUnificadaMes
      : metrics.gananciaUnificadaHistorico;
  const cantContadoScope =
    profitScope === 'mes'
      ? metrics.cantidadVentasContadoMes
      : metrics.cantidadVentasContadoHistorico;
  const porcentajeRecuperadoGlobal =
    metrics.inversionTotalGlobal > 0
      ? Math.min(
          100,
          Math.round(
            (metrics.capitalRecuperadoGlobal / metrics.inversionTotalGlobal) * 100
          )
        )
      : 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Tablero Financiero
          </h1>
          <p className="text-sm text-zinc-500">
            Resumen en tiempo real • Período actual:{' '}
            <span className="text-zinc-900 font-semibold">{metrics.mesActualLabel}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigateTab('cotizador')}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-700 transition-colors cursor-pointer shadow-xs"
          >
            Cotizador Rápido
          </button>
          <button
            onClick={() => onNavigateTab('contado')}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-emerald-600/20"
          >
            + Venta de Contado
          </button>
          <button
            onClick={() => onNavigateTab('clientes')}
            className="px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-[#DC2626]/20"
          >
            + Nueva Financiación
          </button>
        </div>
      </div>

      {/* 4 Main Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Ingresos del mes en curso */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-500">
              Cobros del Mes ({metrics.mesActualLabel})
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-emerald-600">
              {formatARS(metrics.cobradoMesActual)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Total del mes (cobrado + pendiente):{' '}
              <span className="text-zinc-900 font-semibold">
                {formatARS(metrics.proyectadoMesActual)}
              </span>{' '}
              • Pendiente:{' '}
              <span className="text-amber-600 font-semibold">
                {formatARS(metrics.pendienteMesActual)}
              </span>
              {metrics.atrasadoMesesAnteriores > 0 && (
                <>
                  {' '}
                  • Atrasado de meses anteriores:{' '}
                  <span className="text-rose-600 font-semibold">
                    {formatARS(metrics.atrasadoMesesAnteriores)}
                  </span>
                </>
              )}
            </p>
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-zinc-500">Efectividad (incl. adelantadas)</span>
              <span className="font-semibold text-zinc-900">{porcentajeCobroMes}%</span>
            </div>
            <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${porcentajeCobroMes}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => setShowMonthDetail(getTodayISO().slice(0, 7))}
              className="mt-3 w-full py-1.5 px-2.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-[11px] font-semibold text-zinc-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-600" />
              Ver qué cuotas suman este mes
            </button>
          </div>
        </div>

        {/* KPI 2: Capital Financiado Activo */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-500">
              Capital Financiado Activo
            </span>
            <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-[#DC2626]" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {formatARS(metrics.capitalFinanciadoActivo)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              En {metrics.clientesConSaldo.length}{' '}
              {metrics.clientesConSaldo.length === 1 ? 'operación activa' : 'operaciones activas'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
            <span>Stock disponible: {disponiblesCount}</span>
            <span>Señado: {senadosCount}</span>
          </div>
        </div>

        {/* KPI 3: Saldo Pendiente Total */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-500">
              Saldo Pendiente por Cobrar
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-amber-600">
              {formatARS(metrics.saldoPendienteTotal)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Total restante entre clientes activos
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between text-[11px]">
            <span className="text-zinc-500">Cuotas vencidas:</span>
            <span
              className={`font-semibold ${
                metrics.alertasVencidas.length > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {metrics.alertasVencidas.length}
            </span>
          </div>
        </div>

        {/* KPI 4: Rentabilidad y Márgenes */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-500">
              Rentabilidad Operaciones
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {formatARS(metrics.gananciaFinanciadaTotal)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Ganancia financiada total
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-zinc-100 space-y-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Ganancia contado base:</span>
              <span className="text-zinc-900 font-medium">
                {formatARS(metrics.gananciaContadoTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Plus por financiación:</span>
              <span className="text-emerald-600 font-semibold">
                +{formatARS(Math.max(0, diferenciaFinanciacion))}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Rentabilidad Unificada + Resumen de Capital Global */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Rentabilidad Unificada */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Banknote className="w-4 h-4 text-emerald-600" />
                Rentabilidad Unificada (Ganancia Real en Mano)
              </h2>
              <p className="text-xs text-zinc-500">
                Suma de ganancia por ventas de contado + porción de ganancia real ya cobrada en cuotas
              </p>
            </div>
            <div className="inline-flex items-center bg-zinc-100 border border-zinc-200 p-1 rounded-xl self-start">
              <button
                type="button"
                onClick={() => setProfitScope('mes')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  profitScope === 'mes'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Mes Actual
              </button>
              <button
                type="button"
                onClick={() => setProfitScope('historico')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  profitScope === 'historico'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Histórico
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5">
              <span className="text-[11px] font-medium text-zinc-500 block">
                Ganancia Ventas Contado
              </span>
              <span className="text-lg font-extrabold text-zinc-900 mt-1 block">
                {formatARS(gananciaContadoScope)}
              </span>
              <span className="text-[10px] text-zinc-500">
                {cantContadoScope} {cantContadoScope === 1 ? 'operación' : 'operaciones'}
              </span>
            </div>

            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5">
              <span className="text-[11px] font-medium text-zinc-500 block">
                Ganancia Real Financiación
              </span>
              <span className="text-lg font-extrabold text-zinc-900 mt-1 block">
                {formatARS(gananciaFinanciacionScope)}
              </span>
              <span className="text-[10px] text-zinc-500">
                Solo excedente sobre costo
              </span>
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
              <span className="text-[11px] font-semibold text-emerald-800 block">
                Ganancia Total Unificada
              </span>
              <span className="text-xl font-extrabold text-emerald-700 mt-1 block">
                {formatARS(gananciaUnificadaScope)}
              </span>
              <span className="text-[10px] text-emerald-700/80">
                {profitScope === 'mes' ? metrics.mesActualLabel : 'Acumulado total'}
              </span>
            </div>
          </div>
        </div>

        {/* Resumen de Capital Global */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              Resumen de Capital (Inversión vs. Recuperado)
            </h2>
            <p className="text-xs text-zinc-500">
              Estado global del capital puesto en unidades vendidas
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1 border-b border-zinc-100">
              <span className="text-zinc-500">Inversión Total (Costo):</span>
              <span className="font-bold text-zinc-900">
                {formatARS(metrics.inversionTotalGlobal)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-zinc-100">
              <span className="text-zinc-500">Capital Ya Recuperado:</span>
              <span className="font-bold text-blue-700">
                {formatARS(metrics.capitalRecuperadoGlobal)} ({porcentajeRecuperadoGlobal}%)
              </span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-500">Ganancia Proyectada Pendiente:</span>
              <span className="font-bold text-emerald-600">
                +{formatARS(metrics.gananciaProyectadaPendienteGlobal)}
              </span>
            </div>
          </div>

          <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-500"
              style={{ width: `${porcentajeRecuperadoGlobal}%` }}
            />
          </div>
        </div>
      </div>

      {/* Desglose Real del Ingreso del Mes: Recuperación de Capital vs. Ganancia Neta */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              ¿Cuánto debo cobrar en {metrics.mesActualLabel}? — Desglose Real del Ingreso
            </h2>
            <p className="text-xs text-zinc-500">
              Diferenciación automática entre reposición de costo de unidades y ganancia libre
            </p>
          </div>
          <div className="text-xs font-medium text-zinc-600">
            Total a cobrar este mes:{' '}
            <span className="font-bold text-zinc-900">
              {formatARS(metrics.proyectadoMesActual)}
            </span>{' '}
            ({formatARS(metrics.cobradoMesActual)} cobrado /{' '}
            {formatARS(metrics.pendienteMesActual)} pendiente)
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4 flex items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                🔵 Ingreso por Recuperación de Capital
              </span>
              <p className="text-[11px] text-blue-700/80 mt-0.5">
                Repone el costo total invertido en los vehículos
              </p>
              <p className="text-xs text-blue-800 mt-2">
                Proyectado del mes:{' '}
                <strong>{formatARS(metrics.proyectadoRecuperacionMes)}</strong>
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-[10px] uppercase font-semibold text-blue-700">
                Cobrado Real
              </span>
              <span className="text-xl font-extrabold text-blue-800">
                {formatARS(metrics.cobradoRecuperacionMes)}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 flex items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                🟢 Ingreso por Ganancia Neta Real
              </span>
              <p className="text-[11px] text-emerald-700/80 mt-0.5">
                Ganancia libre para Layus Motors (costo ya cubierto)
              </p>
              <p className="text-xs text-emerald-800 mt-2">
                Proyectado del mes:{' '}
                <strong>{formatARS(metrics.proyectadoGananciaMes)}</strong>
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-[10px] uppercase font-semibold text-emerald-700">
                Cobrado Real
              </span>
              <span className="text-xl font-extrabold text-emerald-700">
                {formatARS(metrics.cobradoGananciaMes)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bloque Directo: COBRADO DEL MES / TOTAL FINANCIADO EN LA CALLE / INVERSIÓN TOTAL A COSTO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. COBRADO DEL MES */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800">
              Cobrado de {monthlyReport.mesLabelUpper}
            </h3>
            <input
              type="month"
              value={reportMonth}
              onChange={(e) => setReportMonth(e.target.value)}
              className="bg-zinc-50 border border-zinc-200 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-800"
            />
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-600 font-medium">1. Cobrado Total:</span>
              <span className="text-base font-extrabold text-zinc-900">
                {formatARS(monthlyReport.totalCobradoCuotas)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-600">2. Cobrado en Recuperación:</span>
              <span className="font-bold text-blue-700">
                {formatARS(monthlyReport.cobradoRecuperacionMes)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-zinc-600">3. Cobrado de Ganancia:</span>
              <span className="font-bold text-emerald-600">
                {formatARS(monthlyReport.cobradoGananciaMes)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowMonthDetail(reportMonth)}
            className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-[11px] font-semibold text-zinc-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#DC2626]" />
            Ver detalle de {monthlyReport.mesLabelUpper}
          </button>
        </div>

        {/* 2. TOTAL FINANCIADO EN LA CALLE */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800">
            Total Financiado en la Calle
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-600 font-medium">1. Total (por cobrar):</span>
              <span className="text-base font-extrabold text-amber-600">
                {formatARS(metrics.totalEnLaCalle)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-600">2. Ganancia Total sobre la Calle:</span>
              <span className="font-bold text-emerald-600">
                {formatARS(metrics.gananciaSobreCalle)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-zinc-600">3. Cobrado Total de Recuperación:</span>
              <span className="font-bold text-blue-700">
                {formatARS(metrics.cobradoRecuperacionCalle)}
              </span>
            </div>
          </div>
        </div>

        {/* 3. INVERSIÓN TOTAL A COSTO */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800">
              Inversión Total a Costo
            </h3>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Capital propio invertido (excluye consignaciones)
            </p>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-zinc-900">
              {formatARS(metrics.inversionTotalACosto)}
            </div>
            <div className="mt-2 pt-2 border-t border-zinc-100 space-y-1 text-[11px] text-zinc-600">
              <div className="flex justify-between">
                <span>Costo en unidades vendidas:</span>
                <span className="font-semibold text-zinc-900">
                  {formatARS(metrics.inversionTotalGlobal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Costo en stock propio disponible/señado:</span>
                <span className="font-semibold text-zinc-900">
                  {formatARS(
                    Math.max(0, metrics.inversionTotalACosto - metrics.inversionTotalGlobal)
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reporte Mensual Estilo LayusMotorsOK (Copiar / WhatsApp) */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#DC2626]" />
              Reporte Mensual de Ingresos y Ganancias — {monthlyReport.mesLabelUpper}
            </h2>
            <p className="text-xs text-zinc-500">
              Resumen automático por cliente con el formato de control diario listo para copiar o enviar por WhatsApp
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMonthlyPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold tracking-wide transition-colors cursor-pointer shadow-sm disabled:opacity-50"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              DESCARGAR
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedReport ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ¡Reporte Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar Reporte
                </>
              )}
            </button>
            <a
              href={buildWhatsAppUrl('', whatsappReportText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Enviar por WhatsApp
            </a>
          </div>
        </div>

        <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-800 bg-zinc-50 border border-zinc-200 rounded-xl p-4 max-h-80 overflow-y-auto leading-relaxed">
          {whatsappReportText}
        </pre>
      </div>

      {/* Middle Section: Quick Alerts + Client Balances Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Alertas Rápidas */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-zinc-900">
                Alertas Rápidas de Cobranza
              </h2>
            </div>
            <span className="text-[11px] text-zinc-500">Próx. 7 días y vencidas</span>
          </div>

          {metrics.alertasVencidas.length === 0 && metrics.alertasProximas.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="text-sm font-medium text-zinc-900">Todo al día</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                No hay cuotas vencidas ni vencimientos en los próximos 7 días.
              </p>
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-[380px] pr-1">
              {metrics.alertasVencidas.map(({ op, cuota, diasAtraso }) => {
                const msg = `Hola ${op.clienteNombre}, te escribimos de *Layus Motors* (Termas de Río Hondo). Te recordamos que tu Cuota ${cuota.numero}/${op.cuotas.length} por ${op.vehiculoNombre} de ${formatARS(cuota.monto)} venció el ${formatDateAR(cuota.fechaVencimiento)} (${diasAtraso} días de atraso). ¡Quedamos a disposición!`;
                return (
                  <div
                    key={`${op.id}-${cuota.numero}`}
                    className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 mb-1">
                          VENCIDA • {diasAtraso}d atraso
                        </span>
                        <p className="text-sm font-semibold text-zinc-900">
                          {op.clienteNombre}
                        </p>
                        <p className="text-xs text-zinc-600">
                          {op.vehiculoNombre} • Cuota {cuota.numero}/{op.cuotas.length}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-rose-700">
                          {formatARS(cuota.monto)}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Vto: {formatDateAR(cuota.fechaVencimiento)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={buildWhatsAppUrl(op.clienteTelefono, msg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                      <button
                        onClick={() => onSelectOperation(op.id)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-700 transition-colors cursor-pointer"
                      >
                        Ver Ficha
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {metrics.alertasProximas.map(({ op, cuota, diasRestantes }) => {
                const msg = `Hola ${op.clienteNombre}, te saludamos de *Layus Motors*. Te recordamos que el ${formatDateAR(cuota.fechaVencimiento)} vence tu Cuota ${cuota.numero}/${op.cuotas.length} por ${op.vehiculoNombre} (${formatARS(cuota.monto)}). ¡Muchas gracias!`;
                return (
                  <div
                    key={`${op.id}-${cuota.numero}`}
                    className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 mb-1">
                          {diasRestantes === 0
                            ? 'VENCE HOY'
                            : `VENCE EN ${diasRestantes} DÍAS`}
                        </span>
                        <p className="text-sm font-semibold text-zinc-900">
                          {op.clienteNombre}
                        </p>
                        <p className="text-xs text-zinc-600">
                          {op.vehiculoNombre} • Cuota {cuota.numero}/{op.cuotas.length}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-amber-700">
                          {formatARS(cuota.monto)}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Vto: {formatDateAR(cuota.fechaVencimiento)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={buildWhatsAppUrl(op.clienteTelefono, msg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Recordar WhatsApp
                      </a>
                      <button
                        onClick={() => onSelectOperation(op.id)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-700 transition-colors cursor-pointer"
                      >
                        Cobrar
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Desglose por Cliente y Próximos Vencimientos */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#DC2626]" />
              <h2 className="text-sm font-semibold text-zinc-900">
                Desglose de Saldos por Cliente Activo
              </h2>
            </div>
            <button
              onClick={() => onNavigateTab('clientes')}
              className="text-xs text-[#DC2626] font-medium hover:underline cursor-pointer"
            >
              Ver todos →
            </button>
          </div>

          {metrics.clientesConSaldo.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No hay clientes con saldo pendiente actualmente.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                    <th className="pb-3 pr-3">Cliente / Unidad</th>
                    <th className="pb-3 px-2">Cuotas</th>
                    <th className="pb-3 px-2 text-right">Cuota Mes</th>
                    <th className="pb-3 px-2 text-right">Total Cobrado / Ganancia</th>
                    <th className="pb-3 px-2">Próx. Vto</th>
                    <th className="pb-3 px-2 text-right">Saldo Pendiente</th>
                    <th className="pb-3 pl-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {metrics.clientesConSaldo.map(({ op, summary }) => {
                    const isAtrasado = summary.grupoEstado === 'atrasado';
                    const currentMonthKey = getTodayISO().slice(0, 7);
                    const cuotasEsteMes = op.cuotas.filter((c) =>
                      c.fechaVencimiento.startsWith(currentMonthKey)
                    );
                    const montoCuotaMes = cuotasEsteMes.reduce(
                      (acc, c) => acc + c.monto,
                      0
                    );
                    const pendientesEsteMes = cuotasEsteMes.filter(
                      (c) => c.estado === 'pendiente'
                    );
                    const cuotaMesPagada =
                      cuotasEsteMes.length > 0 && pendientesEsteMes.length === 0;
                    const atrasadas = summary.cuotasVencidas.filter(
                      (c) => !c.fechaVencimiento.startsWith(currentMonthKey)
                    );
                    const montoAtrasado = atrasadas.reduce(
                      (acc, c) => acc + c.monto,
                      0
                    );
                    const proxima = summary.proximaCuota;

                    return (
                      <tr
                        key={op.id}
                        className="hover:bg-zinc-50 transition-colors"
                      >
                        <td className="py-3.5 pr-3">
                          <div className="font-semibold text-zinc-900 text-xs sm:text-sm">
                            {op.clienteNombre}
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">
                            {op.vehiculoNombre}
                          </div>
                        </td>
                        <td className="py-3.5 px-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100 border border-zinc-200 text-zinc-800">
                            {summary.cuotasAbonadas}/{summary.cuotasTotales}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 text-right">
                          {cuotasEsteMes.length > 0 ? (
                            <div>
                              <span className="text-xs font-bold text-zinc-900 block">
                                {formatARS(montoCuotaMes)}
                              </span>
                              <span
                                className={`text-[10px] font-medium ${
                                  cuotaMesPagada ? 'text-emerald-600' : 'text-amber-600'
                                }`}
                              >
                                {cuotaMesPagada
                                  ? 'Pagada'
                                  : `Pendiente (vence ${formatDateAR(
                                      pendientesEsteMes[0]?.fechaVencimiento
                                    )})`}
                              </span>
                            </div>
                          ) : proxima ? (
                            <div>
                              <span className="text-xs font-semibold text-zinc-500 block">
                                {formatARS(proxima.monto)}
                              </span>
                              <span className="text-[10px] text-zinc-400">
                                No vence este mes (próx. {formatDateAR(proxima.fechaVencimiento)})
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400">—</span>
                          )}
                          {montoAtrasado > 0 && (
                            <span className="block text-[10px] font-bold text-rose-600 mt-0.5">
                              + {formatARS(montoAtrasado)} atrasado
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-2 text-right">
                          <div className="text-xs font-bold text-zinc-900">
                            {formatARS(summary.totalIngresadoReal)}
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-600">
                            Ganancia: {formatARS(summary.gananciaRealCobrada)}
                          </div>
                        </td>
                        <td className="py-3.5 px-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isAtrasado ? 'bg-rose-500' : 'bg-emerald-500'
                              }`}
                            />
                            <span className="text-xs text-zinc-800">
                              {formatDateAR(summary.proximoVencimiento)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-2 text-right font-bold text-zinc-900 text-xs sm:text-sm">
                          {formatARS(summary.saldoPendiente)}
                        </td>
                        <td className="py-3.5 pl-2 text-right">
                          <button
                            onClick={() => onSelectOperation(op.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-[#DC2626] border border-zinc-200 hover:border-[#DC2626] text-xs font-medium text-zinc-800 hover:text-white transition-colors cursor-pointer"
                          >
                            Gestionar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Detalle: Qué cuotas suman en el mes */}
      {showMonthDetail && (() => {
        const cobradasMes: Array<{
          op: ClientOperation;
          cuotaNumero: number;
          totalCuotas: number;
          monto: number;
          fechaVto: string;
          fechaPago: string;
        }> = [];
        const pendientesMes: Array<{
          op: ClientOperation;
          cuotaNumero: number;
          totalCuotas: number;
          monto: number;
          fechaVto: string;
        }> = [];

        for (const op of operations) {
          for (const c of op.cuotas) {
            if (
              (c.estado === 'abonada' || c.estado === 'adelantada') &&
              c.fechaPagoReal?.startsWith(showMonthDetail)
            ) {
              cobradasMes.push({
                op,
                cuotaNumero: c.numero,
                totalCuotas: op.cuotas.length,
                monto: c.monto,
                fechaVto: c.fechaVencimiento,
                fechaPago: c.fechaPagoReal,
              });
            }
            if (c.estado === 'pendiente' && c.fechaVencimiento.startsWith(showMonthDetail)) {
              pendientesMes.push({
                op,
                cuotaNumero: c.numero,
                totalCuotas: op.cuotas.length,
                monto: c.monto,
                fechaVto: c.fechaVencimiento,
              });
            }
          }
        }

        const totalCobradoModal = cobradasMes.reduce((acc, x) => acc + x.monto, 0);
        const totalPendienteModal = pendientesMes.reduce((acc, x) => acc + x.monto, 0);

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-3xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
              <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-zinc-900">
                    Detalle exacto del mes ({showMonthDetail})
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Si ves una cuota vieja sumada aquí, tocá &ldquo;Ir a corregir&rdquo; y cambiá su Fecha de Pago Real
                  </p>
                </div>
                <button
                  onClick={() => setShowMonthDetail(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">
                {/* Ya Cobradas */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Cuotas imputadas como COBRADAS en {showMonthDetail} ({cobradasMes.length})
                    </h4>
                    <span className="text-sm font-extrabold text-emerald-700">
                      {formatARS(totalCobradoModal)}
                    </span>
                  </div>
                  {cobradasMes.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-3">
                      No hay cuotas cobradas con fecha de pago en este mes.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {cobradasMes.map((item, idx) => (
                        <div
                          key={`${item.op.id}-${item.cuotaNumero}-${idx}`}
                          className="p-3 bg-white hover:bg-zinc-50 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-zinc-900">
                              {item.op.clienteNombre} — Cuota {item.cuotaNumero}/
                              {item.totalCuotas}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {item.op.vehiculoNombre} • Vto:{' '}
                              {formatDateAR(item.fechaVto)} •{' '}
                              <strong className="text-emerald-700">
                                Pagó el: {formatDateAR(item.fechaPago)}
                              </strong>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-zinc-900">
                              {formatARS(item.monto)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowMonthDetail(null);
                                onSelectOperation(item.op.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-[#DC2626] text-zinc-800 hover:text-white text-[11px] font-medium cursor-pointer transition-colors"
                            >
                              Ir a corregir
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pendientes */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                      Cuotas PENDIENTES que vencen en {showMonthDetail} ({pendientesMes.length})
                    </h4>
                    <span className="text-sm font-extrabold text-amber-600">
                      {formatARS(totalPendienteModal)}
                    </span>
                  </div>
                  {pendientesMes.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-3">
                      No hay cuotas pendientes que venzan en este mes.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {pendientesMes.map((item, idx) => (
                        <div
                          key={`${item.op.id}-p-${item.cuotaNumero}-${idx}`}
                          className="p-3 bg-white hover:bg-zinc-50 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-zinc-900">
                              {item.op.clienteNombre} — Cuota {item.cuotaNumero}/
                              {item.totalCuotas}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {item.op.vehiculoNombre} • Vence:{' '}
                              {formatDateAR(item.fechaVto)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-amber-700">
                              {formatARS(item.monto)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowMonthDetail(null);
                                onSelectOperation(item.op.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer transition-colors"
                            >
                              Ir a cobrar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
