export type VehicleStatus = 'disponible' | 'senado' | 'vendido';

export interface VehicleReservation {
  interesado: string;
  telefono?: string;
  montoSena: number;
  fecha: string; // YYYY-MM-DD
  observaciones?: string;
}

export type VehicleCategory = string;

export type VehicleOwnership = 'propio' | 'consignacion';

export interface Vehicle {
  id: string;
  nombre: string;
  marca?: string;
  modelo: string;
  categoria?: VehicleCategory;
  modalidad?: VehicleOwnership; // 'propio' | 'consignacion'
  esConsignacion?: boolean; // true si es unidad en consignación (excluye de inversión propia)
  gananciaConsignacion?: number; // Ganancia estimada manual cuando está en consignación
  anio: number;
  kilometraje?: string;
  cantidad?: number; // Stock disponible de esta misma unidad (por defecto 1)
  detalles: string;
  fotos: string[]; // Base64 compressed or local asset URLs
  costo: number; // Inversión / costo (o costo de venta en consignación)
  precioContado: number; // Precio de venta contado
  estado: VehicleStatus;
  reserva?: VehicleReservation;
  operacionId?: string;
  clienteId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Documento sanitizado para la colección pública `catalogo_publico`.
 * NUNCA incluye costo, precio de venta ni datos de clientes.
 */
export interface PublicCatalogVehicle {
  id: string;
  marca: string;
  modelo: string;
  anio?: number;
  descripcion: string;
  fotos: string[];
  categoria: string;
  fechaActualizacion: string;
}

export type InstallmentStatus = 'pendiente' | 'abonada' | 'adelantada';

export type InstallmentPaymentTiming = 'En fecha' | 'Adelantada' | 'Atrasada';

export type PaymentMethod =
  | 'Efectivo'
  | 'Transferencia'
  | 'Mercado Pago'
  | 'Tarjeta Débito'
  | 'Tarjeta Crédito'
  | 'Otro';

export interface Installment {
  numero: number;
  monto: number;
  fechaVencimiento: string; // YYYY-MM-DD
  estado: InstallmentStatus;
  estadoPago?: InstallmentPaymentTiming; // 'En fecha' | 'Adelantada' | 'Atrasada'
  fechaPagoReal?: string; // YYYY-MM-DD
  metodoPago?: PaymentMethod;
  reciboNumero?: number;
  moraMonto?: number; // Interés o recargo por mora cobrado ($)
  moraNota?: string;
  notas?: string;
}

export interface TradeInPermuta {
  descripcion: string;
  valorToma: number;
  agregadoAlStock?: boolean;
  vehiculoStockId?: string;
}

export type InstallmentCapitalType = 'recuperacion' | 'mixta' | 'ganancia';

export type ConsignmentProfitMode = 'proporcional' | 'primero_dueno';

export type OperationType = 'vehiculo' | 'prestamo';

export interface InstallmentBreakdown {
  tipo: InstallmentCapitalType;
  montoRecuperacion: number; // Capital propio recuperado
  montoARendir: number; // En consignación: monto a rendir al dueño (no es capital propio)
  montoGanancia: number; // Ganancia neta de Layus Motors
  capitalRestanteDespues: number;
  esConsignacion?: boolean;
}

export interface ClientOperation {
  id: string;
  // Tipo de operación (por defecto 'vehiculo' para compatibilidad con docs previos)
  tipoOperacion?: OperationType;
  // Datos del cliente
  clienteNombre: string;
  clienteDni: string;
  clienteTelefono: string;
  clienteDomicilio: string;
  observacionesLegales: string;

  // Unidad vinculada
  vehiculoId: string;
  vehiculoNombre: string;
  vehiculoCosto: number; // Costo total (compra + gastos/papeles) o monto a rendir al dueño si es consignación
  vehiculoPrecioContado: number;
  esConsignacion?: boolean; // true si la unidad financiada es de tercero (consignación)
  modoConsignacion?: ConsignmentProfitMode; // cómo se distribuye la ganancia en cuotas
  gananciaConsignacion?: number; // ganancia pactada estimada en consignación

  // Estructura financiera
  fechaVenta: string; // YYYY-MM-DD
  precioTotal: number;
  entregaInicial: number; // Entrega inicial total (efectivo + permuta)
  entregaEfectivo?: number;
  permuta?: TradeInPermuta | null;
  permutas?: TradeInPermuta[];
  saldoFinanciado: number;

  // Plan de cuotas
  cuotas: Installment[];

  // Estado finalización / Libre Deuda
  estado?: 'activo' | 'cancelado';
  fechaFinalizacion?: string; // YYYY-MM-DD
  reciboEntregaInicial?: number;
  metodoEntregaInicial?: PaymentMethod;

  // Metadata
  createdAt: string;
  updatedAt: string;
}

export interface PaymentReceipt {
  reciboNumero: number;
  fechaEmision: string; // ISO string or YYYY-MM-DD HH:mm
  clienteNombre: string;
  clienteDni: string;
  clienteTelefono: string;
  vehiculoNombre: string;
  concepto: string;
  montoAbonado: number;
  metodoPago: PaymentMethod;
  saldoPendienteActualizado: number;
  proximoVencimiento: string | null; // YYYY-MM-DD or null if cancelled
  esAdelantada?: boolean;
}

export type ClientAccountGroup = 'al_dia' | 'atrasado' | 'cancelado';

export type CashSalePaymentMethod = PaymentMethod | 'Permuta + Efectivo';

export interface CashSale {
  id: string;
  fechaVenta: string; // YYYY-MM-DD
  vehiculoId: string; // 'manual' o ID de vehículo del catálogo
  vehiculoNombre: string;
  esConsignacion?: boolean; // true si la unidad vendida es en consignación (no suma a capital propio)
  costoInversion: number; // Costo propio o monto a rendir al dueño si es consignación
  precioVenta: number;
  gananciaNeta: number;
  roiPorcentaje: number;
  clienteNombre: string;
  clienteDni?: string;
  clienteTelefono?: string;
  metodoPago: CashSalePaymentMethod;
  entregaEfectivo?: number;
  permuta?: TradeInPermuta | null;
  permutas?: TradeInPermuta[];
  observaciones?: string;
  reciboNumero?: number;
  createdAt: string;
  updatedAt: string;
}

export type AppTab =
  | 'dashboard'
  | 'catalogo'
  | 'contado'
  | 'clientes'
  | 'prestamos'
  | 'cotizador';
