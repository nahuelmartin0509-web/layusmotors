import {
  CashSale,
  ClientAccountGroup,
  ClientOperation,
  ConsignmentProfitMode,
  Installment,
  InstallmentBreakdown,
  Vehicle,
} from '../types';
import { diffDaysISO, getTodayISO } from './formatters';

export function isVehicleConsignacion(vehicle?: Vehicle | null): boolean {
  return Boolean(
    vehicle && (vehicle.esConsignacion || vehicle.modalidad === 'consignacion')
  );
}

export function isOperationConsignacion(
  op: ClientOperation,
  vehicles: Vehicle[] = []
): boolean {
  if (op.esConsignacion !== undefined) {
    return Boolean(op.esConsignacion);
  }
  const linked = vehicles.find((v) => v.id === op.vehiculoId);
  return isVehicleConsignacion(linked);
}

export function isCashSaleConsignacion(
  sale: CashSale,
  vehicles: Vehicle[] = []
): boolean {
  if (sale.esConsignacion !== undefined) {
    return Boolean(sale.esConsignacion);
  }
  const linked = vehicles.find((v) => v.id === sale.vehiculoId);
  return isVehicleConsignacion(linked);
}

export interface OperationSummary {
  esConsignacion: boolean;
  modoConsignacion: ConsignmentProfitMode;
  cuotasTotales: number;
  cuotasAbonadas: number;
  montoAbonadoCuotas: number;
  saldoPendiente: number; // Saldo total que adeuda el comprador
  saldoPendientePropio: number; // Saldo pendiente que corresponde a Layus Motors (en consignación = solo ganancia pendiente)
  saldoPendienteARendir: number; // En consignación: saldo pendiente a rendir al propietario
  proximoVencimiento: string | null;
  proximaCuota: Installment | null;
  cuotasVencidas: Installment[];
  cuotasProximas7Dias: Installment[];
  grupoEstado: ClientAccountGroup;
  gananciaContadoEstimada: number;
  gananciaFinanciadaTotal: number;
  // Recuperación de capital propio vs. rendición de consignación
  costoTotal: number; // Costo propio o monto total a rendir al propietario si es consignación
  inversionPropia: number; // 0 si es consignación; costoTotal si es unidad propia
  totalIngresadoReal: number; // Total dinero entregado por el comprador (incluye mora)
  totalMoraCobrada: number;
  capitalRecuperadoReal: number; // Solo capital propio recuperado (0 si es consignación)
  capitalFaltanteReal: number; // Solo capital propio faltante (0 si es consignación)
  montoRendidoReal: number; // En consignación: parte ya cubierta/rendida al propietario
  montoFaltanteRendir: number; // En consignación: parte faltante para cubrir al propietario
  porcentajeRecuperado: number; // % de costo propio recuperado (o % rendido al dueño en consignación)
  capital100Recuperado: boolean;
  gananciaEntregaInicial: number; // Excedente de entrega inicial por encima del costo/monto a rendir
  gananciaRealCobrada: number; // Ganancia neta efectivamente cobrada por Layus Motors (incluye mora)
  roiPorcentaje: number;
  desglosePorCuota: Record<number, InstallmentBreakdown>;
}

/**
 * Calcula el desglose cronológico de cada cuota entre:
 * - Unidad propia: Recuperación de Capital Propio, Cuota Mixta (Punto de Equilibrio) y Ganancia Neta.
 * - Consignación: Monto a Rendir al Propietario (montoARendir, NO suma a capital propio) y Ganancia Neta de Layus Motors.
 */
export function computeInstallmentBreakdowns(
  costoTotal: number,
  entregaInicial: number,
  cuotas: Installment[],
  options?: {
    esConsignacion?: boolean;
    modoConsignacion?: ConsignmentProfitMode;
  }
): Record<number, InstallmentBreakdown> {
  const safeCost = Math.max(0, costoTotal || 0);
  const safeEntrega = Math.max(0, entregaInicial || 0);
  const esConsignacion = Boolean(options?.esConsignacion);
  const modoConsignacion: ConsignmentProfitMode =
    options?.modoConsignacion || 'proporcional';

  const sorted = [...cuotas].sort((a, b) => a.numero - b.numero);
  const result: Record<number, InstallmentBreakdown> = {};

  if (!esConsignacion) {
    let capitalFaltante = Math.max(0, safeCost - safeEntrega);

    for (const cuota of sorted) {
      const monto = Math.max(0, cuota.monto || 0);
      if (capitalFaltante <= 0) {
        result[cuota.numero] = {
          tipo: 'ganancia',
          montoRecuperacion: 0,
          montoARendir: 0,
          montoGanancia: monto,
          capitalRestanteDespues: 0,
          esConsignacion: false,
        };
      } else if (monto <= capitalFaltante) {
        capitalFaltante -= monto;
        result[cuota.numero] = {
          tipo: 'recuperacion',
          montoRecuperacion: monto,
          montoARendir: 0,
          montoGanancia: 0,
          capitalRestanteDespues: capitalFaltante,
          esConsignacion: false,
        };
      } else {
        const recup = capitalFaltante;
        const ganancia = monto - recup;
        capitalFaltante = 0;
        result[cuota.numero] = {
          tipo: 'mixta',
          montoRecuperacion: recup,
          montoARendir: 0,
          montoGanancia: ganancia,
          capitalRestanteDespues: 0,
          esConsignacion: false,
        };
      }
    }

    return result;
  }

  // Modo Consignación: el capital corresponde al propietario (montoARendir), NO a Layus Motors.
  const ownerRemainingTotal = Math.max(0, safeCost - safeEntrega);

  if (modoConsignacion === 'primero_dueno') {
    let faltanteDueno = ownerRemainingTotal;
    for (const cuota of sorted) {
      const monto = Math.max(0, cuota.monto || 0);
      if (faltanteDueno <= 0) {
        result[cuota.numero] = {
          tipo: 'ganancia',
          montoRecuperacion: 0,
          montoARendir: 0,
          montoGanancia: monto,
          capitalRestanteDespues: 0,
          esConsignacion: true,
        };
      } else if (monto <= faltanteDueno) {
        faltanteDueno -= monto;
        result[cuota.numero] = {
          tipo: 'recuperacion',
          montoRecuperacion: 0,
          montoARendir: monto,
          montoGanancia: 0,
          capitalRestanteDespues: faltanteDueno,
          esConsignacion: true,
        };
      } else {
        const aRendir = faltanteDueno;
        const ganancia = monto - aRendir;
        faltanteDueno = 0;
        result[cuota.numero] = {
          tipo: 'mixta',
          montoRecuperacion: 0,
          montoARendir: aRendir,
          montoGanancia: ganancia,
          capitalRestanteDespues: 0,
          esConsignacion: true,
        };
      }
    }
    return result;
  }

  // Modo Consignación Proporcional (por defecto): reparte la ganancia y el monto a rendir en cada cuota sin error de redondeo
  const totalCuotasMonto = sorted.reduce(
    (acc, c) => acc + Math.max(0, c.monto || 0),
    0
  );

  if (ownerRemainingTotal <= 0 || totalCuotasMonto <= 0) {
    for (const cuota of sorted) {
      const monto = Math.max(0, cuota.monto || 0);
      result[cuota.numero] = {
        tipo: 'ganancia',
        montoRecuperacion: 0,
        montoARendir: 0,
        montoGanancia: monto,
        capitalRestanteDespues: 0,
        esConsignacion: true,
      };
    }
    return result;
  }

  if (ownerRemainingTotal >= totalCuotasMonto) {
    let rem = ownerRemainingTotal;
    for (const cuota of sorted) {
      const monto = Math.max(0, cuota.monto || 0);
      rem = Math.max(0, rem - monto);
      result[cuota.numero] = {
        tipo: 'recuperacion',
        montoRecuperacion: 0,
        montoARendir: monto,
        montoGanancia: 0,
        capitalRestanteDespues: rem,
        esConsignacion: true,
      };
    }
    return result;
  }

  const ratio = ownerRemainingTotal / totalCuotasMonto;
  let remainingToAssign = ownerRemainingTotal;
  let remainingCuotasSum = totalCuotasMonto;

  sorted.forEach((cuota, idx) => {
    const monto = Math.max(0, cuota.monto || 0);
    remainingCuotasSum -= monto;

    let aRendir: number;
    if (idx === sorted.length - 1) {
      aRendir = Math.min(monto, remainingToAssign);
    } else {
      const raw = Math.round(monto * ratio);
      const minAllowed = Math.max(0, remainingToAssign - remainingCuotasSum);
      const maxAllowed = Math.min(monto, remainingToAssign);
      aRendir = Math.max(minAllowed, Math.min(maxAllowed, raw));
    }

    remainingToAssign = Math.max(0, remainingToAssign - aRendir);
    const ganancia = Math.max(0, monto - aRendir);
    const tipo =
      aRendir <= 0 ? 'ganancia' : ganancia <= 0 ? 'recuperacion' : 'mixta';

    result[cuota.numero] = {
      tipo,
      montoRecuperacion: 0,
      montoARendir: aRendir,
      montoGanancia: ganancia,
      capitalRestanteDespues: remainingToAssign,
      esConsignacion: true,
    };
  });

  return result;
}

export function getOperationSummary(
  op: ClientOperation,
  today: string = getTodayISO(),
  vehicles: Vehicle[] = []
): OperationSummary {
  const esConsignacion = isOperationConsignacion(op, vehicles);
  const modoConsignacion: ConsignmentProfitMode =
    op.modoConsignacion || 'proporcional';
  const costoTotal = Math.max(0, op.vehiculoCosto || 0);
  const entregaInicial = Math.max(0, op.entregaInicial || 0);
  const cuotasTotales = op.cuotas.length;

  const pagadas = op.cuotas.filter(
    (c) => c.estado === 'abonada' || c.estado === 'adelantada'
  );
  const pendientes = op.cuotas
    .filter((c) => c.estado === 'pendiente')
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));

  const montoAbonadoCuotas = pagadas.reduce(
    (acc, c) => acc + Math.max(0, c.monto || 0),
    0
  );
  const totalMoraCobrada = pagadas.reduce(
    (acc, c) => acc + Math.max(0, c.moraMonto || 0),
    0
  );
  const saldoPendiente = pendientes.reduce(
    (acc, c) => acc + Math.max(0, c.monto || 0),
    0
  );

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
  const totalCuotasTodas = op.cuotas.reduce(
    (acc, c) => acc + Math.max(0, c.monto || 0),
    0
  );
  const totalRealOperacion = entregaInicial + totalCuotasTodas + totalMoraCobrada;
  const gananciaFinanciadaTotal = totalRealOperacion - costoTotal;

  const desglosePorCuota = computeInstallmentBreakdowns(
    costoTotal,
    entregaInicial,
    op.cuotas,
    { esConsignacion, modoConsignacion }
  );

  const totalIngresadoReal = entregaInicial + montoAbonadoCuotas + totalMoraCobrada;
  const gananciaEntregaInicial = Math.max(0, entregaInicial - costoTotal);

  if (!esConsignacion) {
    const recupEntrega = Math.min(costoTotal, entregaInicial);
    const recupCuotasPagadas = pagadas.reduce(
      (acc, c) => acc + (desglosePorCuota[c.numero]?.montoRecuperacion || 0),
      0
    );
    const gananciaCuotasPagadas = pagadas.reduce(
      (acc, c) => acc + (desglosePorCuota[c.numero]?.montoGanancia || 0),
      0
    );

    const capitalRecuperadoReal = Math.min(
      costoTotal,
      recupEntrega + recupCuotasPagadas
    );
    const capitalFaltanteReal = Math.max(0, costoTotal - capitalRecuperadoReal);
    const porcentajeRecuperado =
      costoTotal > 0
        ? Math.min(100, Math.round((capitalRecuperadoReal / costoTotal) * 100))
        : 100;
    const capital100Recuperado = capitalFaltanteReal <= 0;
    const gananciaRealCobrada =
      gananciaEntregaInicial + gananciaCuotasPagadas + totalMoraCobrada;
    const roiPorcentaje =
      costoTotal > 0 && Number.isFinite(gananciaFinanciadaTotal / costoTotal)
        ? Math.round((gananciaFinanciadaTotal / costoTotal) * 100)
        : 0;

    return {
      esConsignacion: false,
      modoConsignacion,
      cuotasTotales,
      cuotasAbonadas: pagadas.length,
      montoAbonadoCuotas,
      saldoPendiente,
      saldoPendientePropio: saldoPendiente,
      saldoPendienteARendir: 0,
      proximoVencimiento,
      proximaCuota,
      cuotasVencidas,
      cuotasProximas7Dias,
      grupoEstado,
      gananciaContadoEstimada,
      gananciaFinanciadaTotal,
      costoTotal,
      inversionPropia: costoTotal,
      totalIngresadoReal,
      totalMoraCobrada,
      capitalRecuperadoReal,
      capitalFaltanteReal,
      montoRendidoReal: 0,
      montoFaltanteRendir: 0,
      porcentajeRecuperado,
      capital100Recuperado,
      gananciaEntregaInicial,
      gananciaRealCobrada,
      roiPorcentaje,
      desglosePorCuota,
    };
  }

  // Consignación: el capital pertenece al propietario (no suma a capital propio ni recuperación propia)
  const rendidoEntrega = Math.min(costoTotal, entregaInicial);
  const rendidoCuotasPagadas = pagadas.reduce(
    (acc, c) => acc + (desglosePorCuota[c.numero]?.montoARendir || 0),
    0
  );
  const gananciaCuotasPagadas = pagadas.reduce(
    (acc, c) => acc + (desglosePorCuota[c.numero]?.montoGanancia || 0),
    0
  );
  const saldoPendienteARendir = pendientes.reduce(
    (acc, c) => acc + (desglosePorCuota[c.numero]?.montoARendir || 0),
    0
  );
  const saldoPendientePropio = pendientes.reduce(
    (acc, c) => acc + (desglosePorCuota[c.numero]?.montoGanancia || 0),
    0
  );

  const montoRendidoReal = Math.min(
    costoTotal,
    rendidoEntrega + rendidoCuotasPagadas
  );
  const montoFaltanteRendir = Math.max(0, costoTotal - montoRendidoReal);
  const porcentajeRecuperado =
    costoTotal > 0
      ? Math.min(100, Math.round((montoRendidoReal / costoTotal) * 100))
      : 100;
  const capital100Recuperado = montoFaltanteRendir <= 0;
  const gananciaRealCobrada =
    gananciaEntregaInicial + gananciaCuotasPagadas + totalMoraCobrada;

  return {
    esConsignacion: true,
    modoConsignacion,
    cuotasTotales,
    cuotasAbonadas: pagadas.length,
    montoAbonadoCuotas,
    saldoPendiente,
    saldoPendientePropio,
    saldoPendienteARendir,
    proximoVencimiento,
    proximaCuota,
    cuotasVencidas,
    cuotasProximas7Dias,
    grupoEstado,
    gananciaContadoEstimada,
    gananciaFinanciadaTotal,
    costoTotal,
    inversionPropia: 0,
    totalIngresadoReal,
    totalMoraCobrada,
    capitalRecuperadoReal: 0,
    capitalFaltanteReal: 0,
    montoRendidoReal,
    montoFaltanteRendir,
    porcentajeRecuperado,
    capital100Recuperado,
    gananciaEntregaInicial,
    gananciaRealCobrada,
    roiPorcentaje: 0,
    desglosePorCuota,
  };
}

export interface MonthlyClientDetail {
  operationId: string;
  clienteNombre: string;
  vehiculoNombre: string;
  esConsignacion: boolean;
  programadoMes: number; // Parte Layus Motors de cuotas que vencen en YYYY-MM
  pendienteMes: number; // Parte Layus Motors pendiente de cuotas que vencen en YYYY-MM
  cobradoDelMes: number; // Parte Layus Motors de cuotas que vencen en YYYY-MM y se cobraron en YYYY-MM
  cobradoOtrosMeses: number; // Parte Layus Motors de cuotas de otros meses cobradas en YYYY-MM
  cobradoTotalMes: number; // cobradoDelMes + cobradoOtrosMeses + moraMes
  gananciaPrevistaMes: number; // Ganancia de cuotas que vencen en YYYY-MM
  gananciaCobradaMes: number; // Ganancia efectivamente cobrada en YYYY-MM (incl. otros meses + mora)
  aRendirMesProyectado: number; // Consignación a rendir de cuotas que vencen en YYYY-MM
  aRendirMesCobrado: number; // Consignación a rendir cobrada en YYYY-MM
  // Alias compatibles con versiones previas
  gananciaMes: number;
  cobradoMes: number;
}

export interface MonthlyReportData {
  yearMonth: string;
  mesLabelUpper: string;
  // Identidad 1: cobradoDelMesEnMes + cobradoDelMesOtroMes + totalPendienteCuotas === totalProgramadoCuotas
  totalProgramadoCuotas: number;
  cobradoDelMesEnMes: number;
  cobradoDelMesOtroMes: number;
  totalPendienteCuotas: number;
  // Identidad 2: cobradoDelMesEnMes + cobradoOtrosMesesEnMes + moraCobradaMes === totalCobradoCuotas
  cobradoOtrosMesesEnMes: number;
  moraCobradaMes: number;
  totalCobradoCuotas: number;
  // Identidad 3: cobradoRecuperacionMes + cobradoGananciaMes === totalCobradoCuotas
  // Identidad 4: recuperacionPrevistaMes + gananciaPrevistaMes === totalProgramadoCuotas
  cobradoRecuperacionMes: number;
  cobradoGananciaMes: number;
  recuperacionPrevistaMes: number;
  gananciaPrevistaMes: number;
  // Consignaciones (separado, NO suma a capital propio ni recuperación)
  consignacionARendirProyectado: number;
  consignacionARendirCobrado: number;
  consignacionARendirPendiente: number;
  consignacionGananciaPrevista: number;
  consignacionGananciaCobrada: number;
  // Operaciones ya canceladas con cuota programada en este mes (para reconciliar tabla de activos)
  cuotasFinalizadasMesMonto: number;
  cantidadFinalizadasMes: number;
  gananciaPorCliente: MonthlyClientDetail[];
}

export interface DashboardMetrics {
  mesActualLabel: string;
  // Mes actual (solo parte Layus Motors; excluye monto a rendir de consignación)
  proyectadoMesActual: number;
  cobradoDelMesEnMes: number;
  cobradoDelMesOtroMes: number;
  cobradoOtrosMesesEnMes: number;
  moraCobradaMes: number;
  cobradoMesActual: number;
  pendienteMesActual: number;
  proyectadoRecuperacionMes: number;
  proyectadoGananciaMes: number;
  cobradoRecuperacionMes: number;
  cobradoGananciaMes: number;
  // Reconciliación con tabla de clientes activos
  cuotasFinalizadasMesActual: number;
  cantidadFinalizadasMesActual: number;
  // Consignaciones (seguimiento separado para rendir a dueños)
  consignacionARendirMesProyectado: number;
  consignacionARendirMesCobrado: number;
  consignacionARendirMesPendiente: number;
  consignacionGananciaMesProyectado: number;
  consignacionGananciaMesCobrado: number;
  consignacionARendirCalle: number;
  consignacionGananciaCalle: number;
  // Carteras y saldos propios de Layus Motors
  capitalFinanciadoActivo: number;
  saldoPendienteTotal: number; // Saldo pendiente propio (capital propio faltante + ganancia pendiente, incl. ganancia de consignaciones)
  saldoPendienteBrutoClientes: number; // Incluye lo que adeudan los clientes para rendir a dueños en consignación
  gananciaContadoTotal: number;
  gananciaFinanciadaTotal: number;
  // Ganancia Unificada (Contado + Financiación real cobrada)
  gananciaContadoMes: number;
  gananciaFinanciacionCobradaMes: number;
  gananciaEntregaInicialMes: number;
  gananciaUnificadaMes: number;
  cantidadVentasContadoMes: number;
  gananciaContadoHistorico: number;
  gananciaFinanciacionCobradaHistorico: number;
  gananciaUnificadaHistorico: number;
  cantidadVentasContadoHistorico: number;
  // Resumen de Capital Global (SOLO capital propio, excluye consignaciones)
  inversionTotalGlobal: number;
  capitalRecuperadoGlobal: number;
  gananciaProyectadaPendienteGlobal: number;
  // Total Financiado en la Calle (operaciones activas - solo parte Layus Motors)
  totalEnLaCalle: number;
  gananciaSobreCalle: number;
  cobradoRecuperacionCalle: number;
  inversionTotalACosto: number;
  alertasVencidas: Array<{
    op: ClientOperation;
    cuota: Installment;
    diasAtraso: number;
    esConsignacion: boolean;
  }>;
  alertasProximas: Array<{
    op: ClientOperation;
    cuota: Installment;
    diasRestantes: number;
    esConsignacion: boolean;
  }>;
  clientesConSaldo: Array<{ op: ClientOperation; summary: OperationSummary }>;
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

export function computeMonthlyReport(
  operations: ClientOperation[],
  yearMonth: string,
  vehicles: Vehicle[] = [],
  today: string = getTodayISO()
): MonthlyReportData {
  const [yr, mo] = yearMonth.split('-').map(Number);
  const mesLabelUpper = `${(MESES_ES[(mo || 1) - 1] || '').toUpperCase()} ${yr}`;

  let totalProgramadoCuotas = 0;
  let cobradoDelMesEnMes = 0;
  let cobradoDelMesOtroMes = 0;
  let totalPendienteCuotas = 0;
  let cobradoOtrosMesesEnMes = 0;
  let moraCobradaMes = 0;
  let totalCobradoCuotas = 0;

  let cobradoRecuperacionMes = 0;
  let cobradoGananciaMes = 0;
  let recuperacionPrevistaMes = 0;
  let gananciaPrevistaMes = 0;

  let consignacionARendirProyectado = 0;
  let consignacionARendirCobrado = 0;
  let consignacionARendirPendiente = 0;
  let consignacionGananciaPrevista = 0;
  let consignacionGananciaCobrada = 0;

  let cuotasFinalizadasMesMonto = 0;
  let cantidadFinalizadasMes = 0;

  const gananciaPorCliente: MonthlyClientDetail[] = [];

  for (const op of operations) {
    const summary = getOperationSummary(op, today, vehicles);
    const esConsig = summary.esConsignacion;

    let clientProgramadoMes = 0;
    let clientPendienteMes = 0;
    let clientCobradoDelMes = 0;
    let clientCobradoOtrosMeses = 0;
    let clientMoraMes = 0;
    let clientGananciaPrevistaMes = 0;
    let clientGananciaCobradaMes = 0;
    let clientARendirProyectado = 0;
    let clientARendirCobrado = 0;

    for (const cuota of op.cuotas) {
      const breakdown = summary.desglosePorCuota[cuota.numero] || {
        tipo: 'ganancia' as const,
        montoRecuperacion: 0,
        montoARendir: 0,
        montoGanancia: Math.max(0, cuota.monto || 0),
        capitalRestanteDespues: 0,
        esConsignacion: esConsig,
      };

      const montoPropioCuota = esConsig
        ? breakdown.montoGanancia
        : Math.max(0, cuota.monto || 0);
      const montoARendirCuota = esConsig ? breakdown.montoARendir : 0;

      const isPaid = cuota.estado === 'abonada' || cuota.estado === 'adelantada';
      const pagoDate = isPaid
        ? cuota.fechaPagoReal || cuota.fechaVencimiento
        : '';
      const mora = isPaid ? Math.max(0, cuota.moraMonto || 0) : 0;

      const venceEnMes = cuota.fechaVencimiento.startsWith(yearMonth);
      const pagoEnMes = isPaid && pagoDate.startsWith(yearMonth);

      // 1. Cuotas programadas para vencer en yearMonth
      if (venceEnMes) {
        totalProgramadoCuotas += montoPropioCuota;
        recuperacionPrevistaMes += breakdown.montoRecuperacion;
        gananciaPrevistaMes += breakdown.montoGanancia;

        clientProgramadoMes += montoPropioCuota;
        clientGananciaPrevistaMes += breakdown.montoGanancia;

        if (esConsig) {
          consignacionARendirProyectado += montoARendirCuota;
          consignacionGananciaPrevista += breakdown.montoGanancia;
          clientARendirProyectado += montoARendirCuota;
        }

        if (!isPaid) {
          totalPendienteCuotas += montoPropioCuota;
          clientPendienteMes += montoPropioCuota;
          if (esConsig) {
            consignacionARendirPendiente += montoARendirCuota;
          }
        } else if (pagoEnMes) {
          cobradoDelMesEnMes += montoPropioCuota;
          clientCobradoDelMes += montoPropioCuota;
        } else {
          // Vence en este mes pero fue abonada en otro mes (ej. adelantada antes)
          cobradoDelMesOtroMes += montoPropioCuota;
        }
      }

      // 2. Caja real ingresada en yearMonth
      if (pagoEnMes) {
        totalCobradoCuotas += montoPropioCuota + mora;
        cobradoRecuperacionMes += breakdown.montoRecuperacion;
        cobradoGananciaMes += breakdown.montoGanancia + mora;
        moraCobradaMes += mora;

        clientMoraMes += mora;
        clientGananciaCobradaMes += breakdown.montoGanancia + mora;

        if (!venceEnMes) {
          cobradoOtrosMesesEnMes += montoPropioCuota;
          clientCobradoOtrosMeses += montoPropioCuota;
        }

        if (esConsig) {
          consignacionARendirCobrado += montoARendirCuota;
          consignacionGananciaCobrada += breakdown.montoGanancia + mora;
          clientARendirCobrado += montoARendirCuota;
        }
      }
    }

    if (summary.saldoPendiente <= 0 && clientProgramadoMes > 0) {
      cuotasFinalizadasMesMonto += clientProgramadoMes;
      cantidadFinalizadasMes += 1;
    }

    const clientCobradoTotal =
      clientCobradoDelMes + clientCobradoOtrosMeses + clientMoraMes;

    if (
      clientProgramadoMes > 0 ||
      clientCobradoTotal > 0 ||
      clientGananciaPrevistaMes > 0 ||
      clientGananciaCobradaMes > 0 ||
      clientARendirProyectado > 0 ||
      clientARendirCobrado > 0
    ) {
      gananciaPorCliente.push({
        operationId: op.id,
        clienteNombre: op.clienteNombre,
        vehiculoNombre: op.vehiculoNombre,
        esConsignacion: esConsig,
        programadoMes: clientProgramadoMes,
        pendienteMes: clientPendienteMes,
        cobradoDelMes: clientCobradoDelMes,
        cobradoOtrosMeses: clientCobradoOtrosMeses,
        cobradoTotalMes: clientCobradoTotal,
        gananciaPrevistaMes: clientGananciaPrevistaMes,
        gananciaCobradaMes: clientGananciaCobradaMes,
        aRendirMesProyectado: clientARendirProyectado,
        aRendirMesCobrado: clientARendirCobrado,
        gananciaMes: clientGananciaPrevistaMes,
        cobradoMes: clientCobradoTotal,
      });
    }
  }

  gananciaPorCliente.sort(
    (a, b) =>
      b.gananciaPrevistaMes - a.gananciaPrevistaMes ||
      b.cobradoTotalMes - a.cobradoTotalMes
  );

  return {
    yearMonth,
    mesLabelUpper,
    totalProgramadoCuotas,
    cobradoDelMesEnMes,
    cobradoDelMesOtroMes,
    totalPendienteCuotas,
    cobradoOtrosMesesEnMes,
    moraCobradaMes,
    totalCobradoCuotas,
    cobradoRecuperacionMes,
    cobradoGananciaMes,
    recuperacionPrevistaMes,
    gananciaPrevistaMes,
    consignacionARendirProyectado,
    consignacionARendirCobrado,
    consignacionARendirPendiente,
    consignacionGananciaPrevista,
    consignacionGananciaCobrada,
    cuotasFinalizadasMesMonto,
    cantidadFinalizadasMes,
    gananciaPorCliente,
  };
}

export function computeDashboardMetrics(
  operations: ClientOperation[],
  vehicles: Vehicle[],
  cashSales: CashSale[] = [],
  today: string = getTodayISO()
): DashboardMetrics {
  const currentYearMonth = today.slice(0, 7); // YYYY-MM
  const [yr, mo] = currentYearMonth.split('-').map(Number);
  const mesActualLabel = `${MESES_ES[(mo || 1) - 1]} ${yr}`;

  // Fuente única de verdad para el mes en curso
  const currentMonth = computeMonthlyReport(
    operations,
    currentYearMonth,
    vehicles,
    today
  );

  let capitalFinanciadoActivo = 0;
  let saldoPendienteTotal = 0;
  let consignacionARendirCalle = 0;
  let consignacionGananciaCalle = 0;
  let gananciaContadoTotal = 0;
  let gananciaFinanciadaTotal = 0;

  let gananciaFinanciacionCobradaHistorico = 0;
  let gananciaEntregaInicialMes = 0;
  let inversionTotalGlobal = 0;
  let capitalRecuperadoGlobal = 0;
  let gananciaProyectadaPendienteGlobal = 0;
  let cobradoRecuperacionCalle = 0;

  const alertasVencidas: DashboardMetrics['alertasVencidas'] = [];
  const alertasProximas: DashboardMetrics['alertasProximas'] = [];
  const clientesConSaldo: DashboardMetrics['clientesConSaldo'] = [];

  for (const op of operations) {
    const summary = getOperationSummary(op, today, vehicles);
    const esConsig = summary.esConsignacion;

    if (summary.saldoPendiente > 0) {
      if (!esConsig) {
        const cuotasTotalOp = op.cuotas.reduce(
          (acc, c) => acc + Math.max(0, c.monto || 0),
          0
        );
        capitalFinanciadoActivo += cuotasTotalOp;
        cobradoRecuperacionCalle += summary.capitalRecuperadoReal;
      } else {
        // En consignación, solo suma la parte de ganancia de Layus Motors en el plan de cuotas
        const gananciaCuotasOp = op.cuotas.reduce(
          (acc, c) => acc + (summary.desglosePorCuota[c.numero]?.montoGanancia || 0),
          0
        );
        capitalFinanciadoActivo += gananciaCuotasOp;
        consignacionARendirCalle += summary.saldoPendienteARendir;
        consignacionGananciaCalle += summary.saldoPendientePropio;
      }

      saldoPendienteTotal += summary.saldoPendientePropio;
      clientesConSaldo.push({ op, summary });
    }

    gananciaContadoTotal += summary.gananciaContadoEstimada;
    gananciaFinanciadaTotal += summary.gananciaFinanciadaTotal;
    gananciaFinanciacionCobradaHistorico += summary.gananciaRealCobrada;

    // Si una operación vendida en este mes ya generó excedente de ganancia en su entrega inicial
    if (
      op.fechaVenta?.startsWith(currentYearMonth) &&
      summary.gananciaEntregaInicial > 0
    ) {
      gananciaEntregaInicialMes += summary.gananciaEntregaInicial;
    }

    // Inversión y recuperación global: SOLO unidades propias (excluye consignaciones)
    if (!esConsig) {
      inversionTotalGlobal += summary.inversionPropia;
      capitalRecuperadoGlobal += summary.capitalRecuperadoReal;
    }

    for (const cuota of op.cuotas) {
      if (cuota.estado === 'pendiente') {
        const breakdown = summary.desglosePorCuota[cuota.numero];
        gananciaProyectadaPendienteGlobal +=
          breakdown?.montoGanancia ?? (esConsig ? 0 : Math.max(0, cuota.monto || 0));

        const diff = diffDaysISO(cuota.fechaVencimiento, today);
        if (diff < 0) {
          alertasVencidas.push({
            op,
            cuota,
            diasAtraso: Math.abs(diff),
            esConsignacion: esConsig,
          });
        } else if (diff <= 7) {
          alertasProximas.push({
            op,
            cuota,
            diasRestantes: diff,
            esConsignacion: esConsig,
          });
        }
      }
    }
  }

  let gananciaContadoMes = 0;
  let cantidadVentasContadoMes = 0;
  let gananciaContadoHistorico = 0;
  const cantidadVentasContadoHistorico = cashSales.length;

  for (const sale of cashSales) {
    const esConsig = isCashSaleConsignacion(sale, vehicles);
    const net = sale.gananciaNeta ?? sale.precioVenta - sale.costoInversion;
    gananciaContadoHistorico += net;

    // Solo sumar costo/recuperación si es unidad PROPIA (las consignaciones no son capital propio)
    if (!esConsig) {
      inversionTotalGlobal += Math.max(0, sale.costoInversion || 0);
      capitalRecuperadoGlobal += Math.max(0, sale.costoInversion || 0);
    }

    if (sale.fechaVenta.startsWith(currentYearMonth)) {
      gananciaContadoMes += net;
      cantidadVentasContadoMes += 1;
    }
  }

  const gananciaFinanciacionCobradaMes =
    currentMonth.cobradoGananciaMes + gananciaEntregaInicialMes;
  const gananciaUnificadaMes =
    gananciaContadoMes + gananciaFinanciacionCobradaMes;
  const gananciaUnificadaHistorico =
    gananciaContadoHistorico + gananciaFinanciacionCobradaHistorico;

  const inversionStockDisponible = vehicles
    .filter((v) => v.estado !== 'vendido' && !isVehicleConsignacion(v))
    .reduce((acc, v) => acc + Math.max(0, v.costo || 0), 0);
  const inversionTotalACosto = inversionTotalGlobal + inversionStockDisponible;

  alertasVencidas.sort((a, b) => b.diasAtraso - a.diasAtraso);
  alertasProximas.sort((a, b) => a.diasRestantes - b.diasRestantes);
  clientesConSaldo.sort(
    (a, b) => b.summary.saldoPendientePropio - a.summary.saldoPendientePropio
  );

  return {
    mesActualLabel,
    proyectadoMesActual: currentMonth.totalProgramadoCuotas,
    cobradoDelMesEnMes: currentMonth.cobradoDelMesEnMes,
    cobradoDelMesOtroMes: currentMonth.cobradoDelMesOtroMes,
    cobradoOtrosMesesEnMes: currentMonth.cobradoOtrosMesesEnMes,
    moraCobradaMes: currentMonth.moraCobradaMes,
    cobradoMesActual: currentMonth.totalCobradoCuotas,
    pendienteMesActual: currentMonth.totalPendienteCuotas,
    proyectadoRecuperacionMes: currentMonth.recuperacionPrevistaMes,
    proyectadoGananciaMes: currentMonth.gananciaPrevistaMes,
    cobradoRecuperacionMes: currentMonth.cobradoRecuperacionMes,
    cobradoGananciaMes: currentMonth.cobradoGananciaMes,
    cuotasFinalizadasMesActual: currentMonth.cuotasFinalizadasMesMonto,
    cantidadFinalizadasMesActual: currentMonth.cantidadFinalizadasMes,
    consignacionARendirMesProyectado: currentMonth.consignacionARendirProyectado,
    consignacionARendirMesCobrado: currentMonth.consignacionARendirCobrado,
    consignacionARendirMesPendiente: currentMonth.consignacionARendirPendiente,
    consignacionGananciaMesProyectado: currentMonth.consignacionGananciaPrevista,
    consignacionGananciaMesCobrado: currentMonth.consignacionGananciaCobrada,
    consignacionARendirCalle,
    consignacionGananciaCalle,
    capitalFinanciadoActivo,
    saldoPendienteTotal,
    saldoPendienteBrutoClientes: saldoPendienteTotal + consignacionARendirCalle,
    gananciaContadoTotal,
    gananciaFinanciadaTotal,
    gananciaContadoMes,
    gananciaFinanciacionCobradaMes,
    gananciaEntregaInicialMes,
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
