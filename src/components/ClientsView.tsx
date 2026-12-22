import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  MessageCircle,
  CheckCircle2,
  FileText,
  MapPin,
  Phone,
  CreditCard,
  ShieldAlert,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  Clock,
  AlertTriangle,
  Edit3,
  Award,
  Trash2,
} from 'lucide-react';
import {
  ClientAccountGroup,
  ClientOperation,
  Installment,
  InstallmentPaymentTiming,
  PaymentMethod,
  PaymentReceipt,
  Vehicle,
} from '../types';
import { getOperationSummary, isLoanOperation } from '../utils/finance';
import { buildWhatsAppUrl, formatARS, formatDateAR } from '../utils/formatters';
import { ApprovePaymentModal } from './ApprovePaymentModal';
import { ReceiptModal } from './ReceiptModal';
import { NewOperationModal, PrefillSaleData } from './NewOperationModal';
import { EditInstallmentModal } from './EditInstallmentModal';
import { EditOperationModal } from './EditOperationModal';
import { FinalizedRecordsView } from './FinalizedRecordsView';

interface ClientsViewProps {
  operations: ClientOperation[];
  vehicles: Vehicle[];
  selectedOperationId: string | null;
  onSelectOperation: (id: string | null) => void;
  prefillSale: PrefillSaleData | null;
  onClearPrefillSale: () => void;
  onCreateOperation: (
    op: ClientOperation,
    emitInitialReceipt: boolean,
    initialMethod: PaymentMethod
  ) => Promise<PaymentReceipt | null>;
  onApprovePayment: (
    operation: ClientOperation,
    installmentNumber: number,
    params: {
      fechaPagoReal: string;
      metodoPago: PaymentMethod;
      esAdelantada: boolean;
      estadoPago: InstallmentPaymentTiming;
      moraMonto: number;
      moraNota: string;
      notas: string;
    }
  ) => Promise<PaymentReceipt>;
  onUpdateNotes: (operation: ClientOperation, notes: string) => Promise<void>;
  onUpdateCost: (operation: ClientOperation, newCost: number) => Promise<void>;
  onUpdateOperation: (updatedOperation: ClientOperation) => Promise<void>;
  onDeleteOperation: (operation: ClientOperation) => Promise<void>;
}

type GroupFilter = 'todos' | ClientAccountGroup;

export const ClientsView: React.FC<ClientsViewProps> = ({
  operations,
  vehicles,
  selectedOperationId,
  onSelectOperation,
  prefillSale,
  onClearPrefillSale,
  onCreateOperation,
  onApprovePayment,
  onUpdateNotes,
  onUpdateCost,
  onUpdateOperation,
  onDeleteOperation,
}) => {
  const [sectionMode, setSectionMode] = useState<'activos' | 'finalizadas'>('activos');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('todos');
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(Boolean(prefillSale));
  const [approvingInstallment, setApprovingInstallment] = useState<{
    op: ClientOperation;
    cuota: Installment;
  } | null>(null);
  const [editingInstallment, setEditingInstallment] = useState<{
    op: ClientOperation;
    cuota: Installment;
  } | null>(null);
  const [editingOperation, setEditingOperation] =
    useState<ClientOperation | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceipt | null>(null);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [editingCost, setEditingCost] = useState<string | null>(null);

  const vehicleOperations = useMemo(
    () => operations.filter((op) => !isLoanOperation(op)),
    [operations]
  );

  const enriched = useMemo(
    () =>
      vehicleOperations.map((op) => ({
        op,
        summary: getOperationSummary(op, undefined, vehicles),
      })),
    [vehicleOperations, vehicles]
  );

  const counts = {
    todos: enriched.length,
    al_dia: enriched.filter((e) => e.summary.grupoEstado === 'al_dia').length,
    atrasado: enriched.filter((e) => e.summary.grupoEstado === 'atrasado').length,
    cancelado: enriched.filter((e) => e.summary.grupoEstado === 'cancelado').length,
  };

  const filtered = enriched.filter(({ op, summary }) => {
    const matchesGroup = groupFilter === 'todos' || summary.grupoEstado === groupFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      op.clienteNombre.toLowerCase().includes(q) ||
      op.clienteDni.toLowerCase().includes(q) ||
      op.vehiculoNombre.toLowerCase().includes(q);
    return matchesGroup && matchesSearch;
  });

  const selectedItem = enriched.find((e) => e.op.id === selectedOperationId) || null;

  const getGroupBadge = (grupo: ClientAccountGroup) => {
    switch (grupo) {
      case 'al_dia':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            En Pago / Al día
          </span>
        );
      case 'atrasado':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Con Deuda / Atrasado
          </span>
        );
      case 'cancelado':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Pagado / Cancelado
          </span>
        );
    }
  };

  const handleOpenSavedReceipt = (op: ClientOperation, cuota: Installment) => {
    const summary = getOperationSummary(op);
    setActiveReceipt({
      reciboNumero: cuota.reciboNumero || 1000 + cuota.numero,
      fechaEmision: cuota.fechaPagoReal
        ? `${cuota.fechaPagoReal}T12:00:00`
        : new Date().toISOString(),
      clienteNombre: op.clienteNombre,
      clienteDni: op.clienteDni,
      clienteTelefono: op.clienteTelefono,
      vehiculoNombre: op.vehiculoNombre,
      concepto: `Cuota ${cuota.numero}/${op.cuotas.length}${
        cuota.estado === 'adelantada' ? ' (Adelantada)' : ''
      }`,
      montoAbonado: cuota.monto,
      metodoPago: cuota.metodoPago || 'Transferencia',
      saldoPendienteActualizado: summary.saldoPendiente,
      proximoVencimiento: summary.proximoVencimiento,
      esAdelantada: cuota.estado === 'adelantada',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Clientes & Planes de Pago
          </h1>
          <p className="text-sm text-zinc-500">
            Control de cuotas, pagos adelantados, comprobantes y seguimiento por WhatsApp
          </p>
        </div>
        <button
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-[#DC2626]/20"
        >
          <Plus className="w-4 h-4" />
          Nueva Venta / Financiación
        </button>
      </div>

      {/* Section Switcher: Clientes Activos vs Historial / Constancias Finalizadas */}
      <div className="inline-flex items-center bg-white border border-zinc-200 p-1 rounded-xl shadow-xs">
        <button
          type="button"
          onClick={() => setSectionMode('activos')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            sectionMode === 'activos'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Clientes y Planes ({enriched.length})
        </button>
        <button
          type="button"
          onClick={() => setSectionMode('finalizadas')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            sectionMode === 'finalizadas'
              ? 'bg-emerald-600 text-white'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          Constancias Finalizadas ({counts.cancelado})
        </button>
      </div>

      {sectionMode === 'finalizadas' ? (
        <FinalizedRecordsView operations={vehicleOperations} />
      ) : (
        <>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'al_dia', label: 'En Pago / Al día' },
              { id: 'atrasado', label: 'Con Deuda / Atrasados' },
              { id: 'cancelado', label: 'Pagados / Cancelados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setGroupFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                groupFilter === tab.id
                  ? 'bg-[#DC2626] text-white border-[#DC2626] shadow-sm'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900 hover:bg-zinc-50'
              }`}
            >
              {tab.label} <span className="ml-1 opacity-75">({counts[tab.id]})</span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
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

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Client List */}
        <div
          className={`lg:col-span-5 space-y-3 ${
            selectedItem ? 'hidden lg:block' : 'block'
          }`}
        >
          {filtered.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl py-12 text-center text-xs text-zinc-500 shadow-xs">
              No hay operaciones en esta categoría.
            </div>
          ) : (
            filtered.map(({ op, summary }) => {
              const isSelected = op.id === selectedOperationId;
              return (
                <button
                  key={op.id}
                  onClick={() => {
                    onSelectOperation(op.id);
                    setEditingNotes(null);
                  }}
                  className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#DC2626] ring-1 ring-[#DC2626]/20 shadow-md'
                      : 'bg-white border-zinc-200 hover:border-zinc-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-zinc-900">
                          {op.clienteNombre}
                        </h3>
                        {summary.esConsignacion && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                            Consignación
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        DNI {op.clienteDni} • {op.vehiculoNombre}
                      </p>
                    </div>
                    {getGroupBadge(summary.grupoEstado)}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 text-xs">
                    <div>
                      <span className="block text-[10px] text-zinc-500">Cuotas</span>
                      <span className="font-semibold text-zinc-900">
                        {summary.cuotasAbonadas}/{summary.cuotasTotales}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-zinc-500">Próx. Vto</span>
                      <span className="font-semibold text-zinc-900">
                        {formatDateAR(summary.proximoVencimiento)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] text-zinc-500">Saldo</span>
                      <span className="font-bold text-amber-600">
                        {formatARS(summary.saldoPendiente)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Client Detail Ficha */}
        <div
          className={`lg:col-span-7 ${
            selectedItem ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedItem ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
              <CreditCard className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-zinc-900">
                Seleccioná un cliente para ver su ficha completa
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Podrás aprobar cuotas, emitir comprobantes y enviar resúmenes por WhatsApp.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
              {/* Mobile Back Button */}
              <div className="lg:hidden px-4 py-3 border-b border-zinc-200">
                <button
                  onClick={() => onSelectOperation(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                >
                  <ArrowLeft className="w-4 h-4" /> Volver al listado
                </button>
              </div>

              {/* Client Header */}
              <div className="p-5 border-b border-zinc-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-zinc-900">
                        {selectedItem.op.clienteNombre}
                      </h2>
                      {getGroupBadge(selectedItem.summary.grupoEstado)}
                      {selectedItem.summary.esConsignacion && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          Consignación (solo suma tu ganancia)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      DNI {selectedItem.op.clienteDni} • Venta:{' '}
                      {formatDateAR(selectedItem.op.fechaVenta)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingOperation(selectedItem.op)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#DC2626]" />
                      Editar Operación
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          confirm(
                            `¿Eliminar la operación de "${selectedItem.op.clienteNombre}" (${selectedItem.op.vehiculoNombre})? Esta acción no se puede deshacer.`
                          )
                        ) {
                          await onDeleteOperation(selectedItem.op);
                          onSelectOperation(null);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-50 hover:bg-rose-50 border border-zinc-200 hover:border-rose-300 text-zinc-600 hover:text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                      title="Eliminar operación"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        selectedItem.op.clienteTelefono,
                        `Hola ${selectedItem.op.clienteNombre}, te saludamos de *Layus Motors* (Termas de Río Hondo).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-xs"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Contactar WhatsApp
                    </a>
                  </div>
                </div>

                {/* Contact & Legal Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="flex items-center gap-2 text-zinc-700 bg-zinc-50 px-3 py-2 rounded-xl border border-zinc-200">
                    <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>{selectedItem.op.clienteTelefono}</span>
                  </div>
                  <div className="flex items-center gap-2 text-zinc-700 bg-zinc-50 px-3 py-2 rounded-xl border border-zinc-200">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate">
                      {selectedItem.op.clienteDomicilio || 'Sin domicilio'}
                    </span>
                  </div>
                </div>

                {/* Legal / Notes */}
                <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-zinc-600 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                      Observaciones Legales / Garantía
                    </span>
                    {editingNotes === null ? (
                      <button
                        onClick={() =>
                          setEditingNotes(selectedItem.op.observacionesLegales)
                        }
                        className="text-[11px] text-[#DC2626] font-medium hover:underline cursor-pointer"
                      >
                        Editar
                      </button>
                    ) : (
                      <button
                        onClick={async () => {
                          await onUpdateNotes(selectedItem.op, editingNotes);
                          setEditingNotes(null);
                        }}
                        className="text-[11px] text-emerald-600 font-semibold hover:underline cursor-pointer"
                      >
                        Guardar
                      </button>
                    )}
                  </div>
                  {editingNotes === null ? (
                    <p className="text-zinc-700">
                      {selectedItem.op.observacionesLegales || 'Sin observaciones'}
                    </p>
                  ) : (
                    <input
                      type="text"
                      value={editingNotes}
                      onChange={(e) => setEditingNotes(e.target.value)}
                      className="w-full bg-white border border-zinc-300 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900 mt-1"
                    />
                  )}
                </div>

                {/* Financial Summary Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Precio Total
                    </span>
                    <span className="text-sm font-bold text-zinc-900">
                      {formatARS(selectedItem.op.precioTotal)}
                    </span>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Entrega Inicial
                    </span>
                    <span className="text-sm font-bold text-emerald-600">
                      {formatARS(selectedItem.op.entregaInicial)}
                    </span>
                    {selectedItem.op.permuta && (
                      <span className="text-[10px] text-zinc-500 block mt-0.5">
                        Incl. permuta {formatARS(selectedItem.op.permuta.valorToma)}
                      </span>
                    )}
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Saldo Pendiente
                    </span>
                    <span className="text-sm font-bold text-amber-600">
                      {formatARS(selectedItem.summary.saldoPendiente)}
                    </span>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Próx. Vencimiento
                    </span>
                    <span className="text-sm font-bold text-zinc-900">
                      {formatDateAR(selectedItem.summary.proximoVencimiento)}
                    </span>
                  </div>
                </div>

                {/* Trio Explícito: Inversión vs. Recuperado vs. Ganancia */}
                <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-center text-xs">
                  <div>
                    <span className="block text-[10px] text-zinc-500 uppercase font-medium">
                      {selectedItem.summary.esConsignacion
                        ? 'A Rendir al Dueño'
                        : 'Inversión Total'}
                    </span>
                    <span className="font-bold text-zinc-900 mt-0.5 block">
                      {formatARS(selectedItem.summary.costoTotal)}
                    </span>
                    {selectedItem.summary.esConsignacion && (
                      <span className="text-[10px] text-purple-700 block">
                        Capital propio: $ 0
                      </span>
                    )}
                  </div>
                  <div>
                    <span
                      className={`block text-[10px] uppercase font-medium ${
                        selectedItem.summary.esConsignacion
                          ? 'text-purple-700'
                          : 'text-blue-700'
                      }`}
                    >
                      {selectedItem.summary.esConsignacion
                        ? 'Rendido al Dueño'
                        : 'Recuperado'}
                    </span>
                    <span
                      className={`font-bold mt-0.5 block ${
                        selectedItem.summary.esConsignacion
                          ? 'text-purple-700'
                          : 'text-blue-700'
                      }`}
                    >
                      {formatARS(
                        selectedItem.summary.esConsignacion
                          ? selectedItem.summary.montoRendidoReal
                          : selectedItem.summary.capitalRecuperadoReal
                      )}{' '}
                      ({selectedItem.summary.porcentajeRecuperado}%)
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-emerald-700 uppercase font-medium">
                      {selectedItem.summary.esConsignacion
                        ? 'Tu Ganancia (Consig.)'
                        : selectedItem.summary.costoTotal === 0
                          ? 'Ganancia (100%)'
                          : `Ganancia (ROI ${selectedItem.summary.roiPorcentaje}%)`}
                    </span>
                    <span className="font-extrabold text-emerald-600 mt-0.5 block">
                      {formatARS(selectedItem.summary.gananciaRealCobrada)} /{' '}
                      {formatARS(selectedItem.summary.gananciaFinanciadaTotal)}
                    </span>
                  </div>
                </div>

                {/* Permuta(s) Detail if present */}
                {(() => {
                  const permutas =
                    selectedItem.op.permutas && selectedItem.op.permutas.length > 0
                      ? selectedItem.op.permutas
                      : selectedItem.op.permuta
                        ? [selectedItem.op.permuta]
                        : [];
                  if (permutas.length === 0) return null;
                  return (
                    <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs space-y-1.5">
                      {permutas.map((p, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span className="text-blue-900">
                            <strong>
                              Permuta{permutas.length > 1 ? ` #${idx + 1}` : ''}:
                            </strong>{' '}
                            {p.descripcion} ({formatARS(p.valorToma)})
                          </span>
                          {p.agregadoAlStock && (
                            <span className="px-2 py-0.5 rounded-md bg-white border border-blue-200 text-[10px] font-semibold text-blue-700">
                              Sumado al Catálogo
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Capital Recovery / Consignment Progress Bar & Editable Cost */}
                <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-zinc-800">
                      {selectedItem.summary.esConsignacion
                        ? 'Rendición al Dueño (Consignación — Monto a rendir: '
                        : 'Recuperación de Capital (Costo Total: '}
                      {editingCost === null ? (
                        <>
                          {formatARS(selectedItem.summary.costoTotal)}{' '}
                          <button
                            onClick={() =>
                              setEditingCost(String(selectedItem.summary.costoTotal))
                            }
                            className="ml-1 text-[11px] text-[#DC2626] font-medium hover:underline cursor-pointer"
                          >
                            {selectedItem.summary.esConsignacion
                              ? 'Editar monto'
                              : 'Editar costo'}
                          </button>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 ml-1">
                          <input
                            type="number"
                            min={0}
                            value={editingCost}
                            onChange={(e) => setEditingCost(e.target.value)}
                            className="w-28 bg-white border border-zinc-300 rounded-md px-2 py-0.5 text-xs text-zinc-900"
                          />
                          <button
                            onClick={async () => {
                              await onUpdateCost(
                                selectedItem.op,
                                Number(editingCost) || 0
                              );
                              setEditingCost(null);
                            }}
                            className="text-[11px] text-emerald-600 font-semibold hover:underline cursor-pointer"
                          >
                            Guardar
                          </button>
                          <button
                            onClick={() => setEditingCost(null)}
                            className="text-[11px] text-zinc-500 hover:underline cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </span>
                      )}
                      )
                    </span>
                    <span
                      className={`font-bold ${
                        selectedItem.summary.capital100Recuperado
                          ? 'text-emerald-600'
                          : selectedItem.summary.esConsignacion
                            ? 'text-purple-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {selectedItem.summary.porcentajeRecuperado}%
                    </span>
                  </div>

                  <div className="w-full h-2 bg-zinc-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        selectedItem.summary.capital100Recuperado
                          ? 'bg-emerald-500'
                          : selectedItem.summary.esConsignacion
                            ? 'bg-purple-600'
                            : 'bg-blue-600'
                      }`}
                      style={{
                        width: `${selectedItem.summary.porcentajeRecuperado}%`,
                      }}
                    />
                  </div>

                  <p className="text-[11px] text-zinc-600">
                    {selectedItem.summary.esConsignacion ? (
                      selectedItem.summary.capital100Recuperado ? (
                        <span className="font-semibold text-emerald-700">
                          Monto al propietario 100% cubierto ({formatARS(selectedItem.summary.montoRendidoReal)} /{' '}
                          {formatARS(selectedItem.summary.costoTotal)}). El excedente pendiente es 100% tu Ganancia Neta.
                        </span>
                      ) : (
                        <>
                          Rendido al dueño:{' '}
                          <strong className="text-purple-700">
                            {formatARS(selectedItem.summary.montoRendidoReal)}
                          </strong>{' '}
                          / {formatARS(selectedItem.summary.costoTotal)} — Faltan rendir{' '}
                          <strong className="text-purple-700">
                            {formatARS(selectedItem.summary.montoFaltanteRendir)}
                          </strong>
                          . En el Tablero solo suma tu ganancia (
                          <strong className="text-emerald-700">
                            {formatARS(selectedItem.summary.gananciaFinanciadaTotal)}
                          </strong>
                          ).
                        </>
                      )
                    ) : selectedItem.summary.costoTotal === 0 ? (
                      <span className="font-semibold text-emerald-700">
                        Costo $0. Todo ingreso registrado es 100% Ganancia Neta.
                      </span>
                    ) : selectedItem.summary.capital100Recuperado ? (
                      <span className="font-semibold text-emerald-700">
                        Capital 100% recuperado ({formatARS(selectedItem.summary.capitalRecuperadoReal)} /{' '}
                        {formatARS(selectedItem.summary.costoTotal)}). Todo ingreso adicional es Ganancia Neta.
                      </span>
                    ) : (
                      <>
                        Capital recuperado:{' '}
                        <strong>{formatARS(selectedItem.summary.capitalRecuperadoReal)}</strong> /{' '}
                        {formatARS(selectedItem.summary.costoTotal)} — Faltan{' '}
                        <strong className="text-blue-700">
                          {formatARS(selectedItem.summary.capitalFaltanteReal)}
                        </strong>{' '}
                        para empezar a ver ganancia.
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Installments Table */}
              <div className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Plan de Cuotas — {selectedItem.op.vehiculoNombre}
                  </h3>
                  <span className="text-xs font-medium text-zinc-800">
                    {selectedItem.summary.cuotasAbonadas} de{' '}
                    {selectedItem.summary.cuotasTotales} abonadas
                  </span>
                </div>

                <div className="space-y-2.5">
                  {selectedItem.op.cuotas.map((cuota) => {
                    const isPaid =
                      cuota.estado === 'abonada' || cuota.estado === 'adelantada';
                    const isOverdue =
                      !isPaid &&
                      selectedItem.summary.cuotasVencidas.some(
                        (v) => v.numero === cuota.numero
                      );
                    const breakdown = selectedItem.summary.desglosePorCuota[cuota.numero];

                    return (
                      <div
                        key={cuota.numero}
                        className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          cuota.estado === 'adelantada'
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : isPaid
                              ? 'bg-zinc-50 border-zinc-200'
                              : isOverdue
                                ? 'bg-rose-50 border-rose-200'
                                : 'bg-white border-zinc-200'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                              isPaid
                                ? 'bg-emerald-100 text-emerald-700'
                                : isOverdue
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-zinc-100 text-zinc-700'
                            }`}
                          >
                            #{cuota.numero}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-zinc-900">
                                {formatARS(cuota.monto)}
                              </span>
                              {cuota.estado === 'abonada' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" /> Abonada
                                </span>
                              )}
                              {cuota.estado === 'adelantada' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                                  <Sparkles className="w-3 h-3" /> Abonada (Adelantada)
                                </span>
                              )}
                              {cuota.estado === 'pendiente' && isOverdue && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800">
                                  <AlertTriangle className="w-3 h-3" /> Vencida
                                </span>
                              )}
                              {cuota.estado === 'pendiente' && !isOverdue && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-zinc-100 text-zinc-700">
                                  <Clock className="w-3 h-3" /> Pendiente
                                </span>
                              )}
                              {breakdown?.esConsignacion ? (
                                <>
                                  {breakdown.tipo === 'recuperacion' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                                      🟣 A rendir al dueño
                                    </span>
                                  )}
                                  {breakdown.tipo === 'mixta' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                                      🟣 Consig. ({formatARS(breakdown.montoARendir)} Dueño /{' '}
                                      {formatARS(breakdown.montoGanancia)} Tu Ganancia)
                                    </span>
                                  )}
                                  {breakdown.tipo === 'ganancia' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      🟢 100% Tu Ganancia
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  {breakdown?.tipo === 'recuperacion' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                      🔵 Recuperación
                                    </span>
                                  )}
                                  {breakdown?.tipo === 'mixta' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      🟡 Punto de Equilibrio ({formatARS(breakdown.montoRecuperacion)} Recup. /{' '}
                                      {formatARS(breakdown.montoGanancia)} Ganancia)
                                    </span>
                                  )}
                                  {breakdown?.tipo === 'ganancia' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      🟢 Ganancia Neta
                                    </span>
                                  )}
                                </>
                              )}
                            </div>

                            <div className="text-[11px] text-zinc-500 mt-0.5">
                              Vto: {formatDateAR(cuota.fechaVencimiento)}
                              {isPaid && cuota.fechaPagoReal && (
                                <>
                                  {' '}
                                  • Pagado el {formatDateAR(cuota.fechaPagoReal)} (
                                  {cuota.metodoPago})
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingInstallment({
                                op: selectedItem.op,
                                cuota,
                              })
                            }
                            className="p-2 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer shadow-xs"
                            title="Editar cuota (fecha, monto o estado)"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {isPaid ? (
                            <button
                              onClick={() =>
                                handleOpenSavedReceipt(selectedItem.op, cuota)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-800 cursor-pointer shadow-xs"
                            >
                              <FileText className="w-3.5 h-3.5 text-emerald-600" />
                              Ver Comprobante
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                setApprovingInstallment({
                                  op: selectedItem.op,
                                  cuota,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm shadow-emerald-600/20"
                            >
                              Registrar / Aprobar Pago
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {(showNewModal || prefillSale) && (
        <NewOperationModal
          vehicles={vehicles}
          prefill={prefillSale}
          onClose={() => {
            setShowNewModal(false);
            onClearPrefillSale();
          }}
          onCreateOperation={async (op, emitInitial, method) => {
            const receipt = await onCreateOperation(op, emitInitial, method);
            onSelectOperation(op.id);
            if (receipt) {
              setActiveReceipt(receipt);
            }
          }}
        />
      )}

      {approvingInstallment && (
        <ApprovePaymentModal
          operation={approvingInstallment.op}
          installment={approvingInstallment.cuota}
          onClose={() => setApprovingInstallment(null)}
          onConfirm={async (params) => {
            const receipt = await onApprovePayment(
              approvingInstallment.op,
              approvingInstallment.cuota.numero,
              params
            );
            setApprovingInstallment(null);
            setActiveReceipt(receipt);
          }}
        />
      )}

      {activeReceipt && (
        <ReceiptModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}

      {editingInstallment && (
        <EditInstallmentModal
          operation={editingInstallment.op}
          installment={editingInstallment.cuota}
          onClose={() => setEditingInstallment(null)}
          onSave={async (updatedCuota) => {
            const updatedCuotas = editingInstallment.op.cuotas.map((c) =>
              c.numero === updatedCuota.numero ? updatedCuota : c
            );
            const newSaldoFinanciado = updatedCuotas.reduce(
              (acc, c) => acc + c.monto,
              0
            );
            await onUpdateOperation({
              ...editingInstallment.op,
              cuotas: updatedCuotas,
              saldoFinanciado: newSaldoFinanciado,
              precioTotal:
                editingInstallment.op.entregaInicial + newSaldoFinanciado,
            });
          }}
        />
      )}

      {editingOperation && (
        <EditOperationModal
          operation={editingOperation}
          vehicles={vehicles}
          onClose={() => setEditingOperation(null)}
          onSave={onUpdateOperation}
        />
      )}
        </>
      )}
    </div>
  );
};
