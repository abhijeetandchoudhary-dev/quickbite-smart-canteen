import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Armchair,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  LayoutDashboard,
  Minus,
  Package,
  Plus,
  QrCode,
  Receipt,
  ShieldAlert,
  Sliders,
  Sparkles,
  Store,
  UserPlus,
  Utensils,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useQuickBite } from '../context/QuickBiteContext';
import { CrowdBadge } from './FoodVisual';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'queue', label: 'Kitchen Queue', icon: ChefHat },
  { id: 'walkin', label: 'Walk-in Order', icon: UserPlus },
  { id: 'inventory', label: 'Inventory', icon: Store },
  { id: 'slots', label: 'Slots & Slow Mode', icon: Sliders },
  { id: 'seating', label: 'Seating & Peak Mode', icon: Armchair },
  { id: 'qr', label: 'QR Validator', icon: QrCode },
];

export default function StaffDashboard() {
  const {
    state,
    computedSlots,
    metrics,
    createOrder,
    recordCounterPayment,
    advanceOrderStatus,
    verifyQrToken,
    toggleMenuItemSoldOut,
    adjustMenuStock,
    updateSlotCapacity,
    toggleSlotEnabled,
    toggleKitchenSlow,
    adjustOccupiedSeats,
    adjustHangoutSeats,
    togglePeakMode,
  } = useQuickBite();

  const [section, setSection] = useState('queue'); // Default to Kitchen Queue or Overview; let's check both easily
  const [actionMsg, setActionMsg] = useState(null);

  // Walk-in form state
  const [walkInName, setWalkInName] = useState('');
  const [walkInType, setWalkInType] = useState('takeaway');
  const [walkInSlotId, setWalkInSlotId] = useState(
    computedSlots.find((s) => !s.isFull)?.id || computedSlots[0]?.id || ''
  );
  const [walkInQty, setWalkInQty] = useState({});
  const [walkInResult, setWalkInResult] = useState(null);

  // Seat exact input
  const [seatInput, setSeatInput] = useState(String(metrics.occupiedSeats));

  useEffect(() => {
    setSeatInput(String(metrics.occupiedSeats));
  }, [metrics.occupiedSeats]);

  useEffect(() => {
    const current = computedSlots.find((s) => s.id === walkInSlotId);
    if (!current || current.isFull) {
      const open = computedSlots.find((s) => !s.isFull);
      if (open && open.id !== walkInSlotId) {
        setWalkInSlotId(open.id);
      }
    }
  }, [computedSlots, walkInSlotId]);

  // QR validator state
  const [qrInput, setQrInput] = useState('');
  const [qrResult, setQrResult] = useState(null);

  const showToast = (type, text) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 3500);
  };

  // Group paid orders by collection slot
  const ordersBySlot = useMemo(() => {
    return computedSlots.map((slot) => ({
      slot,
      orders: state.orders.filter((o) => o.paymentStatus === 'Paid' && o.slotId === slot.id),
    }));
  }, [computedSlots, state.orders]);

  const walkInItemsList = useMemo(() => {
    return Object.entries(walkInQty)
      .filter(([, q]) => q > 0)
      .map(([itemId, quantity]) => ({ itemId, quantity }));
  }, [walkInQty]);

  const walkInTotal = useMemo(() => {
    return walkInItemsList.reduce((sum, entry) => {
      const m = state.menuItems.find((x) => x.id === entry.itemId);
      return sum + (m ? m.price * entry.quantity : 0);
    }, 0);
  }, [walkInItemsList, state.menuItems]);

  const handleWalkInSubmit = (e) => {
    e.preventDefault();
    setWalkInResult(null);
    const targetSlot =
      computedSlots.find((s) => s.id === walkInSlotId && !s.isFull)?.id ||
      computedSlots.find((s) => !s.isFull)?.id;

    const res = createOrder({
      itemsInput: walkInItemsList,
      orderType: walkInType,
      slotId: targetSlot,
      paymentMethod: 'walk-in-counter',
      customerUsn: 'WALK-IN',
      customerName: walkInName.trim() || 'Counter Walk-in',
      source: 'walk-in',
      clearCartOnSuccess: false,
    });

    if (!res.ok) {
      setWalkInResult({ ok: false, error: res.error });
      return;
    }

    setWalkInQty({});
    setWalkInName('');
    setWalkInResult({ ok: true, order: res.order });
    showToast('success', `Walk-in token ${res.order.token} added to kitchen queue.`);
  };

  const handleAdvance = (orderId, nextStatus) => {
    const res = advanceOrderStatus(orderId, nextStatus);
    if (!res.ok) {
      showToast('error', res.error);
    } else {
      showToast('success', `Order ${orderId} moved to ${res.nextStatus}.`);
    }
  };

  const handleRecordPayment = (orderId) => {
    const res = recordCounterPayment(orderId);
    if (!res.ok) {
      showToast('error', res.error);
    } else {
      showToast('success', `Payment recorded for ${orderId} — moved to kitchen queue.`);
    }
  };

  const handleVerifyQr = (e) => {
    e.preventDefault();
    const res = verifyQrToken(qrInput);
    setQrResult(res);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-7xl flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white p-4 lg:w-68 lg:border-b-0 lg:border-r">
        <div className="mb-4 flex items-center justify-between lg:block">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-orange-600">
              Staff Operations POS
            </div>
            <div className="text-base font-extrabold text-[#1F242B]">Canteen Control Center</div>
          </div>
          <div className="lg:mt-2">
            <CrowdBadge level={metrics.crowdLevel} color={metrics.crowdColor} size="sm" />
          </div>
        </div>

        {/* Prominent Operational Switches */}
        <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-1">
          <button
            type="button"
            onClick={toggleKitchenSlow}
            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-extrabold transition ${
              state.kitchenSettings.kitchenSlow
                ? 'border-amber-500 bg-amber-500 text-white shadow-md shadow-amber-500/25'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-amber-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              KITCHEN SLOW
            </span>
            <span className="rounded-md bg-black/15 px-1.5 py-0.5 text-[10px]">
              {state.kitchenSettings.kitchenSlow ? 'ON (50%)' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={togglePeakMode}
            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-extrabold transition ${
              metrics.peakMode
                ? 'border-red-600 bg-red-600 text-white shadow-md shadow-red-600/25'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-red-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <Flame className="h-4 w-4" />
              PEAK MODE
            </span>
            <span className="rounded-md bg-black/15 px-1.5 py-0.5 text-[10px]">
              {metrics.peakMode ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:pb-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  active
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === 'queue' && metrics.activeQueueCount + metrics.readyOrders.length > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-orange-100 text-orange-700'
                    }`}
                  >
                    {metrics.activeQueueCount + metrics.readyOrders.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 space-y-5">
        {/* Global Warnings */}
        {state.kitchenSettings.kitchenSlow && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-amber-950">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              <div className="text-xs sm:text-sm">
                <span className="font-extrabold">KITCHEN SLOW ACTIVE:</span> Slot capacities are
                halved for new bookings. Existing confirmed orders remain intact.
              </div>
            </div>
            <button
              type="button"
              onClick={toggleKitchenSlow}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
            >
              Restore Normal Capacity
            </button>
          </div>
        )}

        {metrics.peakMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-red-400 bg-red-50 px-4 py-3 text-red-950">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div className="text-xs sm:text-sm">
                <span className="font-extrabold">PEAK MODE ACTIVE:</span> Dining hall seats are
                reserved for food orders. Time-Pass users are restricted to the Hangout Zone.
              </div>
            </div>
            <button
              type="button"
              onClick={togglePeakMode}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
            >
              Turn Off Peak Mode
            </button>
          </div>
        )}

        {actionMsg && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
              actionMsg.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {actionMsg.text}
          </div>
        )}

        {/* ==================== OVERVIEW ==================== */}
        {section === 'overview' && (
          <div className="space-y-5">
            <h2 className="text-xl font-extrabold text-[#1F242B]">Operations Overview</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Total Paid Orders', val: metrics.paidOrders.length, sub: 'In system' },
                { label: 'Pending (Placed)', val: metrics.placedOrders.length, sub: 'Awaiting prep' },
                { label: 'Preparing', val: metrics.preparingOrders.length, sub: 'In kitchen' },
                { label: 'Ready for Pickup', val: metrics.readyOrders.length, sub: 'At counter' },
                { label: 'Kitchen Workload', val: `${metrics.kitchenWorkloadPct}%`, sub: `~${metrics.estimatedWaitMins}m wait` },
                { label: 'Available Seats', val: `${metrics.availableDiningSeats}/${metrics.totalSeats}`, sub: `${metrics.occupancyPct}% occupied` },
                { label: 'Current Crowd', val: metrics.crowdLevel, sub: metrics.peakMode ? 'Peak Mode ON' : 'Normal Mode' },
                { label: 'Active Open Slots', val: `${metrics.activeSlotsCount}/${computedSlots.length}`, sub: 'Accepting orders' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
                >
                  <div className="text-xs font-semibold text-slate-500">{stat.label}</div>
                  <div className="mt-1.5 text-2xl font-black text-[#1F242B]">{stat.val}</div>
                  <div className="mt-1 text-[11px] text-slate-400">{stat.sub}</div>
                </div>
              ))}
            </div>

            {/* Activity History */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1F242B]">
                <Clock className="h-4 w-4 text-orange-600" /> Live Activity Log
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {state.activityHistory.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-700">{act.message}</span>
                    <span className="text-[11px] text-slate-400 shrink-0 ml-2">
                      {new Date(act.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== KITCHEN QUEUE ==================== */}
        {section === 'queue' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold text-[#1F242B]">
                  Kitchen Order Queue (By Slot)
                </h2>
                <p className="text-xs text-slate-500">
                  Sequence enforced: Placed → Preparing → Ready → Collected. Only paid orders enter
                  the kitchen.
                </p>
              </div>
              <div className="flex gap-2 text-xs font-bold">
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700">
                  Placed: {metrics.placedOrders.length}
                </span>
                <span className="rounded-lg bg-orange-50 px-2.5 py-1 text-orange-700">
                  Preparing: {metrics.preparingOrders.length}
                </span>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  Ready: {metrics.readyOrders.length}
                </span>
              </div>
            </div>

            {/* Unpaid Counter Orders (Outside Kitchen Queue) */}
            {metrics.awaitingPaymentOrders.length > 0 && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4">
                <div className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-amber-900">
                  <Wallet className="h-4 w-4 text-amber-600" />
                  Awaiting Counter Payment ({metrics.awaitingPaymentOrders.length}) — Not in Kitchen
                  Queue Yet
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {metrics.awaitingPaymentOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3"
                    >
                      <div>
                        <div className="text-sm font-extrabold text-[#1F242B]">
                          {order.token} · {order.id}
                        </div>
                        <div className="text-xs text-slate-600">
                          {order.items.map((i) => `${i.name}×${i.quantity}`).join(', ')} ·{' '}
                          <span className="font-bold">₹{order.totalAmount}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Slot {order.slotLabel} · {order.customerName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRecordPayment(order.id)}
                        className="shrink-0 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        Record Payment → Kitchen
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Slot-grouped Queue */}
            <div className="space-y-4">
              {ordersBySlot.map(({ slot, orders }) => {
                if (orders.length === 0) return null;
                return (
                  <div
                    key={slot.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-orange-600" />
                        <span className="text-sm font-extrabold text-[#1F242B]">
                          Slot {slot.label}
                        </span>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                        {slot.allocated} / {slot.effectiveCapacity} booked
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className={`rounded-xl border p-3.5 ${
                            order.status === 'Ready'
                              ? 'border-emerald-300 bg-emerald-50/40'
                              : order.status === 'Collected'
                              ? 'border-slate-200 bg-slate-50 opacity-70'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-base font-black text-orange-600">
                                  {order.token}
                                </span>
                                <span className="text-xs font-bold text-slate-500">{order.id}</span>
                                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                  {order.orderType}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-slate-500">
                                {order.customerName} ({order.customerUsn}) · {order.paymentStatus}
                              </div>
                            </div>

                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                order.status === 'Placed'
                                  ? 'bg-amber-100 text-amber-800'
                                  : order.status === 'Preparing'
                                  ? 'bg-orange-100 text-orange-800'
                                  : order.status === 'Ready'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {order.status}
                            </span>
                          </div>

                          <div className="my-2.5 space-y-1 border-y border-slate-100 py-2">
                            {order.items.map((it) => (
                              <div
                                key={it.itemId}
                                className="flex justify-between text-xs font-semibold text-slate-800"
                              >
                                <span>
                                  {it.name} × {it.quantity}
                                </span>
                                <span>₹{it.price * it.quantity}</span>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-700">
                              Total: ₹{order.totalAmount}
                            </span>

                            {order.status === 'Placed' && (
                              <button
                                type="button"
                                onClick={() => handleAdvance(order.id, 'Preparing')}
                                className="rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-700"
                              >
                                Start Preparing
                              </button>
                            )}
                            {order.status === 'Preparing' && (
                              <button
                                type="button"
                                onClick={() => handleAdvance(order.id, 'Ready')}
                                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                Mark Ready
                              </button>
                            )}
                            {order.status === 'Ready' && (
                              <button
                                type="button"
                                onClick={() => handleAdvance(order.id, 'Collected')}
                                className="rounded-xl bg-[#1F242B] px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                              >
                                Mark Collected
                              </button>
                            )}
                            {order.status === 'Collected' && (
                              <span className="text-xs font-bold text-slate-500">
                                Completed · Token Used
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== WALK-IN ORDER ==================== */}
        {section === 'walkin' && (
          <div className="max-w-2xl space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-[#1F242B]">Walk-in Counter Order</h2>
              <p className="text-xs text-slate-500">
                Record counter payment and add walk-in orders directly into the shared kitchen
                queue.
              </p>
            </div>

            <form
              onSubmit={handleWalkInSubmit}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Guest Name / Note
                  </label>
                  <input
                    type="text"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Counter Guest"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Collection Slot
                  </label>
                  <select
                    value={walkInSlotId}
                    onChange={(e) => setWalkInSlotId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-orange-500"
                  >
                    {computedSlots.map((s) => (
                      <option key={s.id} value={s.id} disabled={s.isFull}>
                        {s.label} ({s.remaining}/{s.effectiveCapacity} left)
                        {s.isFull ? ' — FULL' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-500 mb-2">Order Type</div>
                <div className="flex gap-2">
                  {['takeaway', 'dine-in'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={t === 'dine-in' && metrics.availableDiningSeats <= 0}
                      onClick={() => setWalkInType(t)}
                      className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold capitalize ${
                        walkInType === t
                          ? 'border-orange-500 bg-orange-50 text-orange-700'
                          : 'border-slate-200 text-slate-600'
                      } disabled:opacity-40`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500">Select Items</div>
                {state.menuItems.map((item) => {
                  const q = walkInQty[item.id] || 0;
                  const unavailable = item.soldOut || item.stock <= 0;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between rounded-xl border border-slate-200 p-3 ${
                        unavailable ? 'opacity-50 bg-slate-50' : ''
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-[#1F242B]">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          ₹{item.price} · {unavailable ? 'Sold Out' : `${item.stock} left`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setWalkInQty((p) => ({ ...p, [item.id]: Math.max(0, q - 1) }))
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold">{q}</span>
                        <button
                          type="button"
                          disabled={unavailable || q >= item.stock}
                          onClick={() => setWalkInQty((p) => ({ ...p, [item.id]: q + 1 }))}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-600 text-white disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {walkInResult && (
                <div
                  className={`rounded-xl border p-3 text-xs font-bold ${
                    walkInResult.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {walkInResult.ok
                    ? `Counter Token Generated: ${walkInResult.order.token} (${walkInResult.order.id}) — Added to Kitchen Queue!`
                    : walkInResult.error}
                </div>
              )}

              <button
                type="submit"
                disabled={walkInItemsList.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-700 disabled:bg-slate-300"
              >
                <Receipt className="h-4 w-4" />
                Record Payment (₹{walkInTotal}) & Generate Token
              </button>
            </form>
          </div>
        )}

        {/* ==================== INVENTORY ==================== */}
        {section === 'inventory' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-[#1F242B]">Menu & Stock Inventory</h2>
              <p className="text-xs text-slate-500">
                Changes reflect immediately in the Student menu.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {state.menuItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{item.emoji}</span>
                      <div>
                        <div className="text-sm font-extrabold text-[#1F242B]">{item.name}</div>
                        <div className="text-xs font-semibold text-orange-600">₹{item.price}</div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => adjustMenuStock(item.id, -5)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold hover:bg-slate-50"
                      >
                        -5
                      </button>
                      <span className="text-xs font-bold text-slate-700">
                        Stock: {item.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustMenuStock(item.id, 5)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold hover:bg-slate-50"
                      >
                        +5
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleMenuItemSoldOut(item.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      item.soldOut
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                    }`}
                  >
                    {item.soldOut ? 'Restore Available' : 'Mark Sold Out'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== SLOTS & KITCHEN SLOW ==================== */}
        {section === 'slots' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#1F242B]">
                  Slot Capacity & Kitchen Slow
                </h2>
                <p className="text-xs text-slate-500">
                  Control 5-minute pickup slots. Kitchen Slow automatically halves effective
                  capacity.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleKitchenSlow}
                className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  state.kitchenSettings.kitchenSlow
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {state.kitchenSettings.kitchenSlow
                  ? 'KITCHEN SLOW: ON (Click to Restore)'
                  : 'Activate KITCHEN SLOW'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {computedSlots.map((slot) => (
                <div
                  key={slot.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-[#1F242B]">{slot.label}</span>
                    <button
                      type="button"
                      onClick={() => toggleSlotEnabled(slot.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        slot.enabled
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {slot.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="text-xs text-slate-600">
                    Allocated: <span className="font-bold">{slot.allocated}</span> / Effective Cap:{' '}
                    <span className="font-extrabold text-orange-600">{slot.effectiveCapacity}</span>
                    {state.kitchenSettings.kitchenSlow && (
                      <span className="ml-1 text-[11px] text-amber-700">
                        (Base {slot.baseCapacity})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <span className="text-xs font-semibold text-slate-500">Base Max Cap</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateSlotCapacity(slot.id, slot.baseCapacity - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{slot.baseCapacity}</span>
                      <button
                        type="button"
                        onClick={() => updateSlotCapacity(slot.id, slot.baseCapacity + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== SEATING & PEAK MODE ==================== */}
        {section === 'seating' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#1F242B]">
                  Dining Seating & Peak Mode
                </h2>
                <p className="text-xs text-slate-500">
                  Manually correct dining occupancy and toggle Peak Mode restrictions.
                </p>
              </div>
              <button
                type="button"
                onClick={togglePeakMode}
                className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  metrics.peakMode
                    ? 'bg-red-600 text-white shadow-md'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {metrics.peakMode ? 'PEAK MODE: ON (Click to Turn Off)' : 'Activate PEAK MODE'}
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#1F242B]">Main Dining Hall</span>
                  <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-orange-700">
                    {metrics.occupancyPct}% Full
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] text-slate-500">Total</div>
                    <div className="text-lg font-black">{metrics.totalSeats}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] text-slate-500">Occupied</div>
                    <div className="text-lg font-black text-orange-600">
                      {metrics.occupiedSeats}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] text-slate-500">Available</div>
                    <div className="text-lg font-black text-emerald-600">
                      {metrics.availableDiningSeats}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustOccupiedSeats(-5)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50"
                  >
                    -5
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustOccupiedSeats(-1)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustOccupiedSeats(1)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustOccupiedSeats(5)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50"
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustOccupiedSeats(metrics.totalSeats, true)}
                    className="ml-auto rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-200"
                  >
                    Simulate Full
                  </button>
                </div>

                <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    type="number"
                    min={0}
                    max={metrics.totalSeats}
                    value={seatInput}
                    onChange={(e) => setSeatInput(e.target.value)}
                    className="w-24 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => adjustOccupiedSeats(seatInput, true)}
                    className="rounded-xl bg-[#1F242B] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Set Exact Occupied
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#1F242B]">
                    Designated Hangout Zone
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    {metrics.availableHangoutSeats} Open
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Always kept open for Time-Pass students even when Peak Mode reserves the Main
                  Dining Hall.
                </p>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs font-bold">
                  <span>
                    Occupied: {metrics.hangoutOccupied} / {metrics.hangoutTotal}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adjustHangoutSeats(-2)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1"
                    >
                      -2
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustHangoutSeats(2)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1"
                    >
                      +2
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== QR VALIDATOR ==================== */}
        {section === 'qr' && (
          <div className="max-w-xl space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-[#1F242B]">
                QR Token Validator & Collection
              </h2>
              <p className="text-xs text-slate-500">
                Simulated QR scanner. Ready orders are marked Collected; reused tokens are rejected.
              </p>
            </div>

            <form
              onSubmit={handleVerifyQr}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3"
            >
              <label className="block text-xs font-bold text-slate-500">
                Scan QR Payload / Enter Token (e.g. T-101 or QUICKBITE|QB-1001|T-101|SEED1)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="T-101 or QUICKBITE|..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs font-semibold outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-700"
                >
                  Verify & Collect
                </button>
              </div>

              {/* Quick-fill chips for demo */}
              <div className="pt-1">
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                  Quick-fill existing tokens to test validation / reuse rejection:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {state.orders
                    .filter((o) => o.paymentStatus === 'Paid')
                    .slice(0, 6)
                    .map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setQrInput(o.qrCode)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-orange-300"
                      >
                        {o.token} ({o.status})
                      </button>
                    ))}
                </div>
              </div>
            </form>

            {qrResult && (
              <div
                className={`flex items-start gap-3 rounded-2xl border p-4 ${
                  qrResult.ok
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-red-300 bg-red-50 text-red-900'
                }`}
              >
                {qrResult.ok ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                )}
                <div className="text-xs font-bold">
                  {qrResult.ok ? qrResult.message : qrResult.error}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
