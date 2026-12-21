import {
  CashSale,
  ClientAccountGroup,
  ClientOperation,
  Installment,
  InstallmentBreakdown,
  Vehicle,
} from '../types';
import { diffDaysISO, getTodayISO } from './formatters';

export interface OperationSummary {
  cuotasTotales: number;
  cuotasAbonadas: number;
  montoAbonadoCuotas: number;
  saldoPendiente: number;
  proximoVencimiento: string | null;
  proximaCuota: Installment | null;
  cuotasVencidas: Installment[];
  cuotasProximas7Dias: Installment[];
  grupoEstado: ClientAccountGroup;
  gananciaContadoEstimada: number;
  gananciaFinanciadaTotal: number;
  // Recuperación de capital & punto de equilibrio
  costoTotal: number;
  totalIngresadoReal: number;
  totalMoraCobrada: number;
  capitalRecuperadoReal: number;
  capitalFaltanteReal: number;
  porcentajeRecuperado: number;
  capital100Recuperado: boolean;
  gananciaRealCobrada: number;
  roiPorcentaje: number;
  desglosePorCuota: Record<number, InstallmentBreakdown>;
}

/**
 * Calcula el desglose cronológico de cada cuota entre Recuperación de Capital,
 * Cuota Mixta (Punto de Equilibrio) y Ganancia Neta.
 */
export function computeInstallmentBreakdowns(
  costoTotal: number,
  entregaInicial: number,
  cuotas: Installment[]
): Record<number, InstallmentBreakdown> {
  const safeCost = Math.max(0, costoTotal || 0);
  const safeEntrega = Math.max(0, entregaInicial || 0);
  let capitalFaltante = Math.max(0, safeCost - safeEntrega);

  const sorted = [...cuotas].sort((a, b) => a.numero - b.numero);
  const result: Record<number, InstallmentBreakdown> = {};

  for (const cuota of sorted) {
    const monto = Math.max(0, cuota.monto || 0);
    if (capitalFaltante <= 0) {
      result[cuota.numero] = {
        tipo: 'ganancia',
        montoRecuperacion: 0,
        montoGanancia: monto,
        capitalRestanteDespues: 0,
      };
    } else if (monto <= capitalFaltante) {
      capitalFaltante -= monto;
      result[cuota.numero] = {
        tipo: 'recuperacion',
        montoRecuperacion: monto,
        montoGanancia: 0,
        capitalRestanteDespues: capitalFaltante,
      };
    } else {
      const recup = capitalFaltante;
      const ganancia = monto - recup;
      capitalFaltante = 0;
      result[cuota.numero] = {
        tipo: 'mixta',
        montoRecuperacion: recup,
        montoGanancia: ganancia,
        capitalRestanteDespues: 0,
      };
    }
  }

  return result;
}

export function getOperationSummary(
  op: ClientOperation,
  today: string = getTodayISO()
): OperationSummary {
  const costoTotal = Math.max(0, op.vehiculoCosto || 0);
  const entregaInicial = Math.max(0, op.entregaInicial || 0);
  const cuotasTotales = op.cuotas.length;

  const pagadas = op.cuotas.filter(
    (c) => c.estado === 'abonada' || c.estado === 'adelantada'
  );
  const pendientes = op.cuotas
    .filter((c) => c.estado === 'pendiente')
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));

  const montoAbonadoCuotas = pagadas.reduce((acc, c) => acc + c.monto, 0);
  const totalMoraCobrada = pagadas.reduce((acc, c) => acc + (c.moraMonto || 0), 0);
  const saldoPendiente = pendientes.reduce((acc, c) => acc + c.monto, 0);

  const proximaCuota = pendientes.length > 0 ? pendientes[0] : null;
  const proximoVencimiento = proximaCuota ? proximaCuota.fechaVencimiento : null;

  const cuotasVencidas = pendientes.filter(
    (c) => diffDaysISO(c.fechaVencimiento, today) < 0
  );
  const cuotasProximas7Dias = pendientes.filter((c) => {
    const diff = diffDaysISO(c.fechaVencimiento, today);
    return diff >= 0 && diff <= 7;
  });

  let grupoEstado: ClientAccountGroup = 'al_dia';
  if (op.estado === 'cancelado' || pendientes.length === 0 || saldoPendiente <= 0) {
    grupoEstado = 'cancelado';
  } else if (cuotasVencidas.length > 0) {
    grupoEstado = 'atrasado';
  }

  const precioContadoBase = op.vehiculoPrecioContado || op.precioTotal || 0;
  const gananciaContadoEstimada = precioContadoBase - costoTotal;
  const totalRealOperacion =
    entregaInicial + op.cuotas.reduce((acc, c) => acc + c.monto + (c.moraMonto || 0), 0);
  const gananciaFinanciadaTotal = totalRealOperacion - costoTotal;

  // Recuperación de capital real (lo que ya entró efectivamente)
  const totalIngresadoReal = entregaInicial + montoAbonadoCuotas + totalMoraCobrada;
  const capitalRecuperadoReal = Math.min(costoTotal, totalIngresadoReal);
  const capitalFaltanteReal = Math.max(0, costoTotal - totalIngresadoReal);
  const porcentajeRecuperado =
    costoTotal > 0
      ? Math.min(100, Math.round((capitalRecuperadoReal / costoTotal) * 100))
      : 100;
  const capital100Recuperado = capitalFaltanteReal <= 0;
  const gananciaRealCobrada = Math.max(0, totalIngresadoReal - costoTotal);
  const roiPorcentaje =
    costoTotal > 0 && Number.isFinite(gananciaFinanciadaTotal / costoTotal)
      ? Math.round((gananciaFinanciadaTotal / costoTotal) * 100)
      : 0;

  const desglosePorCuota = computeInstallmentBreakdowns(
    costoTotal,
    entregaInicial,
    op.cuotas
  );

  return {
    cuotasTotales,
    cuotasAbonadas: pagadas.length,
    montoAbonadoCuotas,
    saldoPendiente,
    proximoVencimiento,
    proximaCuota,
    cuotasVencidas,
    cuotasProximas7Dias,
    grupoEstado,
    gananciaContadoEstimada,
    gananciaFinanciadaTotal,
    costoTotal,
    totalIngresadoReal,
    totalMoraCobrada,
    capitalRecuperadoReal,
    capitalFaltanteReal,
    porcentajeRecuperado,
    capital100Recuperado,
    gananciaRealCobrada,
    roiPorcentaje,
    desglosePorCuota,
  };
}

export interface DashboardMetrics {
  mesActualLabel: string;
  proyectadoMesActual: number;
  cobradoMesActual: number;
  pendienteMesActual: number;
  proyectadoRecuperacionMes: number;
  proyectadoGananciaMes: number;
  cobradoRecuperacionMes: number;
  cobradoGananciaMes: number;
  atrasadoMesesAnteriores: number;
  capitalFinanciadoActivo: number;
  saldoPendienteTotal: number;
  gananciaContadoTotal: number;
  gananciaFinanciadaTotal: number;
  // Ganancia Unificada (Contado + Financiación real cobrada)
  gananciaContadoMes: number;
  gananciaFinanciacionCobradaMes: number;
  gananciaUnificadaMes: number;
  cantidadVentasContadoMes: number;
  gananciaContadoHistorico: number;
  gananciaFinanciacionCobradaHistorico: number;
  gananciaUnificadaHistorico: number;
  cantidadVentasContadoHistorico: number;
  // Resumen de Capital Global
  inversionTotalGlobal: number;
  capitalRecuperadoGlobal: number;
  gananciaProyectadaPendienteGlobal: number;
  // Total Financiado en la Calle (operaciones activas)
  totalEnLaCalle: number;
  gananciaSobreCalle: number;
  cobradoRecuperacionCalle: number;
  inversionTotalACosto: number;
  alertasVencidas: Array<{ op: ClientOperation; cuota: Installment; diasAtraso: number }>;
  alertasProximas: Array<{ op: ClientOperation; cuota: Installment; diasRestantes: number }>;
  clientesConSaldo: Array<{ op: ClientOperation; summary: OperationSummary }>;
}

export interface MonthlyReportData {
  yearMonth: string;
  mesLabelUpper: string;
  totalProgramadoCuotas: number;
  totalCobradoCuotas: number;
  totalPendienteCuotas: number;
  cobradoRecuperacionMes: number;
  cobradoGananciaMes: number;
  recuperacionPrevistaMes: number;
  gananciaPrevistaMes: number;
  gananciaPorCliente: Array<{
    clienteNombre: string;
    vehiculoNombre: string;
    gananciaMes: number;
    cobradoMes: number;
  }>;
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

export function computeDashboardMetrics(
  operations: ClientOperation[],
  vehicles: Vehicle[],
  cashSales: CashSale[] = [],
  today: string = getTodayISO()
): DashboardMetrics {
  const currentYearMonth = today.slice(0, 7); // YYYY-MM
  const [yr, mo] = currentYearMonth.split('-').map(Number);
  const mesActualLabel = `${MESES_ES[mo - 1]} ${yr}`;

  let proyectadoMesActual = 0;
  let cobradoMesActual = 0;
  let pendienteMesActual = 0;
  let proyectadoRecuperacionMes = 0;
  let proyectadoGananciaMes = 0;
  let cobradoRecuperacionMes = 0;
  let cobradoGananciaMes = 0;
  let pendienteRecuperacionMes = 0;
  let pendienteGananciaMes = 0;
  let atrasadoMesesAnteriores = 0;

  let capitalFinanciadoActivo = 0;
  let saldoPendienteTotal = 0;
  let gananciaContadoTotal = 0;
  let gananciaFinanciadaTotal = 0;

  let gananciaFinanciacionCobradaHistorico = 0;
  let inversionTotalGlobal = 0;
  let capitalRecuperadoGlobal = 0;
  let gananciaProyectadaPendienteGlobal = 0;
  let cobradoRecuperacionCalle = 0;

  const alertasVencidas: DashboardMetrics['alertasVencidas'] = [];
  const alertasProximas: DashboardMetrics['alertasProximas'] = [];
  const clientesConSaldo: DashboardMetrics['clientesConSaldo'] = [];

  for (const op of operations) {
    const summary = getOperationSummary(op, today);

    if (summary.saldoPendiente > 0) {
      capitalFinanciadoActivo += op.saldoFinanciado;
      saldoPendienteTotal += summary.saldoPendiente;
      cobradoRecuperacionCalle += summary.capitalRecuperadoReal;
      clientesConSaldo.push({ op, summary });
    }

    gananciaContadoTotal += summary.gananciaContadoEstimada;
    gananciaFinanciadaTotal += summary.gananciaFinanciadaTotal;
    gananciaFinanciacionCobradaHistorico += summary.gananciaRealCobrada;
    inversionTotalGlobal += summary.costoTotal;
    capitalRecuperadoGlobal += summary.capitalRecuperadoReal;

    for (const cuota of op.cuotas) {
      const breakdown = summary.desglosePorCuota[cuota.numero] || {
        tipo: 'ganancia',
        montoRecuperacion: 0,
        montoGanancia: cuota.monto,
        capitalRestanteDespues: 0,
      };
      const mora = Math.max(0, cuota.moraMonto || 0);
      const isPaid = cuota.estado === 'abonada' || cuota.estado === 'adelantada';

      // CRITERIO ÚNICO DE CAJA DEL MES:
      // - COBRADO = cuotas pagadas cuya fecha real de pago cae en este mes (sin importar su vencimiento)
      // - PENDIENTE = cuotas sin pagar que vencen en este mes
      // - TOTAL DEL MES = COBRADO + PENDIENTE (siempre cierra)
      if (isPaid && cuota.fechaPagoReal?.startsWith(currentYearMonth)) {
        cobradoMesActual += cuota.monto + mora;
        cobradoRecuperacionMes += breakdown.montoRecuperacion;
        cobradoGananciaMes += breakdown.montoGanancia + mora;
      }

      if (!isPaid && cuota.fechaVencimiento.startsWith(currentYearMonth)) {
        pendienteMesActual += cuota.monto;
        pendienteRecuperacionMes += breakdown.montoRecuperacion;
        pendienteGananciaMes += breakdown.montoGanancia;
      }

      if (!isPaid && cuota.fechaVencimiento.slice(0, 7) < currentYearMonth) {
        atrasadoMesesAnteriores += cuota.monto;
      }

      if (cuota.estado === 'pendiente') {
        gananciaProyectadaPendienteGlobal += breakdown.montoGanancia;
        const diff = diffDaysISO(cuota.fechaVencimiento, today);
        if (diff < 0) {
          alertasVencidas.push({ op, cuota, diasAtraso: Math.abs(diff) });
        } else if (diff <= 7) {
          alertasProximas.push({ op, cuota, diasRestantes: diff });
        }
      }
    }
  }

  proyectadoMesActual = cobradoMesActual + pendienteMesActual;
  proyectadoRecuperacionMes = cobradoRecuperacionMes + pendienteRecuperacionMes;
  proyectadoGananciaMes = cobradoGananciaMes + pendienteGananciaMes;

  let gananciaContadoMes = 0;
  let cantidadVentasContadoMes = 0;
  let gananciaContadoHistorico = 0;
  const cantidadVentasContadoHistorico = cashSales.length;

  for (const sale of cashSales) {
    const net = sale.gananciaNeta ?? (sale.precioVenta - sale.costoInversion);
    gananciaContadoHistorico += net;
    inversionTotalGlobal += sale.costoInversion || 0;
    capitalRecuperadoGlobal += sale.costoInversion || 0; // Contado recupera 100% del costo en el acto

    if (sale.fechaVenta.startsWith(currentYearMonth)) {
      gananciaContadoMes += net;
      cantidadVentasContadoMes += 1;
    }
  }

  const gananciaFinanciacionCobradaMes = cobradoGananciaMes;
  const gananciaUnificadaMes = gananciaContadoMes + gananciaFinanciacionCobradaMes;
  const gananciaUnificadaHistorico =
    gananciaContadoHistorico + gananciaFinanciacionCobradaHistorico;

  const inversionStockDisponible = vehicles
    .filter(
      (v) =>
        v.estado !== 'vendido' &&
        !v.esConsignacion &&
        v.modalidad !== 'consignacion'
    )
    .reduce((acc, v) => acc + (v.costo || 0), 0);
  const inversionTotalACosto = inversionTotalGlobal + inversionStockDisponible;

  alertasVencidas.sort((a, b) => b.diasAtraso - a.diasAtraso);
  alertasProximas.sort((a, b) => a.diasRestantes - b.diasRestantes);
  clientesConSaldo.sort((a, b) => b.summary.saldoPendiente - a.summary.saldoPendiente);

  return {
    mesActualLabel,
    proyectadoMesActual,
    cobradoMesActual,
    pendienteMesActual,
    proyectadoRecuperacionMes,
    proyectadoGananciaMes,
    cobradoRecuperacionMes,
    cobradoGananciaMes,
    atrasadoMesesAnteriores,
    capitalFinanciadoActivo,
    saldoPendienteTotal,
    gananciaContadoTotal,
    gananciaFinanciadaTotal,
    gananciaContadoMes,
    gananciaFinanciacionCobradaMes,
    gananciaUnificadaMes,
    cantidadVentasContadoMes,
    gananciaContadoHistorico,
    gananciaFinanciacionCobradaHistorico,
    gananciaUnificadaHistorico,
    cantidadVentasContadoHistorico,
    inversionTotalGlobal,
    capitalRecuperadoGlobal,
    gananciaProyectadaPendienteGlobal,
    totalEnLaCalle: saldoPendienteTotal,
    gananciaSobreCalle: gananciaProyectadaPendienteGlobal,
    cobradoRecuperacionCalle,
    inversionTotalACosto,
    alertasVencidas,
    alertasProximas,
    clientesConSaldo,
  };
}

export function computeMonthlyReport(
  operations: ClientOperation[],
  yearMonth: string
): MonthlyReportData {
  const [yr, mo] = yearMonth.split('-').map(Number);
  const mesLabelUpper = `${(MESES_ES[(mo || 1) - 1] || '').toUpperCase()} ${yr}`;

  let totalCobradoCuotas = 0;
  let totalPendienteCuotas = 0;
  let cobradoRecuperacionMes = 0;
  let cobradoGananciaMes = 0;
  let pendienteRecuperacionMes = 0;
  let pendienteGananciaMes = 0;

  const gananciaPorCliente: MonthlyReportData['gananciaPorCliente'] = [];

  for (const op of operations) {
    const summary = getOperationSummary(op);
    let clientGananciaMes = 0;
    let clientCobradoMes = 0;
    let clientPendienteMes = 0;

    for (const cuota of op.cuotas) {
      const breakdown = summary.desglosePorCuota[cuota.numero] || {
        tipo: 'ganancia',
        montoRecuperacion: 0,
        montoGanancia: cuota.monto,
        capitalRestanteDespues: 0,
      };
      const mora = Math.max(0, cuota.moraMonto || 0);
      const isPaid = cuota.estado === 'abonada' || cuota.estado === 'adelantada';

      // Cobrado = pagado con fecha real de pago dentro del mes (criterio de caja)
      if (isPaid && cuota.fechaPagoReal?.startsWith(yearMonth)) {
        totalCobradoCuotas += cuota.monto + mora;
        cobradoRecuperacionMes += breakdown.montoRecuperacion;
        cobradoGananciaMes += breakdown.montoGanancia + mora;
        clientCobradoMes += cuota.monto + mora;
        clientGananciaMes += breakdown.montoGanancia + mora;
      }

      // Pendiente = sin pagar y vence dentro del mes
      if (!isPaid && cuota.fechaVencimiento.startsWith(yearMonth)) {
        totalPendienteCuotas += cuota.monto;
        pendienteRecuperacionMes += breakdown.montoRecuperacion;
        pendienteGananciaMes += breakdown.montoGanancia;
        clientPendienteMes += cuota.monto;
        clientGananciaMes += breakdown.montoGanancia;
      }
    }

    if (clientGananciaMes > 0 || clientCobradoMes > 0 || clientPendienteMes > 0) {
      gananciaPorCliente.push({
        clienteNombre: op.clienteNombre,
        vehiculoNombre: op.vehiculoNombre,
        gananciaMes: clientGananciaMes,
        cobradoMes: clientCobradoMes,
      });
    }
  }

  // El total programado SIEMPRE es cobrado + pendiente, para que el reporte cierre
  const totalProgramadoCuotas = totalCobradoCuotas + totalPendienteCuotas;
  const recuperacionPrevistaMes = cobradoRecuperacionMes + pendienteRecuperacionMes;
  const gananciaPrevistaMes = cobradoGananciaMes + pendienteGananciaMes;

  gananciaPorCliente.sort((a, b) => b.gananciaMes - a.gananciaMes);

  return {
    yearMonth,
    mesLabelUpper,
    totalProgramadoCuotas,
    totalCobradoCuotas,
    totalPendienteCuotas,
    cobradoRecuperacionMes,
    cobradoGananciaMes,
    recuperacionPrevistaMes,
    gananciaPrevistaMes,
    gananciaPorCliente,
  };
}
