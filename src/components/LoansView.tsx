import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  MessageCircle,
  CheckCircle2,
  FileText,
  Phone,
  MapPin,
  ShieldAlert,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  Clock,
  AlertTriangle,
  Edit3,
  Trash2,
  HandCoins,
  ArrowRightLeft,
} from 'lucide-react';
import {
  ClientAccountGroup,
  ClientOperation,
  Installment,
  InstallmentPaymentTiming,
  PaymentMethod,
  PaymentReceipt,
} from '../types';
import { getOperationSummary, isLoanOperation } from '../utils/finance';
import { buildWhatsAppUrl, formatARS, formatDateAR } from '../utils/formatters';
import { ApprovePaymentModal } from './ApprovePaymentModal';
import { ReceiptModal } from './ReceiptModal';
import { EditInstallmentModal } from './EditInstallmentModal';
import { EditOperationModal } from './EditOperationModal';
import { NewLoanModal } from './NewLoanModal';

interface LoansViewProps {
  allOperations: ClientOperation[];
  selectedLoanId: string | null;
  onSelectLoan: (id: string | null) => void;
  onCreateLoan: (op: ClientOperation) => Promise<void>;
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
  onUpdateOperation: (updatedOperation: ClientOperation) => Promise<void>;
  onDeleteOperation: (operation: ClientOperation) => Promise<void>;
}

export const LoansView: React.FC<LoansViewProps> = ({
  allOperations,
  selectedLoanId,
  onSelectLoan,
  onCreateLoan,
  onApprovePayment,
  onUpdateOperation,
  onDeleteOperation,
}) => {
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [migratingOpId, setMigratingOpId] = useState<string>('');
  const [migrating, setMigrating] = useState(false);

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

  const loans = useMemo(
    () =>
      allOperations
        .filter(isLoanOperation)
        .map((op) => ({ op, summary: getOperationSummary(op) })),
    [allOperations]
  );

  const vehicleOperationsAvailableToMove = useMemo(
    () =>
      allOperations
        .filter((op) => !isLoanOperation(op))
        .sort((a, b) => {
          const aMatch =
            a.clienteNombre.toLowerCase().includes('rolli') ||
            a.vehiculoNombre.toLowerCase().includes('prestamo') ||
            a.vehiculoNombre.toLowerCase().includes('préstamo');
          const bMatch =
            b.clienteNombre.toLowerCase().includes('rolli') ||
            b.vehiculoNombre.toLowerCase().includes('prestamo') ||
            b.vehiculoNombre.toLowerCase().includes('préstamo');
          if (aMatch && !bMatch) return -1;
          if (!aMatch && bMatch) return 1;
          return a.clienteNombre.localeCompare(b.clienteNombre);
        }),
    [allOperations]
  );

  const filtered = loans.filter(({ op }) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      op.clienteNombre.toLowerCase().includes(q) ||
      op.clienteDni.toLowerCase().includes(q) ||
      op.vehiculoNombre.toLowerCase().includes(q)
    );
  });

  const selectedItem = loans.find((e) => e.op.id === selectedLoanId) || null;

  const activeLoans = loans.filter((l) => l.summary.saldoPendiente > 0);
  const totalCapitalPrestado = activeLoans.reduce(
    (acc, l) => acc + l.summary.costoTotal,
    0
  );
  const totalYaCobrado = activeLoans.reduce(
    (acc, l) => acc + l.summary.totalIngresadoReal,
    0
  );
  const totalPendiente = activeLoans.reduce(
    (acc, l) => acc + l.summary.saldoPendiente,
    0
  );
  const totalInteresProyectado = activeLoans.reduce(
    (acc, l) => acc + l.summary.gananciaFinanciadaTotal,
    0
  );

  const handleMoveExistingToLoans = async () => {
    const target = vehicleOperationsAvailableToMove.find(
      (o) => o.id === migratingOpId
    );
    if (!target) return;
    setMigrating(true);
    try {
      await onUpdateOperation({
        ...target,
        tipoOperacion: 'prestamo',
        esConsignacion: false,
      });
      onSelectLoan(target.id);
      setMigratingOpId('');
    } finally {
      setMigrating(false);
    }
  };

  const getGroupBadge = (grupo: ClientAccountGroup) => {
    switch (grupo) {
      case 'al_dia':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Al día
          </span>
        );
      case 'atrasado':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Atrasado
          </span>
        );
      case 'cancelado':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Cancelado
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
      concepto: `Cuota Préstamo ${cuota.numero}/${op.cuotas.length}${
        cuota.estado === 'adelantada' ? ' (Adelantada)' : ''
      }`,
      montoAbonado: cuota.monto + (cuota.moraMonto || 0),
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
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <HandCoins className="w-6 h-6 text-indigo-600" />
            Préstamos de Dinero
          </h1>
          <p className="text-sm text-zinc-500">
            Sección independiente de préstamos personales (no se mezcla con vehículos financiados ni con stock físico)
          </p>
        </div>
        <button
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-indigo-600/20"
        >
          <Plus className="w-4 h-4" />
          Nuevo Préstamo
        </button>
      </div>

      {/* 4 KPIs de Préstamos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-medium text-zinc-500 block">
            Capital Prestado (Activos)
          </span>
          <span className="text-xl font-bold text-zinc-900 mt-1 block">
            {formatARS(totalCapitalPrestado)}
          </span>
          <span className="text-[11px] text-zinc-500">
            En {activeLoans.length}{' '}
            {activeLoans.length === 1 ? 'préstamo activo' : 'préstamos activos'}
          </span>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-medium text-zinc-500 block">
            Dinero Ya Ingresado
          </span>
          <span className="text-xl font-bold text-blue-700 mt-1 block">
            {formatARS(totalYaCobrado)}
          </span>
          <span className="text-[11px] text-zinc-500">
            Cuotas cobradas de préstamos activos
          </span>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-medium text-zinc-500 block">
            Pendiente por Cobrar
          </span>
          <span className="text-xl font-bold text-amber-600 mt-1 block">
            {formatARS(totalPendiente)}
          </span>
          <span className="text-[11px] text-zinc-500">
            Saldo restante en la calle (aparte de vehículos)
          </span>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-emerald-800 block">
            Intereses / Ganancia Proyectada
          </span>
          <span className="text-xl font-extrabold text-emerald-700 mt-1 block">
            {formatARS(totalInteresProyectado)}
          </span>
          <span className="text-[11px] text-emerald-700/80">
            Sobre préstamos activos
          </span>
        </div>
      </div>

      {/* Quick migration tool: mover un préstamo cargado previamente en Clientes (ej. Rolli) */}
      {vehicleOperationsAvailableToMove.length > 0 && (
        <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ArrowRightLeft className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-indigo-950">
                ¿Tenés un préstamo cargado en &ldquo;Clientes&rdquo; (ej. Rolli Roberto)?
              </p>
              <p className="text-[11px] text-indigo-800/90">
                Seleccionalo acá para moverlo a Préstamos en 1 clic sin volver a cargar sus cuotas ni perder su historial.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={migratingOpId}
              onChange={(e) => setMigratingOpId(e.target.value)}
              className="bg-white border border-indigo-300 rounded-xl px-3 py-2 text-xs text-zinc-900 min-w-[220px]"
            >
              <option value="">Elegir cliente para mover aquí...</option>
              {vehicleOperationsAvailableToMove.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.clienteNombre} — {op.vehiculoNombre}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!migratingOpId || migrating}
              onClick={handleMoveExistingToLoans}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {migrating ? 'Moviendo...' : 'Mover a Préstamos'}
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative w-full md:w-80">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente o préstamo..."
          className="w-full bg-white border border-zinc-200 rounded-xl pl-10 pr-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-indigo-600"
        />
      </div>

      {/* Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className={`lg:col-span-5 space-y-3 ${
            selectedItem ? 'hidden lg:block' : 'block'
          }`}
        >
          {filtered.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl py-12 text-center px-4 shadow-xs">
              <HandCoins className="w-9 h-9 text-zinc-400 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-zinc-900">
                No hay préstamos cargados todavía
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Creá uno nuevo con &ldquo;+ Nuevo Préstamo&rdquo; o traé uno existente (como Rolli) desde el selector de arriba.
              </p>
            </div>
          ) : (
            filtered.map(({ op, summary }) => {
              const isSelected = op.id === selectedLoanId;
              return (
                <button
                  key={op.id}
                  onClick={() => onSelectLoan(op.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-indigo-600 ring-1 ring-indigo-600/20 shadow-md'
                      : 'bg-white border-zinc-200 hover:border-zinc-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900">
                        {op.clienteNombre}
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        {op.vehiculoNombre} • Capital: {formatARS(summary.costoTotal)}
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
                      <span className="block text-[10px] text-zinc-500">Pendiente</span>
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

        {/* Detail */}
        <div
          className={`lg:col-span-7 ${
            selectedItem ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedItem ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center shadow-xs">
              <HandCoins className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-zinc-900">
                Seleccioná un préstamo para gestionar sus cuotas
              </p>
            </div>
          ) : (
            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="lg:hidden px-4 py-3 border-b border-zinc-200">
                <button
                  onClick={() => onSelectLoan(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                >
                  <ArrowLeft className="w-4 h-4" /> Volver a préstamos
                </button>
              </div>

              <div className="p-5 border-b border-zinc-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-zinc-900">
                        {selectedItem.op.clienteNombre}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        PRÉSTAMO
                      </span>
                      {getGroupBadge(selectedItem.summary.grupoEstado)}
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      DNI {selectedItem.op.clienteDni} • Fecha:{' '}
                      {formatDateAR(selectedItem.op.fechaVenta)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingOperation(selectedItem.op)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          confirm(
                            `¿Devolver "${selectedItem.op.clienteNombre}" a la pestaña de Clientes (Vehículos)?`
                          )
                        ) {
                          await onUpdateOperation({
                            ...selectedItem.op,
                            tipoOperacion: 'vehiculo',
                          });
                          onSelectLoan(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-600 text-xs font-medium cursor-pointer"
                      title="Mover de vuelta a Vehículos Financiados"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Pasar a Vehículos
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          confirm(
                            `¿Eliminar el préstamo de "${selectedItem.op.clienteNombre}"? Esta acción no se puede deshacer.`
                          )
                        ) {
                          await onDeleteOperation(selectedItem.op);
                          onSelectLoan(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-50 hover:bg-rose-50 border border-zinc-200 hover:border-rose-300 text-zinc-600 hover:text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        selectedItem.op.clienteTelefono,
                        `Hola ${selectedItem.op.clienteNombre}, te saludamos de *Layus Motors*.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                </div>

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

                {selectedItem.op.observacionesLegales && (
                  <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-xs flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="text-zinc-700">
                      {selectedItem.op.observacionesLegales}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Capital Prestado
                    </span>
                    <span className="text-sm font-bold text-zinc-900">
                      {formatARS(selectedItem.summary.costoTotal)}
                    </span>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Ya Cobrado
                    </span>
                    <span className="text-sm font-bold text-blue-700">
                      {formatARS(selectedItem.summary.totalIngresadoReal)}
                    </span>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                    <span className="text-[10px] text-zinc-500 block">
                      Saldo Pendiente
                    </span>
                    <span className="text-sm font-bold text-amber-600">
                      {formatARS(selectedItem.summary.saldoPendiente)}
                    </span>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                    <span className="text-[10px] text-emerald-700 block">
                      Interés / Ganancia
                    </span>
                    <span className="text-sm font-bold text-emerald-700">
                      {formatARS(selectedItem.summary.gananciaRealCobrada)} /{' '}
                      {formatARS(selectedItem.summary.gananciaFinanciadaTotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cuotas */}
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
                    const breakdown =
                      selectedItem.summary.desglosePorCuota[cuota.numero];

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
                                  : 'bg-indigo-50 text-indigo-700'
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
                                  <Sparkles className="w-3 h-3" /> Adelantada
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
                              {breakdown?.tipo === 'recuperacion' && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                  🔵 Capital
                                </span>
                              )}
                              {breakdown?.tipo === 'mixta' && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                  🟡 Mixta ({formatARS(breakdown.montoRecuperacion)} Cap. /{' '}
                                  {formatARS(breakdown.montoGanancia)} Int.)
                                </span>
                              )}
                              {breakdown?.tipo === 'ganancia' && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  🟢 Interés / Ganancia
                                </span>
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
                              setEditingInstallment({ op: selectedItem.op, cuota })
                            }
                            className="p-2 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                            title="Editar cuota"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {isPaid ? (
                            <button
                              onClick={() =>
                                handleOpenSavedReceipt(selectedItem.op, cuota)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-800 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 text-emerald-600" />
                              Recibo
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                setApprovingInstallment({
                                  op: selectedItem.op,
                                  cuota,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                            >
                              Aprobar Pago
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

      {showNewModal && (
        <NewLoanModal
          onClose={() => setShowNewModal(false)}
          onCreateLoan={async (op) => {
            await onCreateLoan(op);
            onSelectLoan(op.id);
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

      {editingInstallment && (
        <EditInstallmentModal
          operation={editingInstallment.op}
          installment={editingInstallment.cuota}
          onClose={() => setEditingInstallment(null)}
          onSave={async (updatedCuota) => {
            const updatedCuotas = editingInstallment.op.cuotas.map((c) =>
              c.numero === updatedCuota.numero ? updatedCuota : c
            );
            const newSaldo = updatedCuotas.reduce((acc, c) => acc + c.monto, 0);
            await onUpdateOperation({
              ...editingInstallment.op,
              cuotas: updatedCuotas,
              saldoFinanciado: newSaldo,
              precioTotal: editingInstallment.op.entregaInicial + newSaldo,
            });
          }}
        />
      )}

      {editingOperation && (
        <EditOperationModal
          operation={editingOperation}
          onClose={() => setEditingOperation(null)}
          onSave={onUpdateOperation}
        />
      )}

      {activeReceipt && (
        <ReceiptModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
};
