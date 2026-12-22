import React from 'react';
import {
  LayoutDashboard,
  Bike,
  Banknote,
  Users,
  HandCoins,
  Calculator,
  LogOut,
  RotateCcw,
  Wifi,
  HardDrive,
} from 'lucide-react';
import { AppTab } from '../types';
import { isFirebaseConfigured } from '../config/firebase';

interface LayoutProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onLogout: () => void;
  onResetDemo?: () => void;
  alertCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: React.ElementType }> = [
  { id: 'dashboard', label: 'Tablero', icon: LayoutDashboard },
  { id: 'catalogo', label: 'Catálogo', icon: Bike },
  { id: 'contado', label: 'Contado', icon: Banknote },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'prestamos', label: 'Préstamos', icon: HandCoins },
  { id: 'cotizador', label: 'Cotizador', icon: Calculator },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  onLogout,
  onResetDemo,
  alertCount,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-zinc-900 flex flex-col pb-20 md:pb-0">
      {/* Top Header - Sleek Black bar so transparent PNG logo pops without white box */}
      <header className="sticky top-0 z-30 bg-[#0A0A0B] border-b border-zinc-800 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3.5 shrink-0">
            <img
              src="/assets/logo.png"
              alt="Layus Motors"
              className="h-14 sm:h-16 w-auto object-contain drop-shadow-[0_0_6px_rgba(255,255,255,0.35)]"
            />
            <div className="hidden lg:block whitespace-nowrap border-l border-zinc-800 pl-3.5">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight text-white">
                  LAYUS MOTORS
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#DC2626]/20 text-[#EF4444] border border-[#DC2626]/30">
                  CRM & Stock
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Termas de Río Hondo, Sgo. del Estero
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-[#18181B] border border-zinc-800 p-1 rounded-xl">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#DC2626] text-white shadow-sm shadow-[#DC2626]/25'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.id === 'dashboard' && alertCount > 0 && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-white text-[#DC2626]'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {alertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap ${
                isFirebaseConfigured
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-[#18181B] text-zinc-400 border-zinc-800'
              }`}
              title={
                isFirebaseConfigured
                  ? 'Sincronizado en tiempo real con Cloud Firestore'
                  : 'Almacenamiento local del navegador (sin .env Firebase)'
              }
            >
              {isFirebaseConfigured ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Firestore</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Modo Local</span>
                </>
              )}
            </div>

            {onResetDemo && (
              <button
                onClick={onResetDemo}
                title="Restaurar datos de prueba iniciales"
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181B] border border-transparent hover:border-zinc-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onLogout}
              title="Cerrar sesión"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-[#18181B] border border-zinc-800 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-zinc-200 px-2 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`relative flex flex-col items-center gap-1 px-1.5 py-1.5 rounded-xl text-[10px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-[#DC2626]' : 'text-zinc-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.id === 'dashboard' && alertCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 px-1 min-w-[16px] h-4 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {alertCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
