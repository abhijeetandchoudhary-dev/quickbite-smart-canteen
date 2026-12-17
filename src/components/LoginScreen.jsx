import React, { useState } from 'react';
import { ArrowRight, Clock, ShieldCheck, Sparkles, UserCheck, Users } from 'lucide-react';
import { useQuickBite } from '../context/QuickBiteContext';
import { DEMO_ACCOUNTS } from '../data/initialData';
import { QuickBiteLogo } from './FoodVisual';

export default function LoginScreen() {
  const { login, quickDemoLogin } = useQuickBite();
  const [mode, setMode] = useState('student'); // 'student' | 'timepass' | 'staff'
  const [identifier, setIdentifier] = useState(DEMO_ACCOUNTS.student.usn);
  const [password, setPassword] = useState(DEMO_ACCOUNTS.student.password);
  const [error, setError] = useState('');

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'student') {
      setIdentifier(DEMO_ACCOUNTS.student.usn);
      setPassword(DEMO_ACCOUNTS.student.password);
    } else if (nextMode === 'timepass') {
      setIdentifier(DEMO_ACCOUNTS.timepass.usn);
      setPassword(DEMO_ACCOUNTS.timepass.password);
    } else {
      setIdentifier(DEMO_ACCOUNTS.staff.username);
      setPassword(DEMO_ACCOUNTS.staff.password);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = login({ mode, identifier, password });
    if (!res.ok) setError(res.error);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="inline-flex justify-center">
            <QuickBiteLogo />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-600">
            "Other apps move the queue online.{' '}
            <span className="font-semibold text-orange-600">QuickBite prevents the rush from forming.</span>"
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/50">
          {/* Role Selector */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5 mb-5">
            <button
              type="button"
              onClick={() => handleModeChange('student')}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                mode === 'student'
                  ? 'bg-white text-orange-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('timepass')}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                mode === 'timepass'
                  ? 'bg-white text-orange-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Time-Pass
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('staff')}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                mode === 'staff'
                  ? 'bg-white text-orange-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Staff / Kitchen
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                {mode === 'staff' ? 'Staff Username' : 'University Seat Number (USN)'}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={mode === 'staff' ? 'staff' : '1EW23IS001'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="demo123"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-orange-600/25 transition hover:bg-orange-700 active:scale-[0.99]"
            >
              Sign In to QuickBite
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* One-click Demo Logins */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Instant Demo Access (Simulated Auth)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                <Sparkles className="h-3 w-3" /> Demo Mode
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => quickDemoLogin('student')}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition hover:border-orange-300 hover:bg-orange-50/60"
              >
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-4 w-4 text-orange-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Demo Student Login</div>
                    <div className="text-[11px] text-slate-500">USN: 1EW23IS001 · Pass: demo123</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-orange-600">Enter →</span>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin('timepass')}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition hover:border-orange-300 hover:bg-orange-50/60"
              >
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-amber-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Demo Time-Pass Student</div>
                    <div className="text-[11px] text-slate-500">No purchase · Hangout & seat check</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-orange-600">Enter →</span>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin('staff')}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition hover:border-orange-300 hover:bg-orange-50/60"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Demo Staff / Kitchen Dashboard</div>
                    <div className="text-[11px] text-slate-500">User: staff · Pass: demo123</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-orange-600">Enter →</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Clock className="h-3.5 w-3.5" />
          <span>LocalStorage-backed prototype · Simulated USN & UPI verification</span>
        </div>
      </div>
    </div>
  );
}
