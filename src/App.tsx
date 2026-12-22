import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from './config/firebase';
import {
  deleteCashSale,
  deleteOperation,
  deleteVehicle,
  ensureSeedData,
  getNextReceiptNumber,
  resetSeedData,
  saveCashSale,
  saveOperation,
  saveVehicle,
  subscribeCashSales,
  subscribeOperations,
  subscribeVehicles,
  updateOperation,
} from './services/dataService';
import {
  AppTab,
  CashSale,
  ClientOperation,
  InstallmentPaymentTiming,
  PaymentMethod,
  PaymentReceipt,
  Vehicle,
} from './types';
import {
  computeDashboardMetrics,
  getOperationSummary,
  isLoanOperation,
} from './utils/finance';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { CatalogView } from './components/CatalogView';
import { CashSalesView } from './components/CashSalesView';
import { ClientsView } from './components/ClientsView';
import { LoansView } from './components/LoansView';
import { QuoterView } from './components/QuoterView';
import { PrefillSaleData } from './components/NewOperationModal';
import { PublicCatalogView } from './components/PublicCatalogView';

function isPublicCatalogRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/catalogo';
}

export function App() {
  const [isPublicRoute, setIsPublicRoute] = useState<boolean>(isPublicCatalogRoute);

  useEffect(() => {
    const onPopState = () => setIsPublicRoute(isPublicCatalogRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [user, setUser] = useState<User | null>(null);
  const [demoAuthenticated, setDemoAuthenticated] = useState<boolean>(() => {
    return !isFirebaseConfigured && localStorage.getItem('layus_demo_auth') === 'true';
  });
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [operations, setOperations] = useState<ClientOperation[]>([]);
  const [cashSales, setCashSales] = useState<CashSale[]>([]);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(
    'op-perez-fabricio'
  );
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [quoteVehicle, setQuoteVehicle] = useState<Vehicle | null>(null);
  const [prefillSale, setPrefillSale] = useState<PrefillSaleData | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  const isAuthenticated = isFirebaseConfigured ? Boolean(user) : demoAuthenticated;

  useEffect(() => {
    if (isPublicRoute || !isAuthenticated) return;

    let unsubV: (() => void) | undefined;
    let unsubO: (() => void) | undefined;
    let unsubC: (() => void) | undefined;

    ensureSeedData().then(() => {
      unsubV = subscribeVehicles(setVehicles);
      unsubO = subscribeOperations(setOperations);
      unsubC = subscribeCashSales(setCashSales);
    });

    return () => {
      unsubV?.();
      unsubO?.();
      unsubC?.();
    };
  }, [isAuthenticated, isPublicRoute]);

  const handleDemoLogin = () => {
    localStorage.setItem('layus_demo_auth', 'true');
    setDemoAuthenticated(true);
  };

  const handleLogout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    } else {
      localStorage.removeItem('layus_demo_auth');
      setDemoAuthenticated(false);
    }
  };

  const handleResetDemo = async () => {
    if (
      confirm(
        '¿Restaurar los datos iniciales de prueba (4 vehículos del catálogo + operación de Fabricio Perez)?'
      )
    ) {
      await resetSeedData();
      setSelectedOperationId('op-perez-fabricio');
    }
  };

  const handleCreateOperation = async (
    op: ClientOperation,
    emitInitialReceipt: boolean,
    initialMethod: PaymentMethod
  ): Promise<PaymentReceipt | null> => {
    let reciboEntregaInicial: number | undefined;
    if (emitInitialReceipt && op.entregaInicial > 0) {
      reciboEntregaInicial = await getNextReceiptNumber();
    }

    const opToSave: ClientOperation = {
      ...op,
      estado: op.cuotas.length === 0 ? 'cancelado' : 'activo',
      ...(op.cuotas.length === 0 ? { fechaFinalizacion: op.fechaVenta } : {}),
      ...(reciboEntregaInicial
        ? { reciboEntregaInicial, metodoEntregaInicial: initialMethod }
        : {}),
    };

    await saveOperation(opToSave);

    // Lock / mark catalog vehicle as Vendido / Financiado (o descontar 1 si tiene cantidad > 1)
    const catalogVehicle = vehicles.find((v) => v.id === op.vehiculoId);
    if (catalogVehicle) {
      const stockActual = Math.max(1, catalogVehicle.cantidad || 1);
      if (stockActual > 1) {
        await saveVehicle({
          ...catalogVehicle,
          cantidad: stockActual - 1,
          estado: 'disponible',
          reserva: undefined,
        });
      } else {
        await saveVehicle({
          ...catalogVehicle,
          cantidad: 1,
          estado: 'vendido',
          operacionId: op.id,
          clienteId: op.id,
          reserva: undefined,
        });
      }
    }

    // If trade-ins (Permutas) were checked to be added to stock, create them as Disponible
    const permutasToCreate =
      opToSave.permutas && opToSave.permutas.length > 0
        ? opToSave.permutas
        : opToSave.permuta
          ? [opToSave.permuta]
          : [];
    for (let i = 0; i < permutasToCreate.length; i++) {
      const p = permutasToCreate[i];
      if (p.agregadoAlStock && p.descripcion) {
        const now = new Date().toISOString();
        await saveVehicle({
          id: p.vehiculoStockId || `veh-permuta-${Date.now()}-${i}`,
          nombre: p.descripcion,
          modelo: p.descripcion,
          anio: new Date().getFullYear(),
          kilometraje: '',
          detalles: `Tomado en parte de pago (permuta) en operación de ${opToSave.clienteNombre}. Ajustar precio de venta contado.`,
          fotos: [],
          costo: p.valorToma,
          precioContado: p.valorToma,
          estado: 'disponible',
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    if (emitInitialReceipt && op.entregaInicial > 0 && reciboEntregaInicial) {
      const summary = getOperationSummary(opToSave);
      return {
        reciboNumero: reciboEntregaInicial,
        fechaEmision: new Date().toISOString(),
        clienteNombre: opToSave.clienteNombre,
        clienteDni: opToSave.clienteDni,
        clienteTelefono: opToSave.clienteTelefono,
        vehiculoNombre: opToSave.vehiculoNombre,
        concepto: 'Entrega Inicial / Anticipo',
        montoAbonado: opToSave.entregaInicial,
        metodoPago: initialMethod,
        saldoPendienteActualizado: summary.saldoPendiente,
        proximoVencimiento: summary.proximoVencimiento,
      };
    }
    return null;
  };

  const handleApprovePayment = async (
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
  ): Promise<PaymentReceipt> => {
    const reciboNumero = await getNextReceiptNumber();
    const updatedCuotas = operation.cuotas.map((c) => {
      if (c.numero !== installmentNumber) return c;
      return {
        ...c,
        estado: params.esAdelantada ? ('adelantada' as const) : ('abonada' as const),
        estadoPago: params.estadoPago,
        fechaPagoReal: params.fechaPagoReal,
        metodoPago: params.metodoPago,
        reciboNumero,
        moraMonto: params.moraMonto || 0,
        ...(params.moraNota ? { moraNota: params.moraNota } : {}),
        ...(params.notas ? { notas: params.notas } : c.notas ? { notas: c.notas } : {}),
      };
    });

    const allPaid = updatedCuotas.every(
      (c) => c.estado === 'abonada' || c.estado === 'adelantada'
    );

    const updatedOp: ClientOperation = {
      ...operation,
      cuotas: updatedCuotas,
      estado: allPaid ? 'cancelado' : 'activo',
      ...(allPaid ? { fechaFinalizacion: params.fechaPagoReal } : {}),
    };

    await saveOperation(updatedOp);

    const summary = getOperationSummary(updatedOp);
    const paidCuota = updatedCuotas.find((c) => c.numero === installmentNumber)!;
    const totalConMora = paidCuota.monto + (paidCuota.moraMonto || 0);

    return {
      reciboNumero,
      fechaEmision: new Date().toISOString(),
      clienteNombre: updatedOp.clienteNombre,
      clienteDni: updatedOp.clienteDni,
      clienteTelefono: updatedOp.clienteTelefono,
      vehiculoNombre: updatedOp.vehiculoNombre,
      concepto: `Cuota ${installmentNumber}/${updatedOp.cuotas.length}${
        params.esAdelantada ? ' (Adelantada)' : ''
      }${paidCuota.moraMonto ? ` + Mora ${paidCuota.moraMonto}` : ''}`,
      montoAbonado: totalConMora,
      metodoPago: params.metodoPago,
      saldoPendienteActualizado: summary.saldoPendiente,
      proximoVencimiento: summary.proximoVencimiento,
      esAdelantada: params.esAdelantada,
    };
  };

  const handleUpdateNotes = async (op: ClientOperation, notes: string) => {
    await saveOperation({ ...op, observacionesLegales: notes });
  };

  const handleUpdateCost = async (op: ClientOperation, newCost: number) => {
    await updateOperation({ ...op, vehiculoCosto: Math.max(0, newCost) });
  };

  const handleEditOperation = async (updatedOp: ClientOperation) => {
    const allPaid =
      updatedOp.cuotas.length === 0 ||
      updatedOp.cuotas.every(
        (c) => c.estado === 'abonada' || c.estado === 'adelantada'
      );
    const lastPaidDate = updatedOp.cuotas
      .map((c) => c.fechaPagoReal || '')
      .filter(Boolean)
      .sort()
      .pop();

    await updateOperation({
      ...updatedOp,
      estado: allPaid ? 'cancelado' : 'activo',
      fechaFinalizacion: allPaid
        ? updatedOp.fechaFinalizacion || lastPaidDate || updatedOp.fechaVenta
        : undefined,
    });

    // Also add any newly-checked permutas from EditOperationModal if not already in stock
    const editPermutas =
      updatedOp.permutas && updatedOp.permutas.length > 0
        ? updatedOp.permutas
        : updatedOp.permuta
          ? [updatedOp.permuta]
          : [];
    for (let i = 0; i < editPermutas.length; i++) {
      const p = editPermutas[i];
      if (
        p.agregadoAlStock &&
        p.descripcion &&
        p.vehiculoStockId &&
        !vehicles.some((v) => v.id === p.vehiculoStockId)
      ) {
        const now = new Date().toISOString();
        await saveVehicle({
          id: p.vehiculoStockId,
          nombre: p.descripcion,
          modelo: p.descripcion,
          anio: new Date().getFullYear(),
          kilometraje: '',
          detalles: `Tomado en parte de pago (permuta) en operación de ${updatedOp.clienteNombre}. Ajustar precio de venta contado.`,
          fotos: [],
          costo: p.valorToma,
          precioContado: p.valorToma,
          estado: 'disponible',
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  };

  const handleDeleteOperation = async (op: ClientOperation) => {
    await deleteOperation(op.id);
    // Si la unidad del catálogo estaba vinculada exclusivamente a esta operación eliminada, liberarla a disponible
    const linkedVehicle = vehicles.find(
      (v) => v.id === op.vehiculoId && v.operacionId === op.id
    );
    const otherOpUsesVehicle = operations.some(
      (o) => o.id !== op.id && o.vehiculoId === op.vehiculoId
    );
    if (linkedVehicle && !otherOpUsesVehicle) {
      await saveVehicle({
        ...linkedVehicle,
        estado: 'disponible',
        operacionId: undefined,
        clienteId: undefined,
      });
    }
  };

  const handleCreateCashSale = async (
    sale: CashSale,
    emitReceipt: boolean,
    addPermutaToStock: boolean
  ): Promise<PaymentReceipt | null> => {
    let reciboNumero: number | undefined;
    if (emitReceipt) {
      reciboNumero = await getNextReceiptNumber();
    }

    const finalSale: CashSale = {
      ...sale,
      ...(reciboNumero ? { reciboNumero } : {}),
    };
    await saveCashSale(finalSale);

    // Mark catalog vehicle as vendido if linked (o descontar 1 si tiene cantidad > 1)
    const catalogVehicle = vehicles.find((v) => v.id === sale.vehiculoId);
    if (catalogVehicle) {
      const stockActual = Math.max(1, catalogVehicle.cantidad || 1);
      if (stockActual > 1) {
        await saveVehicle({
          ...catalogVehicle,
          cantidad: stockActual - 1,
          estado: 'disponible',
          reserva: undefined,
        });
      } else {
        await saveVehicle({
          ...catalogVehicle,
          cantidad: 1,
          estado: 'vendido',
          operacionId: sale.id,
          reserva: undefined,
        });
      }
    }

    // Add trade-in vehicle to stock if checked
    if (addPermutaToStock && sale.permuta?.descripcion) {
      const now = new Date().toISOString();
      await saveVehicle({
        id: sale.permuta.vehiculoStockId || `veh-permuta-${Date.now()}`,
        nombre: sale.permuta.descripcion,
        modelo: sale.permuta.descripcion,
        anio: new Date().getFullYear(),
        kilometraje: '',
        detalles: `Tomado en permuta (venta de contado) a ${sale.clienteNombre}. Ajustar precio de venta.`,
        fotos: [],
        costo: sale.permuta.valorToma,
        precioContado: sale.permuta.valorToma,
        estado: 'disponible',
        createdAt: now,
        updatedAt: now,
      });
    }

    if (emitReceipt && reciboNumero) {
      return {
        reciboNumero,
        fechaEmision: new Date().toISOString(),
        clienteNombre: finalSale.clienteNombre,
        clienteDni: finalSale.clienteDni || '—',
        clienteTelefono: finalSale.clienteTelefono || '',
        vehiculoNombre: finalSale.vehiculoNombre,
        concepto: 'Venta de Contado (100% Abonada)',
        montoAbonado: finalSale.precioVenta,
        metodoPago: (finalSale.metodoPago === 'Permuta + Efectivo'
          ? 'Efectivo'
          : finalSale.metodoPago) as PaymentMethod,
        saldoPendienteActualizado: 0,
        proximoVencimiento: null,
      };
    }

    return null;
  };

  if (isPublicRoute) {
    return (
      <PublicCatalogView
        onNavigateStaff={() => {
          window.history.pushState({}, '', '/');
          setIsPublicRoute(false);
        }}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center text-sm text-[#A1A1AA]">
        Cargando Layus Motors...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen onDemoLogin={handleDemoLogin} />;
  }

  const dashboardMetrics = computeDashboardMetrics(operations, vehicles, cashSales);
  const alertCount =
    dashboardMetrics.alertasVencidas.length + dashboardMetrics.alertasProximas.length;

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={handleLogout}
      onResetDemo={handleResetDemo}
      alertCount={alertCount}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          operations={operations}
          vehicles={vehicles}
          cashSales={cashSales}
          onSelectOperation={(opId) => {
            const target = operations.find((o) => o.id === opId);
            if (isLoanOperation(target)) {
              setSelectedLoanId(opId);
              setActiveTab('prestamos');
            } else {
              setSelectedOperationId(opId);
              setActiveTab('clientes');
            }
          }}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />
      )}

      {activeTab === 'contado' && (
        <CashSalesView
          sales={cashSales}
          vehicles={vehicles}
          onCreateCashSale={handleCreateCashSale}
          onDeleteCashSale={deleteCashSale}
        />
      )}

      {activeTab === 'catalogo' && (
        <CatalogView
          vehicles={vehicles}
          onSaveVehicle={saveVehicle}
          onDeleteVehicle={deleteVehicle}
          onQuoteVehicle={(v) => {
            setQuoteVehicle(v);
            setActiveTab('cotizador');
          }}
          onSellVehicle={(v) => {
            setPrefillSale({ vehicle: v });
            setActiveTab('clientes');
          }}
          onViewOperation={(opId) => {
            setSelectedOperationId(opId);
            setActiveTab('clientes');
          }}
        />
      )}

      {activeTab === 'clientes' && (
        <ClientsView
          operations={operations}
          vehicles={vehicles}
          selectedOperationId={selectedOperationId}
          onSelectOperation={setSelectedOperationId}
          prefillSale={prefillSale}
          onClearPrefillSale={() => setPrefillSale(null)}
          onCreateOperation={handleCreateOperation}
          onApprovePayment={handleApprovePayment}
          onUpdateNotes={handleUpdateNotes}
          onUpdateCost={handleUpdateCost}
          onUpdateOperation={handleEditOperation}
          onDeleteOperation={handleDeleteOperation}
        />
      )}

      {activeTab === 'prestamos' && (
        <LoansView
          allOperations={operations}
          selectedLoanId={selectedLoanId}
          onSelectLoan={setSelectedLoanId}
          onCreateLoan={async (op) => {
            await handleCreateOperation(op, false, 'Efectivo');
          }}
          onApprovePayment={handleApprovePayment}
          onUpdateOperation={handleEditOperation}
          onDeleteOperation={handleDeleteOperation}
        />
      )}

      {activeTab === 'cotizador' && (
        <QuoterView
          vehicles={vehicles}
          preselectedVehicle={quoteVehicle}
          onConvertToSale={(prefill) => {
            setPrefillSale(prefill);
            setActiveTab('clientes');
          }}
        />
      )}
    </Layout>
  );
}

export default App;
