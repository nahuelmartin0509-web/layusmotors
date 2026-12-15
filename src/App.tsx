import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from './config/firebase';
import {
  deleteCashSale,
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
  PaymentMethod,
  PaymentReceipt,
  Vehicle,
} from './types';
import { computeDashboardMetrics, getOperationSummary } from './utils/finance';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { CatalogView } from './components/CatalogView';
import { CashSalesView } from './components/CashSalesView';
import { ClientsView } from './components/ClientsView';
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
    await saveOperation(op);

    // Lock / mark catalog vehicle as Vendido / Financiado
    const catalogVehicle = vehicles.find((v) => v.id === op.vehiculoId);
    if (catalogVehicle) {
      await saveVehicle({
        ...catalogVehicle,
        estado: 'vendido',
        operacionId: op.id,
        clienteId: op.id,
        reserva: undefined,
      });
    }

    // If trade-in (Permuta) was checked to be added to stock, create it as Disponible
    if (op.permuta?.agregadoAlStock && op.permuta.descripcion) {
      const now = new Date().toISOString();
      await saveVehicle({
        id: op.permuta.vehiculoStockId || `veh-permuta-${Date.now()}`,
        nombre: op.permuta.descripcion,
        modelo: op.permuta.descripcion,
        anio: new Date().getFullYear(),
        kilometraje: '',
        detalles: `Tomado en parte de pago (permuta) en operación de ${op.clienteNombre}. Ajustar precio de venta contado.`,
        fotos: [],
        costo: op.permuta.valorToma,
        precioContado: op.permuta.valorToma,
        estado: 'disponible',
        createdAt: now,
        updatedAt: now,
      });
    }

    if (emitInitialReceipt && op.entregaInicial > 0) {
      const reciboNumero = await getNextReceiptNumber();
      const summary = getOperationSummary(op);
      return {
        reciboNumero,
        fechaEmision: new Date().toISOString(),
        clienteNombre: op.clienteNombre,
        clienteDni: op.clienteDni,
        clienteTelefono: op.clienteTelefono,
        vehiculoNombre: op.vehiculoNombre,
        concepto: 'Entrega Inicial / Anticipo',
        montoAbonado: op.entregaInicial,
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
      notas: string;
    }
  ): Promise<PaymentReceipt> => {
    const reciboNumero = await getNextReceiptNumber();
    const updatedCuotas = operation.cuotas.map((c) => {
      if (c.numero !== installmentNumber) return c;
      return {
        ...c,
        estado: params.esAdelantada ? ('adelantada' as const) : ('abonada' as const),
        fechaPagoReal: params.fechaPagoReal,
        metodoPago: params.metodoPago,
        reciboNumero,
        notas: params.notas || c.notas,
      };
    });

    const updatedOp: ClientOperation = {
      ...operation,
      cuotas: updatedCuotas,
    };

    await saveOperation(updatedOp);

    const summary = getOperationSummary(updatedOp);
    const paidCuota = updatedCuotas.find((c) => c.numero === installmentNumber)!;

    return {
      reciboNumero,
      fechaEmision: new Date().toISOString(),
      clienteNombre: updatedOp.clienteNombre,
      clienteDni: updatedOp.clienteDni,
      clienteTelefono: updatedOp.clienteTelefono,
      vehiculoNombre: updatedOp.vehiculoNombre,
      concepto: `Cuota ${installmentNumber}/${updatedOp.cuotas.length}${
        params.esAdelantada ? ' (Adelantada)' : ''
      }`,
      montoAbonado: paidCuota.monto,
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
    await updateOperation(updatedOp);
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

    // Mark catalog vehicle as vendido if linked
    const catalogVehicle = vehicles.find((v) => v.id === sale.vehiculoId);
    if (catalogVehicle) {
      await saveVehicle({
        ...catalogVehicle,
        estado: 'vendido',
        operacionId: sale.id,
        reserva: undefined,
      });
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
            setSelectedOperationId(opId);
            setActiveTab('clientes');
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
