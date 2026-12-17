import React from 'react';
import { LogOut, RotateCcw, ShieldCheck, Smartphone } from 'lucide-react';
import { QuickBiteProvider, useQuickBite } from './context/QuickBiteContext';
import LoginScreen from './components/LoginScreen';
import StudentApp from './components/StudentApp';
import StaffDashboard from './components/StaffDashboard';
import { QuickBiteLogo } from './components/FoodVisual';

function QuickBiteShell() {
  const { state, backendMode, switchView, logout, resetDemoData } = useQuickBite();

  if (!state.currentUser) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1F242B]">
      {/* Top Demo & Role Switcher Bar */}
      <div className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <QuickBiteLogo compact />
            <span className="hidden sm:inline text-sm font-extrabold tracking-tight">
              Quick<span className="text-orange-600">Bite</span>
            </span>
            <span
              className={`hidden md:inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                backendMode === 'netlify-blobs'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {backendMode === 'netlify-blobs' ? 'Live Cloud Sync' : 'Local Demo'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Switch between Student & Staff views seamlessly */}
            <div className="flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchView('student')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  state.activeView === 'student'
                    ? 'bg-white text-orange-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Student</span>
              </button>
              <button
                type="button"
                onClick={() => switchView('staff')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  state.activeView === 'staff'
                    ? 'bg-white text-orange-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Staff</span>
              </button>
            </div>

            <button
              type="button"
              onClick={resetDemoData}
              title="Reset demo data"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={logout}
              title="Back to Login"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {state.activeView === 'staff' ? <StaffDashboard /> : <StudentApp />}
    </div>
  );
}

export default function App() {
  return (
    <QuickBiteProvider>
      <QuickBiteShell />
    </QuickBiteProvider>
  );
}
