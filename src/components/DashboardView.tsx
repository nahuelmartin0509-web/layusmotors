import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  ArrowUpRight,
  CalendarClock,
  Layers,
  Banknote,
  Copy,
  Check,
  FileSpreadsheet,
  Download,
  Loader2,
  Eye,
  X,
  Handshake,
  HandCoins,
  Store,
  Scale,
  Wallet,
} from 'lucide-react';
import { CashSale, ClientOperation, Vehicle } from '../types';
import {
  computeDashboardMetrics,
  computeMonthlyReport,
  getOperationSummary,
  isLoanOperation,
} from '../utils/finance';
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
  onNavigateTab: (
    tab: 'catalogo' | 'contado' | 'clientes' | 'prestamos' | 'cotizador'
  ) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  operations,
  vehicles,
  cashSales,
  onSelectOperation,
  onNavigateTab,
}) => {
  const [balanceScope, setBalanceScope] = useState<'activos' | 'historico'>(
    'activos'
  );
  const [reportMonth, setReportMonth] = useState<string>(() =>
    getTodayISO().slice(0, 7)
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showMonthDetail, setShowMonthDetail] = useState<string | null>(null);
  const [showBalanceAudit, setShowBalanceAudit] = useState(false);
  const [showStockAudit, setShowStockAudit] = useState(false);

  const todayISO = getTodayISO();
  const currentMonthKey = todayISO.slice(0, 7);
  const metrics = computeDashboardMetrics(
    operations,
    vehicles,
    cashSales,
    todayISO
  );
  const monthlyReport = computeMonthlyReport(
    operations,
    reportMonth,
    vehicles,
    cashSales,
    todayISO
  );

  const activeBalance =
    balanceScope === 'activos'
      ? metrics.balanceFinanciadosActivos
      : metrics.balanceFinanciadosHistorico;

  const reportCubiertoDelMes =
    monthlyReport.cobradoDelMesEnMes + monthlyReport.cobradoDelMesOtroMes;
  const reportExtrasEnMes =
    monthlyReport.cobradoOtrosMesesEnMes + monthlyReport.moraCobradaMes;
  const porcentajeAvanceMes =
    monthlyReport.totalProgramadoCuotas > 0
      ? Math.min(
          100,
          Math.round(
            (reportCubiertoDelMes / monthlyReport.totalProgramadoCuotas) * 100
          )
        )
      : monthlyReport.totalCobradoCuotas > 0
        ? 100
        : 0;

  const clientesConGananciaMes = monthlyReport.gananciaPorCliente.filter(
    (c) => c.gananciaPrevistaMes > 0
  );

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const cierreMensualText = [
    `📊 *LAYUSMOTORSOK — CIERRE ${monthlyReport.mesLabelUpper}*`,
    ``,
    `🏪 Dinero invertido en stock físico: ${formatARS(metrics.stockFisicoPropio)}`,
    `💵 Total cobrado en cuotas: ${formatARS(monthlyReport.totalCobradoCuotas)}`,
    `💼 Recuperación de capital en cuotas: ${formatARS(monthlyReport.cobradoRecuperacionMes)}`,
    `📈 Ganancia cobrada en cuotas: ${formatARS(monthlyReport.cobradoGananciaMes)}`,
    `🤝 Ganancia por ventas de contado: ${formatARS(monthlyReport.gananciaContadoMes)}`,
    `💰 *GANANCIA TOTAL DE ${monthlyReport.mesLabelUpper}: ${formatARS(monthlyReport.gananciaTotalMes)}*`,
    ``,
    `📌 *CAPITAL SIN EFECTIVO*`,
    `• Stock físico: ${formatARS(metrics.stockFisicoPropio)}`,
    `• Financiaciones pendientes: ${formatARS(metrics.totalEnLaCalle)}`,
    `• *TOTAL (sin efectivo): ${formatARS(metrics.capitalTotalSinEfectivo)}*`,
  ].join('\n');

  const balanceFinanciadosText = [
    `📊 *BALANCE DE VEHÍCULOS FINANCIADOS – ${formatDateAR(todayISO)}*`,
    `_(${balanceScope === 'activos' ? 'Cartera Activa Vigente' : 'Histórico + Canceladas'} • ${activeBalance.cantidad} vehículos)_`,
    ``,
    `1. COSTO TOTAL DE LOS VEHÍCULOS`,
    `${formatARS(activeBalance.costoTotalVehiculos)}`,
    ``,
    `2. DINERO YA INGRESADO`,
    `${formatARS(activeBalance.dineroYaIngresado)}`,
    ``,
    `3. DINERO PENDIENTE DE COBRO`,
    `${formatARS(activeBalance.dineroPendienteCobro)}`,
    ``,
    `4. TOTAL DE VENTA PROYECTADO`,
    `${formatARS(activeBalance.totalVentaProyectado)}`,
    ``,
    `5. GANANCIA TOTAL PROYECTADA`,
    `${formatARS(activeBalance.gananciaTotalProyectada)}`,
    ``,
    `RESUMEN:`,
    `Invertí ${formatARS(activeBalance.costoTotalVehiculos)} en vehículos financiados. Ya ingresaron ${formatARS(activeBalance.dineroYaIngresado)} y todavía tengo ${formatARS(activeBalance.dineroPendienteCobro)} pendientes de cobro.`,
    `Si se cobra todo lo pendiente, el total de ingresos será de ${formatARS(activeBalance.totalVentaProyectado)} y la diferencia sobre el costo será una ganancia proyectada de ${formatARS(activeBalance.gananciaTotalProyectada)}.`,
  ].join('\n');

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
    `✅ Cuotas del mes cubiertas: ${formatARS(reportCubiertoDelMes)}`,
    ...(reportExtrasEnMes > 0
      ? [
          ``,
          `✨ Otros meses / adelantadas / mora cobrados en el mes: +${formatARS(reportExtrasEnMes)}`,
          ``,
          `🏦 Total cobrado real en caja del mes: ${formatARS(monthlyReport.totalCobradoCuotas)}`,
        ]
      : []),
    ``,
    `⏳ Cuotas pendientes de cobro: ${formatARS(monthlyReport.totalPendienteCuotas)}`,
    ``,
    `━━━━━━━━━━━━━━`,
    `📈 *2. GANANCIA DEL MES*`,
    `━━━━━━━━━━━━━━`,
    ``,
    ...(clientesConGananciaMes.length > 0
      ? clientesConGananciaMes.flatMap((c) => [
          `🏍️ ${c.clienteNombre}${c.esConsignacion ? ' (Consig.)' : ''}: ${formatARS(c.gananciaPrevistaMes)}`,
          ``,
        ])
      : [`Sin ganancias programadas en este mes.`, ``]),
    `━━━━━━━━━━━━━━`,
    ``,
    `💰 *GANANCIA TOTAL ESTIMADA EN CUOTAS: ${formatARS(monthlyReport.gananciaPrevistaMes)}*`,
    ``,
    `━━━━━━━━━━━━━━`,
    `📌 *RESUMEN*`,
    ``,
    `💵 Ingresos totales previstos: ${formatARS(monthlyReport.totalProgramadoCuotas)}`,
    ``,
    `📈 Ganancia cobrada en cuotas: ${formatARS(monthlyReport.cobradoGananciaMes)}`,
    ``,
    `💼 Recuperación cobrada en cuotas: ${formatARS(monthlyReport.cobradoRecuperacionMes)}`,
    ``,
    `🤝 Ganancia ventas de contado: ${formatARS(monthlyReport.gananciaContadoMes)}`,
    ``,
    `🏆 *GANANCIA TOTAL REAL DEL MES: ${formatARS(monthlyReport.gananciaTotalMes)}*`,
    ``,
    `⏳ Pendiente de ingresar: ${formatARS(monthlyReport.totalPendienteCuotas)}`,
    ...(monthlyReport.consignacionARendirProyectado > 0
      ? [
          ``,
          `🟣 Consignaciones a rendir a dueños (excluido): ${formatARS(monthlyReport.consignacionARendirProyectado)}`,
        ]
      : []),
    ``,
    `*LAYUSMOTORSOK*`,
  ].join('\n');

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
      pdf.text('REPORTE DE INGRESOS Y BALANCE', pageW - 14, 11, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(220, 38, 38);
      pdf.text(monthlyReport.mesLabelUpper, pageW - 14, 17, { align: 'right' });
      pdf.setFontSize(8);
      pdf.setTextColor(200, 200, 205);
      pdf.text(
        `LAYUS MOTORS OK • Emitido: ${formatDateAR(todayISO)}`,
        pageW - 14,
        23,
        { align: 'right' }
      );

      // Section 1: Cierre Mensual
      let y = 36;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(24, 24, 27);
      pdf.text(`1. CIERRE ${monthlyReport.mesLabelUpper} (SOLO VEHÍCULOS + CONTADO)`, 14, y);
      y += 4;

      const boxW = (pageW - 34) / 3;
      const boxes = [
        {
          label: 'COBRADO EN CUOTAS',
          val: formatARS(monthlyReport.totalCobradoCuotas),
          sub: `Recup: ${formatARS(monthlyReport.cobradoRecuperacionMes)} | Gan: ${formatARS(monthlyReport.cobradoGananciaMes)}`,
          bg: [248, 250, 252] as const,
          txt: [24, 24, 27] as const,
        },
        {
          label: 'GANANCIA TOTAL DEL MES',
          val: formatARS(monthlyReport.gananciaTotalMes),
          sub: `Cuotas + Contado (${formatARS(monthlyReport.gananciaContadoMes)})`,
          bg: [236, 253, 245] as const,
          txt: [5, 150, 105] as const,
        },
        {
          label: 'CAPITAL SIN EFECTIVO',
          val: formatARS(metrics.capitalTotalSinEfectivo),
          sub: `Stock ${formatARS(metrics.stockFisicoPropio)} + Calle ${formatARS(metrics.totalEnLaCalle)}`,
          bg: [255, 251, 235] as const,
          txt: [217, 119, 6] as const,
        },
      ];

      boxes.forEach((b, idx) => {
        const bx = 14 + idx * (boxW + 3);
        pdf.setFillColor(b.bg[0], b.bg[1], b.bg[2]);
        pdf.setDrawColor(228, 228, 231);
        pdf.roundedRect(bx, y, boxW, 20, 2, 2, 'FD');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.6);
        pdf.setTextColor(113, 113, 122);
        pdf.text(b.label, bx + 3.5, y + 5.2);
        pdf.setFontSize(10.5);
        pdf.setTextColor(b.txt[0], b.txt[1], b.txt[2]);
        pdf.text(b.val, bx + 3.5, y + 12.2);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6);
        pdf.setTextColor(113, 113, 122);
        pdf.text(b.sub.slice(0, 38), bx + 3.5, y + 17.2);
      });

      y += 27;

      // Section 2: Detalle por Cliente
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(24, 24, 27);
      pdf.text('2. DETALLE DE CUOTAS Y GANANCIA POR CLIENTE', 14, y);
      y += 4;

      const drawTableHeader = (startY: number) => {
        pdf.setFillColor(24, 24, 27);
        pdf.rect(14, startY, pageW - 28, 7.5, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.2);
        pdf.text('CLIENTE', 17, startY + 5);
        pdf.text('UNIDAD', 76, startY + 5);
        pdf.text('PROG. MES', 136, startY + 5, { align: 'right' });
        pdf.text('COBRADO', 164, startY + 5, { align: 'right' });
        pdf.text('GANANCIA MES', pageW - 17, startY + 5, { align: 'right' });
        return startY + 7.5;
      };

      y = drawTableHeader(y);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.8);

      if (monthlyReport.gananciaPorCliente.length === 0) {
        pdf.setTextColor(113, 113, 122);
        pdf.text('No se registran movimientos de cuotas en este mes.', 17, y + 6);
        y += 10;
      } else {
        monthlyReport.gananciaPorCliente.forEach((c, idx) => {
          if (y > pageH - 52) {
            pdf.addPage();
            y = drawTableHeader(16);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(7.8);
          }
          if (idx % 2 === 1) {
            pdf.setFillColor(248, 250, 252);
            pdf.rect(14, y, pageW - 28, 6.5, 'F');
          }
          pdf.setTextColor(24, 24, 27);
          const nameTxt = `${c.clienteNombre}${c.esConsignacion ? ' (Consig.)' : ''}`;
          pdf.text(nameTxt.slice(0, 29), 17, y + 4.5);
          pdf.setTextColor(82, 82, 91);
          pdf.text(c.vehiculoNombre.slice(0, 23), 76, y + 4.5);
          pdf.setTextColor(24, 24, 27);
          pdf.text(formatARS(c.programadoMes), 136, y + 4.5, { align: 'right' });
          pdf.text(formatARS(c.cobradoTotalMes), 164, y + 4.5, { align: 'right' });
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(5, 150, 105);
          pdf.text(formatARS(c.gananciaPrevistaMes), pageW - 17, y + 4.5, {
            align: 'right',
          });
          pdf.setFont('helvetica', 'normal');
          y += 6.5;
        });
      }

      if (y > pageH - 64) {
        pdf.addPage();
        y = 18;
      } else {
        y += 8;
      }

      // Section 3: Balance de Vehículos Financiados (Activos)
      const bAct = metrics.balanceFinanciadosActivos;
      pdf.setFillColor(244, 244, 245);
      pdf.setDrawColor(212, 212, 216);
      pdf.roundedRect(14, y, pageW - 28, 42, 2, 2, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(24, 24, 27);
      pdf.text(`3. BALANCE DE VEHÍCULOS FINANCIADOS ACTIVOS (${bAct.cantidad})`, 18, y + 7);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.3);
      const leftLines = [
        `1. Costo total de los vehículos: ${formatARS(bAct.costoTotalVehiculos)}`,
        `2. Dinero ya ingresado: ${formatARS(bAct.dineroYaIngresado)}`,
        `3. Dinero pendiente de cobro: ${formatARS(bAct.dineroPendienteCobro)}`,
        `4. Total de venta proyectado: ${formatARS(bAct.totalVentaProyectado)}`,
        `5. Ganancia total proyectada: ${formatARS(bAct.gananciaTotalProyectada)}`,
      ];
      leftLines.forEach((line, i) => {
        pdf.text(line, 18, y + 14 + i * 5);
      });

      const rightLines = [
        `Stock físico local (a costo): ${formatARS(metrics.stockFisicoPropio)}`,
        `Financiaciones pendientes: ${formatARS(metrics.totalEnLaCalle)}`,
        `TOTAL SIN EFECTIVO: ${formatARS(metrics.capitalTotalSinEfectivo)}`,
        `Préstamos pendientes (aparte): ${formatARS(metrics.prestamos.pendienteCobroActivo)}`,
      ];
      rightLines.forEach((line, i) => {
        pdf.setFont('helvetica', i === 2 ? 'bold' : 'normal');
        pdf.text(line, pageW - 18, y + 14 + i * 5.6, { align: 'right' });
      });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(161, 161, 170);
      pdf.text(
        'LAYUS MOTORS OK • Termas de Río Hondo, Santiago del Estero • Reporte financiero interno',
        pageW / 2,
        pageH - 10,
        { align: 'center' }
      );

      pdf.save(`Reporte-LayusMotors-${reportMonth}.pdf`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Precalcular filas y totales de la tabla "Desglose de Saldos por Cliente Activo" (solo vehículos)
  const activeTableRows = metrics.clientesConSaldo.map(({ op, summary }) => {
    const isAtrasado = summary.grupoEstado === 'atrasado';
    const cuotasEsteMes = op.cuotas.filter((c) =>
      c.fechaVencimiento.startsWith(currentMonthKey)
    );
    const cuotaMesBruta = cuotasEsteMes.reduce((acc, c) => acc + c.monto, 0);
    const cuotaMesPropia = cuotasEsteMes.reduce((acc, c) => {
      const b = summary.desglosePorCuota[c.numero];
      return acc + (summary.esConsignacion ? b?.montoGanancia || 0 : c.monto);
    }, 0);
    const cuotaMesPendientePropia = cuotasEsteMes
      .filter((c) => c.estado === 'pendiente')
      .reduce((acc, c) => {
        const b = summary.desglosePorCuota[c.numero];
        return acc + (summary.esConsignacion ? b?.montoGanancia || 0 : c.monto);
      }, 0);
    const cuotaMesPagadaPropia = cuotaMesPropia - cuotaMesPendientePropia;

    const vencidasMesesAnteriores = summary.cuotasVencidas
      .filter((c) => c.fechaVencimiento.slice(0, 7) < currentMonthKey)
      .reduce((acc, c) => {
        const b = summary.desglosePorCuota[c.numero];
        return acc + (summary.esConsignacion ? b?.montoGanancia || 0 : c.monto);
      }, 0);

    const todasPagadas =
      cuotasEsteMes.length > 0 &&
      cuotasEsteMes.every((c) => c.estado !== 'pendiente');
    const algunasPagadas =
      cuotasEsteMes.length > 0 &&
      !todasPagadas &&
      cuotasEsteMes.some((c) => c.estado !== 'pendiente');

    return {
      op,
      summary,
      isAtrasado,
      cuotasEsteMesCount: cuotasEsteMes.length,
      cuotaMesBruta,
      cuotaMesPropia,
      cuotaMesPendientePropia,
      cuotaMesPagadaPropia,
      vencidasMesesAnteriores,
      todasPagadas,
      algunasPagadas,
    };
  });

  const tablaSumCuotaMesPropia = activeTableRows.reduce(
    (acc, r) => acc + r.cuotaMesPropia,
    0
  );
  const tablaSumCuotaMesPendiente = activeTableRows.reduce(
    (acc, r) => acc + r.cuotaMesPendientePropia,
    0
  );
  const tablaSumCuotaMesPagada = activeTableRows.reduce(
    (acc, r) => acc + r.cuotaMesPagadaPropia,
    0
  );
  const tablaSumCobradoTotal = activeTableRows.reduce(
    (acc, r) =>
      acc +
      (r.summary.esConsignacion
        ? r.summary.gananciaRealCobrada
        : r.summary.totalIngresadoReal),
    0
  );
  const tablaSumGananciaCobrada = activeTableRows.reduce(
    (acc, r) => acc + r.summary.gananciaRealCobrada,
    0
  );
  const tablaSumSaldoPendientePropio = activeTableRows.reduce(
    (acc, r) => acc + r.summary.saldoPendientePropio,
    0
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Tablero Financiero
          </h1>
          <p className="text-sm text-zinc-500">
            Resumen reconciliado sin cruces • Período actual:{' '}
            <span className="text-zinc-900 font-semibold">
              {metrics.mesActualLabel}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigateTab('prestamos')}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-semibold text-indigo-700 transition-colors cursor-pointer"
          >
            Préstamos ({metrics.prestamos.cantidadActivos})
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

      {/* BLOQUE 1: PATRIMONIO ACTIVO — STOCK FÍSICO + EN LA CALLE = TOTAL SIN EFECTIVO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Stock Físico en el Local (a Costo) */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-600">
              Capital Físico Local (Stock)
            </span>
            <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center">
              <Store className="w-4 h-4 text-zinc-800" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold tracking-tight text-zinc-900">
              {formatARS(metrics.stockFisicoPropio)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Invertido en <strong>{metrics.stockFisicoUnidadesTotal}</strong>{' '}
              {metrics.stockFisicoUnidadesTotal === 1
                ? 'unidad propia'
                : 'unidades propias'}{' '}
              en el local (a costo, sin ganancia ni consignaciones)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowStockAudit(true)}
            className="mt-4 w-full py-1.5 px-2.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-[11px] font-semibold text-zinc-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-zinc-700" />
            Ver listado del stock físico ({metrics.stockFisicoUnidadesTotal} u.)
          </button>
        </div>

        {/* Financiado en la Calle por Cobrar (Solo Vehículos) */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Financiado en la Calle por Cobrar
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold tracking-tight text-amber-600">
              {formatARS(metrics.totalEnLaCalle)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Pendiente en{' '}
              <strong>{metrics.balanceFinanciadosActivos.cantidad}</strong>{' '}
              {metrics.balanceFinanciadosActivos.cantidad === 1
                ? 'vehículo financiado activo'
                : 'vehículos financiados activos'}{' '}
              (excluye préstamos)
            </p>
            {metrics.consignacionARendirCalle > 0 && (
              <p className="text-[11px] text-purple-700 font-medium mt-1">
                Excluye {formatARS(metrics.consignacionARendirCalle)} a rendir a dueños (consig.)
              </p>
            )}
          </div>
          <div className="mt-4 pt-2.5 border-t border-zinc-100 flex items-center justify-between text-[11px]">
            <span className="text-zinc-500">Ganancia pendiente en la calle:</span>
            <span className="font-bold text-emerald-600">
              {formatARS(metrics.gananciaSobreCalle)}
            </span>
          </div>
        </div>

        {/* Capital Total Sin Efectivo (Tabla exacta de Marcos) */}
        <div className="bg-[#0A0A0B] text-white border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between shadow-md">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Capital Total (Sin Efectivo)
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#DC2626]/20 border border-[#DC2626]/40 flex items-center justify-center">
              <Layers className="w-4 h-4 text-[#EF4444]" />
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-zinc-300">
              <span>Stock físico (a costo):</span>
              <span className="font-semibold text-white">
                {formatARS(metrics.stockFisicoPropio)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-300">
              <span>Financiaciones pendientes:</span>
              <span className="font-semibold text-amber-400">
                {formatARS(metrics.totalEnLaCalle)}
              </span>
            </div>
            <div className="pt-2 mt-2 border-t border-zinc-800 flex items-center justify-between">
              <span className="font-bold text-zinc-200 uppercase text-[11px]">
                TOTAL SIN EFECTIVO
              </span>
              <span className="text-2xl font-extrabold text-white">
                {formatARS(metrics.capitalTotalSinEfectivo)}
              </span>
            </div>
          </div>
          {metrics.prestamos.pendienteCobroActivo > 0 && (
            <div className="mt-3 pt-2 border-t border-zinc-800 flex items-center justify-between text-[11px] text-indigo-300">
              <span>Préstamos pendientes (aparte):</span>
              <span className="font-bold">
                +{formatARS(metrics.prestamos.pendienteCobroActivo)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* BLOQUE 2: CIERRE MENSUAL (Formato exacto de Marcos) + CONTROL PROGRAMADO VS PENDIENTE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cierre del Mes */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Banknote className="w-4 h-4 text-emerald-600" />
                LAYUSMOTORSOK — CIERRE {monthlyReport.mesLabelUpper}
              </h2>
              <p className="text-xs text-zinc-500">
                Caja real de cuotas cobradas + ventas de contado del mes seleccionado
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-900"
              />
              <button
                type="button"
                onClick={() => copyText('cierre', cierreMensualText)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
              >
                {copiedKey === 'cierre' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-zinc-100">
              <span className="text-zinc-600 font-medium">
                Total cobrado en cuotas ({monthlyReport.mesLabelUpper}):
              </span>
              <span className="text-base font-extrabold text-zinc-900">
                {formatARS(monthlyReport.totalCobradoCuotas)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
              <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-blue-900 block">
                    🔵 Recuperación de capital en cuotas
                  </span>
                  <span className="text-[10px] text-blue-700/80">
                    Reposición de costo propio
                  </span>
                </div>
                <span className="text-base font-extrabold text-blue-800">
                  {formatARS(monthlyReport.cobradoRecuperacionMes)}
                </span>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-900 block">
                    🟢 Ganancia cobrada en cuotas
                  </span>
                  <span className="text-[10px] text-emerald-700/80">
                    Propia + ganancia consignaciones
                  </span>
                </div>
                <span className="text-base font-extrabold text-emerald-700">
                  {formatARS(monthlyReport.cobradoGananciaMes)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-zinc-100">
              <span className="text-zinc-600 font-medium">
                Ganancia por ventas de contado ({monthlyReport.cantidadVentasContadoMes}{' '}
                {monthlyReport.cantidadVentasContadoMes === 1
                  ? 'venta'
                  : 'ventas'}
                ):
              </span>
              <span className="text-sm font-extrabold text-zinc-900">
                {formatARS(monthlyReport.gananciaContadoMes)}
              </span>
            </div>

            <div className="rounded-xl bg-emerald-600 text-white p-4 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100 block">
                  Ganancia Total de {monthlyReport.mesLabelUpper}
                </span>
                <span className="text-[11px] text-emerald-100/90">
                  Ganancia en cuotas ({formatARS(monthlyReport.cobradoGananciaMes)}) + Contado ({formatARS(monthlyReport.gananciaContadoMes)})
                </span>
              </div>
              <span className="text-2xl font-extrabold">
                {formatARS(monthlyReport.gananciaTotalMes)}
              </span>
            </div>

            {reportMonth === currentMonthKey &&
              metrics.gananciaEntregaInicialMes > 0 && (
                <p className="text-[11px] text-zinc-500 pt-1">
                  Nota informativa: además ingresaron{' '}
                  <strong>{formatARS(metrics.gananciaEntregaInicialMes)}</strong>{' '}
                  de excedente en entregas iniciales por ventas financiadas del mes.
                </p>
              )}
          </div>
        </div>

        {/* Control de Cuotas Programadas vs Pendientes del Mes */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900">
                Cuotas de {monthlyReport.mesLabelUpper}
              </h2>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                {porcentajeAvanceMes}% cubierto
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-600">Total programado del mes:</span>
                <span className="font-bold text-zinc-900">
                  {formatARS(monthlyReport.totalProgramadoCuotas)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-600">Cubierto de este mes:</span>
                <span className="font-bold text-emerald-700">
                  {formatARS(reportCubiertoDelMes)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-600">Pendiente de este mes:</span>
                <span className="font-bold text-amber-600">
                  {formatARS(monthlyReport.totalPendienteCuotas)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 text-[11px] text-zinc-500">
                <span>Previsto Recup. / Ganancia:</span>
                <span>
                  {formatARS(monthlyReport.recuperacionPrevistaMes)} /{' '}
                  <strong className="text-emerald-700">
                    {formatARS(monthlyReport.gananciaPrevistaMes)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${porcentajeAvanceMes}%` }}
              />
            </div>

            {monthlyReport.cobradoOtrosMesesEnMes > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                <strong>+{formatARS(monthlyReport.cobradoOtrosMesesEnMes)}</strong>{' '}
                cobrados en {monthlyReport.mesLabelUpper} corresponden a cuotas de otros meses (adelantos o fechas históricas).
              </div>
            )}

            {(monthlyReport.consignacionARendirProyectado > 0 ||
              monthlyReport.consignacionARendirCobrado > 0) && (
              <div className="rounded-xl bg-purple-50 border border-purple-200 px-3 py-2 text-[11px] text-purple-900 flex items-start gap-2">
                <Handshake className="w-3.5 h-3.5 text-purple-700 shrink-0 mt-0.5" />
                <div>
                  <strong>Consignaciones (aparte):</strong> a rendir a dueños{' '}
                  {formatARS(monthlyReport.consignacionARendirProyectado)} (cobrado:{' '}
                  {formatARS(monthlyReport.consignacionARendirCobrado)}). Tu ganancia ya está sumada arriba.
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowMonthDetail(reportMonth)}
            className="w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            Auditar qué cuotas suman en {monthlyReport.mesLabelUpper}
          </button>
        </div>
      </div>

      {/* BLOQUE 3: BALANCE DE VEHÍCULOS FINANCIADOS (5 puntos exactos) + PRÉSTAMOS APARTE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Balance de Vehículos Financiados */}
        <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#DC2626]" />
                BALANCE DE VEHÍCULOS FINANCIADOS — {formatDateAR(todayISO)}
              </h2>
              <p className="text-xs text-zinc-500">
                Solo vehículos financiados (excluye stock físico, ventas de contado y préstamos)
              </p>
            </div>
            <div className="inline-flex items-center bg-zinc-100 border border-zinc-200 p-1 rounded-xl self-start">
              <button
                type="button"
                onClick={() => setBalanceScope('activos')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  balanceScope === 'activos'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Activos ({metrics.balanceFinanciadosActivos.cantidad})
              </button>
              <button
                type="button"
                onClick={() => setBalanceScope('historico')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  balanceScope === 'historico'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Histórico ({metrics.balanceFinanciadosHistorico.cantidad})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3">
              <span className="text-[10px] font-semibold uppercase text-zinc-500 block">
                1. Costo Total
              </span>
              <span className="text-sm sm:text-base font-extrabold text-zinc-900 mt-1 block">
                {formatARS(activeBalance.costoTotalVehiculos)}
              </span>
            </div>
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3">
              <span className="text-[10px] font-semibold uppercase text-blue-700 block">
                2. Ya Ingresado
              </span>
              <span className="text-sm sm:text-base font-extrabold text-blue-800 mt-1 block">
                {formatARS(activeBalance.dineroYaIngresado)}
              </span>
            </div>
            <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3">
              <span className="text-[10px] font-semibold uppercase text-amber-700 block">
                3. Pendiente
              </span>
              <span className="text-sm sm:text-base font-extrabold text-amber-700 mt-1 block">
                {formatARS(activeBalance.dineroPendienteCobro)}
              </span>
            </div>
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3">
              <span className="text-[10px] font-semibold uppercase text-zinc-500 block">
                4. Venta Proy.
              </span>
              <span className="text-sm sm:text-base font-extrabold text-zinc-900 mt-1 block">
                {formatARS(activeBalance.totalVentaProyectado)}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <span className="text-[10px] font-semibold uppercase text-emerald-800 block">
                5. Ganancia Proy.
              </span>
              <span className="text-sm sm:text-base font-extrabold text-emerald-700 mt-1 block">
                {formatARS(activeBalance.gananciaTotalProyectada)}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 text-xs text-zinc-700 leading-relaxed">
            Invertí <strong>{formatARS(activeBalance.costoTotalVehiculos)}</strong> en
            vehículos financiados. Ya ingresaron{' '}
            <strong className="text-blue-700">
              {formatARS(activeBalance.dineroYaIngresado)}
            </strong>{' '}
            y todavía tengo{' '}
            <strong className="text-amber-700">
              {formatARS(activeBalance.dineroPendienteCobro)}
            </strong>{' '}
            pendientes de cobro. Si se cobra todo lo pendiente, el total de ingresos
            será de <strong>{formatARS(activeBalance.totalVentaProyectado)}</strong> y
            la diferencia sobre el costo será una ganancia proyectada de{' '}
            <strong className="text-emerald-700">
              {formatARS(activeBalance.gananciaTotalProyectada)}
            </strong>
            .
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBalanceAudit(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-semibold text-zinc-800 cursor-pointer transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#DC2626]" />
              Ver detalle vehículo por vehículo ({activeBalance.cantidad})
            </button>
            <button
              type="button"
              onClick={() => copyText('balance', balanceFinanciadosText)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {copiedKey === 'balance' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ¡Balance Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar Balance
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sección Independiente: PRÉSTAMOS */}
        <div className="lg:col-span-4 bg-white border border-indigo-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
                  <HandCoins className="w-4 h-4 text-indigo-600" />
                  Préstamos (Aparte)
                </h2>
                <p className="text-[11px] text-zinc-500">
                  No se mezcla con vehículos ni stock
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('prestamos')}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Gestionar →
              </button>
            </div>

            {metrics.prestamos.cantidadTotal === 0 ? (
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-4 text-center space-y-2">
                <p className="text-xs font-medium text-indigo-950">
                  Aún no hay préstamos en esta sección
                </p>
                <p className="text-[11px] text-indigo-800/80">
                  Si tenés un préstamo cargado en Clientes (como Rolli), podés moverlo en 1 clic desde la pestaña Préstamos.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('prestamos')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Ir a Préstamos
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between py-1 border-b border-zinc-100">
                    <span className="text-zinc-500">Capital prestado activo:</span>
                    <span className="font-bold text-zinc-900">
                      {formatARS(metrics.prestamos.capitalPrestadoActivo)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-zinc-100">
                    <span className="text-zinc-500">Ya cobrado:</span>
                    <span className="font-bold text-blue-700">
                      {formatARS(metrics.prestamos.totalIngresadoActivo)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-zinc-100">
                    <span className="text-zinc-500">Pendiente por cobrar:</span>
                    <span className="font-bold text-amber-600">
                      {formatARS(metrics.prestamos.pendienteCobroActivo)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-zinc-500">Interés / Ganancia proy.:</span>
                    <span className="font-bold text-emerald-600">
                      {formatARS(metrics.prestamos.interesProyectadoActivo)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-zinc-100">
                  {metrics.prestamos.activos.slice(0, 3).map(({ op, summary }) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => onSelectOperation(op.id)}
                      className="w-full text-left rounded-xl bg-indigo-50/50 hover:bg-indigo-50 border border-indigo-100 px-3 py-2 flex items-center justify-between text-xs cursor-pointer transition-colors"
                    >
                      <div>
                        <span className="font-bold text-zinc-900 block">
                          {op.clienteNombre}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {summary.cuotasAbonadas}/{summary.cuotasTotales} cuotas
                        </span>
                      </div>
                      <span className="font-bold text-indigo-700">
                        {formatARS(summary.saldoPendiente)}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
            <span>Cobrado préstamos este mes:</span>
            <span className="font-bold text-indigo-700">
              {formatARS(metrics.prestamos.cobradoMesActual)}
            </span>
          </div>
        </div>
      </div>

      {/* Reporte Mensual Estilo LayusMotorsOK (PDF / Copiar / WhatsApp) */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#DC2626]" />
              Reporte Mensual de Ingresos y Ganancias — {monthlyReport.mesLabelUpper}
            </h2>
            <p className="text-xs text-zinc-500">
              Resumen reconciliado por cliente listo para descargar en PDF brandeado o enviar por WhatsApp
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
              onClick={() => copyText('report', whatsappReportText)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedKey === 'report' ? (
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

        <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-800 bg-zinc-50 border border-zinc-200 rounded-xl p-4 max-h-72 overflow-y-auto leading-relaxed">
          {whatsappReportText}
        </pre>
      </div>

      {/* Bottom Section: Alertas Rápidas + Desglose por Cliente Activo */}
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
            <span className="text-[11px] text-zinc-500">
              Próx. 7 días y vencidas
            </span>
          </div>

          {metrics.alertasVencidas.length === 0 &&
          metrics.alertasProximas.length === 0 ? (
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
            <div className="space-y-3 overflow-y-auto max-h-[420px] pr-1">
              {metrics.alertasVencidas.map(
                ({ op, cuota, diasAtraso, esConsignacion, esPrestamo }) => {
                  const msg = `Hola ${op.clienteNombre}, te escribimos de *Layus Motors* (Termas de Río Hondo). Te recordamos que tu Cuota ${cuota.numero}/${op.cuotas.length} por ${op.vehiculoNombre} de ${formatARS(cuota.monto)} venció el ${formatDateAR(cuota.fechaVencimiento)} (${diasAtraso} días de atraso). ¡Quedamos a disposición!`;
                  return (
                    <div
                      key={`${op.id}-${cuota.numero}`}
                      className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1 mb-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              VENCIDA • {diasAtraso}d atraso
                            </span>
                            {esPrestamo && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-100 text-indigo-800">
                                Préstamo
                              </span>
                            )}
                            {esConsignacion && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-purple-100 text-purple-800">
                                Consig.
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-zinc-900">
                            {op.clienteNombre}
                          </p>
                          <p className="text-xs text-zinc-600">
                            {op.vehiculoNombre} • Cuota {cuota.numero}/
                            {op.cuotas.length}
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
                }
              )}

              {metrics.alertasProximas.map(
                ({ op, cuota, diasRestantes, esConsignacion, esPrestamo }) => {
                  const msg = `Hola ${op.clienteNombre}, te saludamos de *Layus Motors*. Te recordamos que el ${formatDateAR(cuota.fechaVencimiento)} vence tu Cuota ${cuota.numero}/${op.cuotas.length} por ${op.vehiculoNombre} (${formatARS(cuota.monto)}). ¡Muchas gracias!`;
                  return (
                    <div
                      key={`${op.id}-${cuota.numero}`}
                      className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1 mb-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              {diasRestantes === 0
                                ? 'VENCE HOY'
                                : `VENCE EN ${diasRestantes} DÍAS`}
                            </span>
                            {esPrestamo && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-100 text-indigo-800">
                                Préstamo
                              </span>
                            )}
                            {esConsignacion && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-purple-100 text-purple-800">
                                Consig.
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-zinc-900">
                            {op.clienteNombre}
                          </p>
                          <p className="text-xs text-zinc-600">
                            {op.vehiculoNombre} • Cuota {cuota.numero}/
                            {op.cuotas.length}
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
                }
              )}
            </div>
          )}
        </div>

        {/* Desglose por Cliente Activo (Solo Vehículos) */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#DC2626]" />
              <h2 className="text-sm font-semibold text-zinc-900">
                Desglose de Vehículos Financiados Activos ({activeTableRows.length})
              </h2>
            </div>
            <button
              onClick={() => onNavigateTab('clientes')}
              className="text-xs text-[#DC2626] font-medium hover:underline cursor-pointer"
            >
              Ver todos →
            </button>
          </div>

          {activeTableRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No hay vehículos financiados con saldo pendiente actualmente.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                    <th className="pb-3 pr-3">Cliente / Unidad</th>
                    <th className="pb-3 px-2">Cuotas</th>
                    <th className="pb-3 px-2 text-right">Cuota Mes</th>
                    <th className="pb-3 px-2 text-right">Ingresado / Ganancia</th>
                    <th className="pb-3 px-2">Próx. Vto</th>
                    <th className="pb-3 px-2 text-right">Pendiente</th>
                    <th className="pb-3 pl-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {activeTableRows.map((row) => {
                    const { op, summary } = row;
                    const ingresadoPropio = summary.esConsignacion
                      ? summary.gananciaRealCobrada
                      : summary.totalIngresadoReal;
                    return (
                      <tr
                        key={op.id}
                        className="hover:bg-zinc-50 transition-colors"
                      >
                        <td className="py-3.5 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-zinc-900 text-xs sm:text-sm">
                              {op.clienteNombre}
                            </span>
                            {summary.esConsignacion && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                CONSIG.
                              </span>
                            )}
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
                          {row.cuotasEsteMesCount > 0 ? (
                            <div>
                              <span className="text-xs font-bold text-zinc-900 block">
                                {formatARS(row.cuotaMesPropia)}
                              </span>
                              {summary.esConsignacion &&
                                row.cuotaMesBruta !== row.cuotaMesPropia && (
                                  <span className="text-[9px] text-purple-700 block">
                                    (Cta cliente: {formatARS(row.cuotaMesBruta)})
                                  </span>
                                )}
                              <span
                                className={`text-[10px] font-medium block ${
                                  row.todasPagadas
                                    ? 'text-emerald-600'
                                    : row.algunasPagadas
                                      ? 'text-blue-600'
                                      : 'text-amber-600'
                                }`}
                              >
                                {row.todasPagadas
                                  ? 'Pagada'
                                  : row.algunasPagadas
                                    ? `Parcial (Pend. ${formatARS(row.cuotaMesPendientePropia)})`
                                    : 'Pendiente'}
                                {row.cuotasEsteMesCount > 1
                                  ? ` • ${row.cuotasEsteMesCount} ctas`
                                  : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400">—</span>
                          )}
                          {row.vencidasMesesAnteriores > 0 && (
                            <span className="text-[9px] font-semibold text-rose-600 block mt-0.5">
                              +{formatARS(row.vencidasMesesAnteriores)} venc. ant.
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-2 text-right">
                          <div className="text-xs font-bold text-zinc-900">
                            {formatARS(ingresadoPropio)}
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-600">
                            Ganancia: {formatARS(summary.gananciaRealCobrada)}
                          </div>
                        </td>
                        <td className="py-3.5 px-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                row.isAtrasado ? 'bg-rose-500' : 'bg-emerald-500'
                              }`}
                            />
                            <span className="text-xs text-zinc-800">
                              {formatDateAR(summary.proximoVencimiento)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-2 text-right">
                          <div className="font-bold text-zinc-900 text-xs sm:text-sm">
                            {formatARS(summary.saldoPendientePropio)}
                          </div>
                          {summary.esConsignacion &&
                            summary.saldoPendienteARendir > 0 && (
                              <div className="text-[9px] text-purple-700">
                                Cliente debe: {formatARS(summary.saldoPendiente)}
                              </div>
                            )}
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
                <tfoot className="border-t-2 border-zinc-200 bg-zinc-50/80 text-xs">
                  <tr>
                    <td className="py-3 pr-3 font-bold text-zinc-900" colSpan={2}>
                      Total Activos ({activeTableRows.length})
                    </td>
                    <td className="py-3 px-2 text-right">
                      <div className="font-extrabold text-zinc-900">
                        {formatARS(tablaSumCuotaMesPropia)}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        Pag: {formatARS(tablaSumCuotaMesPagada)} • Pend:{' '}
                        {formatARS(tablaSumCuotaMesPendiente)}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <div className="font-bold text-zinc-900">
                        {formatARS(tablaSumCobradoTotal)}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-600">
                        Gan: {formatARS(tablaSumGananciaCobrada)}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-zinc-400">—</td>
                    <td className="py-3 px-2 text-right font-extrabold text-amber-700">
                      {formatARS(tablaSumSaldoPendientePropio)}
                    </td>
                    <td className="py-3 pl-2" />
                  </tr>
                  {metrics.cuotasFinalizadasMesActual > 0 && (
                    <tr className="border-t border-zinc-200 bg-emerald-50/60">
                      <td
                        className="py-2 pr-3 text-[11px] font-medium text-emerald-900"
                        colSpan={2}
                      >
                        + Cuotas del mes en operaciones ya canceladas (
                        {metrics.cantidadFinalizadasMesActual})
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-emerald-800">
                        +{formatARS(metrics.cuotasFinalizadasMesActual)}
                      </td>
                      <td
                        className="py-2 px-2 text-right text-[11px] font-bold text-zinc-900"
                        colSpan={4}
                      >
                        Total Programado {metrics.mesActualLabel}:{' '}
                        {formatARS(metrics.proyectadoMesActual)}
                      </td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: AUDITORÍA DEL STOCK FÍSICO EN EL LOCAL */}
      {showStockAudit && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  Auditoría de Stock Físico en el Local (a Costo)
                </h3>
                <p className="text-xs text-zinc-500">
                  Unidades propias disponibles o señadas (excluye vendidas y consignaciones)
                </p>
              </div>
              <button
                onClick={() => setShowStockAudit(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[70vh] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500 uppercase text-[10px]">
                    <th className="pb-2">Unidad</th>
                    <th className="pb-2">Estado</th>
                    <th className="pb-2 text-center">Cant.</th>
                    <th className="pb-2 text-right">Costo Unit.</th>
                    <th className="pb-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {metrics.stockFisicoItems.map((v) => {
                    const qty = Math.max(1, v.cantidad || 1);
                    const sub = (v.costo || 0) * qty;
                    return (
                      <tr key={v.id}>
                        <td className="py-2.5 font-semibold text-zinc-900">
                          {v.nombre} {v.anio ? `(${v.anio})` : ''}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              v.estado === 'senado'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {v.estado === 'senado' ? 'Señado' : 'Disponible'}
                          </span>
                        </td>
                        <td className="py-2.5 text-center font-bold text-zinc-800">
                          {qty}
                        </td>
                        <td className="py-2.5 text-right text-zinc-600">
                          {formatARS(v.costo || 0)}
                        </td>
                        <td className="py-2.5 text-right font-bold text-zinc-900">
                          {formatARS(sub)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-2 border-zinc-200 bg-zinc-50">
                  <tr>
                    <td className="py-3 font-bold text-zinc-900" colSpan={2}>
                      TOTAL STOCK FÍSICO PROPIO
                    </td>
                    <td className="py-3 text-center font-extrabold text-zinc-900">
                      {metrics.stockFisicoUnidadesTotal}
                    </td>
                    <td />
                    <td className="py-3 text-right text-sm font-extrabold text-zinc-900">
                      {formatARS(metrics.stockFisicoPropio)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: AUDITORÍA DEL BALANCE DE VEHÍCULOS FINANCIADOS */}
      {showBalanceAudit && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-5xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  Detalle Balance de Vehículos Financiados (
                  {balanceScope === 'activos'
                    ? 'Cartera Activa'
                    : 'Histórico + Canceladas'}
                  )
                </h3>
                <p className="text-xs text-zinc-500">
                  En consignaciones el costo propio es $ 0 y solo suma tu ganancia. Los préstamos están aparte.
                </p>
              </div>
              <button
                onClick={() => setShowBalanceAudit(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[72vh] overflow-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500 uppercase text-[10px]">
                    <th className="pb-2.5 pr-2">Cliente / Vehículo</th>
                    <th className="pb-2.5 px-2 text-right">1. Costo</th>
                    <th className="pb-2.5 px-2 text-right">2. Ingresado</th>
                    <th className="pb-2.5 px-2 text-right">3. Pendiente</th>
                    <th className="pb-2.5 px-2 text-right">4. Venta Proy.</th>
                    <th className="pb-2.5 px-2 text-right">5. Ganancia</th>
                    <th className="pb-2.5 pl-2 text-right">Editar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {activeBalance.rows.map((r) => (
                    <tr key={r.operationId} className="hover:bg-zinc-50">
                      <td className="py-2.5 pr-2">
                        <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                          <span>{r.clienteNombre}</span>
                          {r.esConsignacion && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-bold">
                              CONSIG.
                            </span>
                          )}
                          {!r.activo && (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[9px] font-semibold">
                              Cancelado
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {r.vehiculoNombre}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-zinc-800">
                        {formatARS(r.costoVehiculo)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-blue-700">
                        {formatARS(r.dineroYaIngresado)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-amber-700">
                        {formatARS(r.dineroPendiente)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-zinc-900">
                        {formatARS(r.totalVentaProyectado)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-emerald-700">
                        {formatARS(r.gananciaTotalProyectada)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setShowBalanceAudit(false);
                            onSelectOperation(r.operationId);
                          }}
                          className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-[#DC2626] text-zinc-800 hover:text-white text-[11px] font-medium cursor-pointer"
                        >
                          Abrir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-zinc-300 bg-zinc-50 font-extrabold">
                  <tr>
                    <td className="py-3 pr-2 text-zinc-900">
                      TOTAL ({activeBalance.cantidad} vehículos)
                    </td>
                    <td className="py-3 px-2 text-right text-zinc-900">
                      {formatARS(activeBalance.costoTotalVehiculos)}
                    </td>
                    <td className="py-3 px-2 text-right text-blue-800">
                      {formatARS(activeBalance.dineroYaIngresado)}
                    </td>
                    <td className="py-3 px-2 text-right text-amber-700">
                      {formatARS(activeBalance.dineroPendienteCobro)}
                    </td>
                    <td className="py-3 px-2 text-right text-zinc-900">
                      {formatARS(activeBalance.totalVentaProyectado)}
                    </td>
                    <td className="py-3 px-2 text-right text-emerald-700">
                      {formatARS(activeBalance.gananciaTotalProyectada)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: AUDITORÍA EXACTA DEL MES (4 buckets reconciliados) */}
      {showMonthDetail && (() => {
        const modalReport = computeMonthlyReport(
          operations,
          showMonthDetail,
          vehicles,
          cashSales,
          todayISO
        );

        interface ModalItem {
          op: ClientOperation;
          esConsignacion: boolean;
          cuotaNumero: number;
          totalCuotas: number;
          montoBruto: number;
          montoPropio: number;
          montoRecup: number;
          montoGan: number;
          montoARendir: number;
          moraMonto: number;
          fechaVto: string;
          fechaPago?: string;
        }

        const cobradasDelMes: ModalItem[] = [];
        const cobradasOtrosMeses: ModalItem[] = [];
        const cubiertasOtroMes: ModalItem[] = [];
        const pendientesMes: ModalItem[] = [];

        for (const op of operations.filter((o) => !isLoanOperation(o))) {
          const summary = getOperationSummary(op, todayISO, vehicles);
          const esConsig = summary.esConsignacion;
          for (const c of op.cuotas) {
            const b = summary.desglosePorCuota[c.numero];
            const montoPropio = esConsig ? b?.montoGanancia || 0 : c.monto;
            const montoRecup = b?.montoRecuperacion || 0;
            const montoGan = b?.montoGanancia || 0;
            const montoARendir = esConsig ? b?.montoARendir || 0 : 0;
            const isPaid = c.estado === 'abonada' || c.estado === 'adelantada';
            const pagoDate = isPaid
              ? c.fechaPagoReal || c.fechaVencimiento
              : undefined;
            const mora = isPaid ? Math.max(0, c.moraMonto || 0) : 0;

            const venceEnMes = c.fechaVencimiento.startsWith(showMonthDetail);
            const pagoEnMes = Boolean(
              isPaid && pagoDate?.startsWith(showMonthDetail)
            );

            const item: ModalItem = {
              op,
              esConsignacion: esConsig,
              cuotaNumero: c.numero,
              totalCuotas: op.cuotas.length,
              montoBruto: c.monto,
              montoPropio,
              montoRecup,
              montoGan,
              montoARendir,
              moraMonto: mora,
              fechaVto: c.fechaVencimiento,
              fechaPago: pagoDate,
            };

            if (venceEnMes && !isPaid) {
              pendientesMes.push(item);
            } else if (venceEnMes && pagoEnMes) {
              cobradasDelMes.push(item);
            } else if (venceEnMes && isPaid && !pagoEnMes) {
              cubiertasOtroMes.push(item);
            } else if (!venceEnMes && pagoEnMes) {
              cobradasOtrosMeses.push(item);
            }
          }
        }

        const modalCubiertoDelMes =
          modalReport.cobradoDelMesEnMes + modalReport.cobradoDelMesOtroMes;

        const renderRow = (
          item: ModalItem,
          idx: number,
          actionLabel: string,
          actionColor: string,
          highlightOtroMes = false
        ) => (
          <div
            key={`${item.op.id}-${item.cuotaNumero}-${idx}`}
            className={`p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
              highlightOtroMes
                ? 'bg-amber-50/40 hover:bg-amber-50'
                : 'bg-white hover:bg-zinc-50'
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center gap-1.5 font-bold text-zinc-900">
                <span>
                  {item.op.clienteNombre} — Cuota {item.cuotaNumero}/
                  {item.totalCuotas}
                </span>
                {item.esConsignacion && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-semibold">
                    Consignación
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-500">
                {item.op.vehiculoNombre} • Vto: {formatDateAR(item.fechaVto)}
                {item.fechaPago && (
                  <>
                    {' '}
                    •{' '}
                    <strong
                      className={
                        highlightOtroMes ? 'text-amber-700' : 'text-emerald-700'
                      }
                    >
                      Pagó el: {formatDateAR(item.fechaPago)}
                    </strong>
                  </>
                )}
              </div>
              <div className="text-[10px] text-zinc-600 mt-0.5">
                {item.esConsignacion ? (
                  <>
                    Cta cliente: {formatARS(item.montoBruto)} → A rendir dueño:{' '}
                    <span className="text-purple-700 font-semibold">
                      {formatARS(item.montoARendir)}
                    </span>{' '}
                    •{' '}
                    <strong className="text-emerald-700">
                      Tu ganancia: {formatARS(item.montoGan)}
                    </strong>
                  </>
                ) : (
                  <>
                    Recup.:{' '}
                    <strong className="text-blue-700">
                      {formatARS(item.montoRecup)}
                    </strong>{' '}
                    • Ganancia:{' '}
                    <strong className="text-emerald-700">
                      {formatARS(item.montoGan)}
                    </strong>
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <span className="font-bold text-zinc-900 block">
                  {formatARS(item.montoPropio)}
                </span>
                {item.moraMonto > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-700 block">
                    +{formatARS(item.moraMonto)} mora
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowMonthDetail(null);
                  onSelectOperation(item.op.id);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${actionColor}`}
              >
                {actionLabel}
              </button>
            </div>
          </div>
        );

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-3xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden my-6">
              <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-zinc-900">
                    Auditoría exacta de cuotas ({modalReport.mesLabelUpper})
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Solo vehículos financiados • En consignaciones solo computa tu ganancia
                  </p>
                </div>
                <button
                  onClick={() => setShowMonthDetail(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-6 py-3 bg-zinc-50 border-b border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="rounded-xl bg-white border border-zinc-200 p-2.5">
                  <div className="font-bold text-zinc-900 mb-0.5">
                    Cuotas con vencimiento en {modalReport.mesLabelUpper}
                  </div>
                  <div className="text-zinc-600">
                    Programado:{' '}
                    <strong className="text-zinc-900">
                      {formatARS(modalReport.totalProgramadoCuotas)}
                    </strong>{' '}
                    = Cubierto ({formatARS(modalCubiertoDelMes)}) + Pendiente (
                    {formatARS(modalReport.totalPendienteCuotas)})
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-zinc-200 p-2.5">
                  <div className="font-bold text-emerald-700 mb-0.5">
                    Caja real cobrada en {modalReport.mesLabelUpper}
                  </div>
                  <div className="text-zinc-600">
                    Total:{' '}
                    <strong className="text-emerald-700">
                      {formatARS(modalReport.totalCobradoCuotas)}
                    </strong>{' '}
                    = Recup. ({formatARS(modalReport.cobradoRecuperacionMes)}) + Gan. (
                    {formatARS(modalReport.cobradoGananciaMes)})
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6 max-h-[68vh] overflow-y-auto">
                {cobradasOtrosMeses.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                          ⚠️ Cuotas de OTROS meses cobradas en {showMonthDetail} (
                          {cobradasOtrosMeses.length})
                        </h4>
                        <p className="text-[11px] text-amber-800/80">
                          Si alguna cuota era de un mes anterior, tocá &ldquo;Ir a corregir&rdquo; y usá &ldquo;Usar vto&rdquo;.
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-amber-700 shrink-0">
                        {formatARS(modalReport.cobradoOtrosMesesEnMes)}
                      </span>
                    </div>
                    <div className="divide-y divide-amber-100 border border-amber-300 rounded-xl overflow-hidden">
                      {cobradasOtrosMeses.map((item, idx) =>
                        renderRow(
                          item,
                          idx,
                          'Ir a corregir',
                          'bg-amber-100 hover:bg-[#DC2626] text-amber-900 hover:text-white',
                          true
                        )
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      ✅ Cuotas del mes cobradas en {showMonthDetail} (
                      {cobradasDelMes.length})
                    </h4>
                    <span className="text-sm font-extrabold text-emerald-700">
                      {formatARS(modalReport.cobradoDelMesEnMes)}
                    </span>
                  </div>
                  {cobradasDelMes.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-2">
                      No hay cuotas con vencimiento y pago en este mes.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {cobradasDelMes.map((item, idx) =>
                        renderRow(
                          item,
                          idx,
                          'Ver / editar',
                          'bg-zinc-100 hover:bg-[#DC2626] text-zinc-800 hover:text-white'
                        )
                      )}
                    </div>
                  )}
                </div>

                {cubiertasOtroMes.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        ✨ Cuotas de {showMonthDetail} abonadas en otro mes (
                        {cubiertasOtroMes.length})
                      </h4>
                      <span className="text-sm font-extrabold text-blue-700">
                        {formatARS(modalReport.cobradoDelMesOtroMes)}
                      </span>
                    </div>
                    <div className="divide-y divide-zinc-100 border border-blue-200 rounded-xl overflow-hidden">
                      {cubiertasOtroMes.map((item, idx) =>
                        renderRow(
                          item,
                          idx,
                          'Ver ficha',
                          'bg-blue-50 hover:bg-blue-600 text-blue-800 hover:text-white'
                        )
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                      ⏳ Cuotas PENDIENTES que vencen en {showMonthDetail} (
                      {pendientesMes.length})
                    </h4>
                    <span className="text-sm font-extrabold text-amber-600">
                      {formatARS(modalReport.totalPendienteCuotas)}
                    </span>
                  </div>
                  {pendientesMes.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-2">
                      No hay cuotas pendientes que venzan en este mes.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {pendientesMes.map((item, idx) =>
                        renderRow(
                          item,
                          idx,
                          'Ir a cobrar',
                          'bg-emerald-600 hover:bg-emerald-500 text-white'
                        )
                      )}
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
