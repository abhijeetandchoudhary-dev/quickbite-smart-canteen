import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  Flame,
  Home,
  Minus,
  Package,
  Plus,
  QrCode,
  Receipt,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  User,
  Utensils,
  Wallet,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useQuickBite } from '../context/QuickBiteContext';
import { CrowdBadge, FoodVisual } from './FoodVisual';

const TRACKING_STAGES = ['Placed', 'Preparing', 'Ready', 'Collected'];

export default function StudentApp() {
  const {
    state,
    computedSlots,
    metrics,
    addToCart,
    updateCartQty,
    removeFromCart,
    setOrderType,
    setSelectedSlot,
    createOrder,
    setLastCreatedOrderId,
  } = useQuickBite();

  const isTimePassUser = state.currentUser?.role === 'timepass';
  const [activeTab, setActiveTab] = useState(isTimePassUser ? 'timepass' : 'home');
  const [checkoutStep, setCheckoutStep] = useState('config'); // 'config' | 'payment'
  const [paymentMethod, setPaymentMethod] = useState('upi'); // 'upi' | 'counter'
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState(state.lastCreatedOrderId || null);

  // Sync if user logs in as Time-Pass
  useEffect(() => {
    if (state.currentUser?.role === 'timepass') {
      setActiveTab('timepass');
    }
  }, [state.currentUser?.role]);

  // If dining seats become full while Dine-in is selected, recommend Takeaway automatically
  useEffect(() => {
    if (metrics.availableDiningSeats <= 0 && state.cart.orderType === 'dine-in') {
      setOrderType('takeaway');
    }
  }, [metrics.availableDiningSeats, state.cart.orderType]);

  // Keep selected slot valid if current one becomes full/disabled
  useEffect(() => {
    const current = computedSlots.find((s) => s.id === state.cart.selectedSlotId);
    if (!current || current.isFull) {
      const firstOpen = computedSlots.find((s) => !s.isFull);
      if (firstOpen && firstOpen.id !== state.cart.selectedSlotId) {
        setSelectedSlot(firstOpen.id);
      }
    }
  }, [computedSlots, state.cart.selectedSlotId]);

  const cartDetails = useMemo(() => {
    return state.cart.items
      .map((ci) => {
        const menu = state.menuItems.find((m) => m.id === ci.itemId);
        if (!menu) return null;
        return { ...menu, quantity: ci.quantity, lineTotal: menu.price * ci.quantity };
      })
      .filter(Boolean);
  }, [state.cart.items, state.menuItems]);

  const cartCount = useMemo(
    () => cartDetails.reduce((sum, item) => sum + item.quantity, 0),
    [cartDetails]
  );

  const cartSubtotal = useMemo(
    () => cartDetails.reduce((sum, item) => sum + item.lineTotal, 0),
    [cartDetails]
  );

  const selectedSlotObj = computedSlots.find((s) => s.id === state.cart.selectedSlotId);

  // Orders relevant to this student (their own orders first, plus sample orders so demo tracking is immediately testable)
  const myOrders = useMemo(() => {
    const usn = state.currentUser?.usn;
    const own = state.orders.filter((o) => o.customerUsn === usn);
    const others = state.orders.filter((o) => o.customerUsn !== usn);
    return [...own, ...others];
  }, [state.orders, state.currentUser?.usn]);

  const trackedOrder =
    myOrders.find((o) => o.id === (selectedOrderId || state.lastCreatedOrderId)) || myOrders[0];

  const handleConfirmPayment = () => {
    setCheckoutError('');
    if (cartDetails.length === 0) {
      setCheckoutError('Your cart is empty.');
      return;
    }
    if (!selectedSlotObj || selectedSlotObj.isFull) {
      setCheckoutError('Selected slot is full or unavailable. Please pick an open slot.');
      setCheckoutStep('config');
      return;
    }
    if (state.cart.orderType === 'dine-in' && metrics.availableDiningSeats <= 0) {
      setCheckoutError('Dining seats are full. Please select Takeaway.');
      setCheckoutStep('config');
      return;
    }

    const submitOrder = () => {
      const res = createOrder({
        itemsInput: state.cart.items,
        orderType: state.cart.orderType,
        slotId: state.cart.selectedSlotId,
        paymentMethod,
        customerUsn: state.currentUser?.usn || '1EW23IS001',
        customerName: state.currentUser?.name || 'Student',
        source: 'online',
        clearCartOnSuccess: true,
      });

      setIsProcessingPayment(false);
      if (!res.ok) {
        setCheckoutError(res.error);
        return;
      }
      setSelectedOrderId(res.order.id);
      setLastCreatedOrderId(res.order.id);
      setCheckoutStep('config');
      setActiveTab('track');
    };

    if (paymentMethod === 'upi') {
      setIsProcessingPayment(true);
      setTimeout(submitOrder, 450);
    } else {
      submitOrder();
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-md flex-col bg-[#F8F7F4] pb-24 shadow-x sm:my-4 sm:min-h-[calc(100vh-88px)] sm:rounded-3xl sm:border sm:border-slate-200/80 sm:shadow-xl">
      {/* Mobile Header */}
      <header className="sticky top-14 z-20 flex items-center justify-between border-b border-slate-200/70 bg-white/95 px-4 py-3 backdrop-blur sm:top-0 sm:rounded-t-3xl">
        <div>
          <div className="text-xs font-semibold text-slate-400">
            {state.currentUser?.usn || '1EW23IS001'}
          </div>
          <div className="text-sm font-bold text-[#1F242B]">
            Hi, {state.currentUser?.name || 'Student'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {metrics.peakMode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white">
              <Flame className="h-3 w-3" /> PEAK MODE
            </span>
          )}
          <CrowdBadge level={metrics.crowdLevel} color={metrics.crowdColor} size="sm" />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 space-y-4 p-4">
        {/* ==================== HOME TAB ==================== */}
        {activeTab === 'home' && (
          <>
            {/* Welcome & Rush Prevention Banner */}
            <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-4 text-white shadow-md shadow-orange-500/20">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                    <Sparkles className="h-3 w-3" /> Beat the Break Rush
                  </span>
                  <h2 className="mt-2 text-lg font-extrabold leading-snug">
                    Order ahead. Skip the queue.
                  </h2>
                  <p className="mt-1 text-xs text-orange-100">
                    Pick a 5-min slot & walk up only when your QR token is Ready.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('menu')}
                className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-orange-600 shadow-sm transition hover:bg-orange-50"
              >
                Browse Menu
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Peak Mode & Kitchen Slow Alerts */}
            {metrics.peakMode && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-red-800">
                <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                <div className="text-xs">
                  <div className="font-bold">Peak Mode Active — Dining Reserved</div>
                  <p className="mt-0.5 text-red-700">
                    Dining hall seats are prioritized for food orders. Non-ordering students must use
                    the Hangout Zone.
                  </p>
                </div>
              </div>
            )}

            {state.kitchenSettings.kitchenSlow && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div className="text-xs">
                  <div className="font-bold">Kitchen Slow Mode Active</div>
                  <p className="mt-0.5 text-amber-800">
                    Slot capacities are temporarily halved to prevent counter crowding.
                  </p>
                </div>
              </div>
            )}

            {/* Live Canteen Metrics Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Dining Seats</span>
                  <Armchair className="h-4 w-4 text-orange-500" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-[#1F242B]">
                  {metrics.availableDiningSeats}
                  <span className="text-xs font-semibold text-slate-400">
                    {' '}
                    / {metrics.totalSeats}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-slate-500">
                  {metrics.availableDiningSeats === 0
                    ? 'Full — Takeaway advised'
                    : metrics.peakMode
                    ? 'Reserved for food orders'
                    : 'Open for dining'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Kitchen Wait</span>
                  <Clock className="h-4 w-4 text-orange-500" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-[#1F242B]">
                  ~{metrics.estimatedWaitMins}
                  <span className="text-xs font-semibold text-slate-400"> min</span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-slate-500">
                  {metrics.activeQueueCount} active orders in queue
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Hangout Zone</span>
                  <Coffee className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-[#1F242B]">
                  {metrics.availableHangoutSeats}
                  <span className="text-xs font-semibold text-slate-400">
                    {' '}
                    / {metrics.hangoutTotal}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-emerald-700">
                  {metrics.availableHangoutSeats > 0 ? 'Seats open for chill' : 'Hangout full'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Open Slots</span>
                  <CheckCircle2 className="h-4 w-4 text-orange-500" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-[#1F242B]">
                  {metrics.activeSlotsCount}
                  <span className="text-xs font-semibold text-slate-400">
                    {' '}
                    / {computedSlots.length}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-slate-500">
                  5-min pickup windows
                </div>
              </div>
            </div>

            {/* Active Ready Alert on Home if user has a ready order */}
            {metrics.readyOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('track')}
                className="flex w-full items-center justify-between rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-left"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-emerald-900">
                      {metrics.readyOrders.length} Ready Order(s) at Counter
                    </div>
                    <div className="text-[11px] text-emerald-700">
                      Tap to view QR token & order tracking
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-emerald-700" />
              </button>
            )}

            {/* Featured Items */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1F242B]">Popular Today</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  Full Menu →
                </button>
              </div>
              <div className="space-y-2.5">
                {state.menuItems
                  .filter((m) => m.featured)
                  .map((item) => {
                    const inCart = state.cart.items.find((c) => c.itemId === item.id);
                    const unavailable = item.soldOut || item.stock <= 0;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm ${
                          unavailable ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FoodVisual item={item} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#1F242B] truncate">
                              {item.name}
                            </div>
                            <div className="text-xs font-semibold text-orange-600">₹{item.price}</div>
                          </div>
                        </div>
                        {unavailable ? (
                          <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600">
                            Sold Out
                          </span>
                        ) : inCart ? (
                          <div className="flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, -1)}
                              className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-orange-600 shadow-sm"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold text-orange-700">
                              {inCart.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, 1)}
                              disabled={inCart.quantity >= item.stock}
                              className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-600 text-white disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(item.id)}
                            className="rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-700"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </>
        )}

        {/* ==================== MENU TAB ==================== */}
        {activeTab === 'menu' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#1F242B]">Canteen Menu</h2>
                <p className="text-xs text-slate-500">Live kitchen stock · Freshly prepared</p>
              </div>
              {cartCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutStep('config');
                    setActiveTab('cart');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3 py-2 text-xs font-bold text-white shadow-sm"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  {cartCount} · ₹{cartSubtotal}
                </button>
              )}
            </div>

            <div className="space-y-3">
              {state.menuItems.map((item) => {
                const inCart = state.cart.items.find((c) => c.itemId === item.id);
                const unavailable = item.soldOut || item.stock <= 0;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition ${
                      unavailable ? 'bg-slate-50 opacity-65' : ''
                    }`}
                  >
                    <div className="flex gap-3.5">
                      <FoodVisual item={item} />
                      <div className="flex flex-1 flex-col justify-between min-w-0">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold text-[#1F242B]">{item.name}</h3>
                            <span className="text-base font-extrabold text-orange-600">
                              ₹{item.price}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                            {item.description}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          {unavailable ? (
                            <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                              Sold Out
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Available ({item.stock} left)
                            </span>
                          )}

                          {unavailable ? (
                            <button
                              type="button"
                              disabled
                              className="cursor-not-allowed rounded-xl bg-slate-200 px-3.5 py-2 text-xs font-bold text-slate-500"
                            >
                              Unavailable
                            </button>
                          ) : inCart ? (
                            <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-2 py-1">
                              <button
                                type="button"
                                aria-label={`Decrease ${item.name}`}
                                onClick={() => updateCartQty(item.id, -1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-orange-600 shadow-sm"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-sm font-bold text-orange-700">
                                {inCart.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase ${item.name}`}
                                onClick={() => updateCartQty(item.id, 1)}
                                disabled={inCart.quantity >= item.stock}
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-600 text-white disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addToCart(item.id)}
                              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-700 active:scale-95"
                            >
                              Add to Cart
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCheckoutStep('config');
                  setActiveTab('cart');
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-[#1F242B] px-4 py-3.5 text-white shadow-lg"
              >
                <div className="text-left">
                  <div className="text-xs text-slate-300">{cartCount} item(s) in cart</div>
                  <div className="text-base font-extrabold">₹{cartSubtotal}</div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold">
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            )}
          </>
        )}

        {/* ==================== CART & CHECKOUT TAB ==================== */}
        {activeTab === 'cart' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1F242B]">
                {checkoutStep === 'payment' ? 'Simulated Payment' : 'Cart & Slot Selection'}
              </h2>
              {checkoutStep === 'payment' && (
                <button
                  type="button"
                  onClick={() => setCheckoutStep('config')}
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  ← Edit Slot/Cart
                </button>
              )}
            </div>

            {cartDetails.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
                <div className="mt-3 text-sm font-bold text-slate-700">Your cart is empty</div>
                <p className="mt-1 text-xs text-slate-500">
                  Add items from the menu to reserve a 5-minute collection slot.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  className="mt-4 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white"
                >
                  Browse Menu
                </button>
              </div>
            ) : checkoutStep === 'config' ? (
              <div className="space-y-4">
                {/* Cart items */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm space-y-3">
                  {cartDetails.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1F242B]">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          ₹{item.price} × {item.quantity} ={' '}
                          <span className="font-bold text-slate-800">₹{item.lineTotal}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, 1)}
                            disabled={item.quantity >= item.stock}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-600 text-white disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeFromCart(item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm font-extrabold">
                    <span>Subtotal</span>
                    <span className="text-orange-600">₹{cartSubtotal}</span>
                  </div>
                </div>

                {/* Order Type: Dine-in vs Takeaway */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Order Type
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {metrics.availableDiningSeats} dining seats open
                    </span>
                  </div>

                  {metrics.availableDiningSeats <= 0 && (
                    <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                      <div>
                        <span className="font-bold">Dining seats are full!</span> We strongly
                        recommend <span className="font-bold">Takeaway</span> (takeaway does not
                        require a dining seat).
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={metrics.availableDiningSeats <= 0}
                      onClick={() => setOrderType('dine-in')}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition ${
                        metrics.availableDiningSeats <= 0
                          ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                          : state.cart.orderType === 'dine-in'
                          ? 'border-orange-500 bg-orange-50 text-orange-700 ring-2 ring-orange-500/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Utensils className="h-5 w-5" />
                      <span className="text-xs font-bold">Dine-in</span>
                      <span className="text-[10px]">
                        {metrics.availableDiningSeats <= 0 ? 'Seats Full' : 'Uses 1 seat'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOrderType('takeaway')}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition ${
                        state.cart.orderType === 'takeaway'
                          ? 'border-orange-500 bg-orange-50 text-orange-700 ring-2 ring-orange-500/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Package className="h-5 w-5" />
                      <span className="text-xs font-bold">Takeaway</span>
                      <span className="text-[10px] text-emerald-700 font-semibold">
                        No seat needed
                      </span>
                    </button>
                  </div>
                </div>

                {/* 5-Minute Collection Slots */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      5-Minute Collection Slot
                    </span>
                    {state.kitchenSettings.kitchenSlow && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Kitchen Slow · 50% Cap
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {computedSlots.map((slot) => {
                      const selected = state.cart.selectedSlotId === slot.id && !slot.isFull;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={slot.isFull}
                          onClick={() => setSelectedSlot(slot.id)}
                          className={`rounded-xl border p-2.5 text-left transition ${
                            slot.isFull
                              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                              : selected
                              ? 'border-orange-500 bg-orange-50 text-orange-800 ring-2 ring-orange-500/20'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-orange-300'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{slot.label}</div>
                          <div className="mt-1 flex items-center justify-between text-[11px]">
                            {!slot.enabled ? (
                              <span className="font-semibold text-red-500">Disabled</span>
                            ) : slot.remaining <= 0 ? (
                              <span className="font-bold text-red-600">Full (0 left)</span>
                            ) : (
                              <span className="font-semibold text-emerald-700">
                                {slot.remaining} / {slot.effectiveCapacity} left
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {checkoutError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!selectedSlotObj || selectedSlotObj.isFull}
                  onClick={() => {
                    setCheckoutError('');
                    setCheckoutStep('payment');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-orange-600/25 transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                >
                  Continue to Payment (₹{cartSubtotal})
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              /* ==================== PAYMENT STEP ==================== */
              <div className="space-y-4">
                {/* Summary */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-400">
                      Order Summary
                    </span>
                    <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
                      {state.cart.orderType === 'dine-in' ? 'Dine-in' : 'Takeaway'} ·{' '}
                      {selectedSlotObj?.label}
                    </span>
                  </div>
                  {cartDetails.map((item) => (
                    <div key={item.id} className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700">
                        {item.name} × {item.quantity}
                      </span>
                      <span className="font-bold text-slate-900">₹{item.lineTotal}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-extrabold">
                    <span>Total Payable</span>
                    <span className="text-orange-600">₹{cartSubtotal}</span>
                  </div>
                </div>

                {/* Payment Options */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Payment Option
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Simulated Demo
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      paymentMethod === 'upi'
                        ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-500/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-orange-600" />
                      <div>
                        <div className="text-sm font-bold text-[#1F242B]">UPI (Demo)</div>
                        <div className="text-[11px] text-slate-500">
                          Simulated instant verification · Enters kitchen immediately
                        </div>
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border-4 ${
                        paymentMethod === 'upi' ? 'border-orange-600 bg-white' : 'border-slate-300'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('counter')}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      paymentMethod === 'counter'
                        ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-500/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Wallet className="h-5 w-5 text-amber-600" />
                      <div>
                        <div className="text-sm font-bold text-[#1F242B]">Pay at Counter</div>
                        <div className="text-[11px] text-slate-500">
                          Marked Awaiting Payment · Sent to kitchen after staff confirms cash/UPI
                        </div>
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border-4 ${
                        paymentMethod === 'counter'
                          ? 'border-orange-600 bg-white'
                          : 'border-slate-300'
                      }`}
                    />
                  </button>

                  <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                    Demo Notice: No real payment gateway is connected. Transactions are simulated
                    locally for hackathon demonstration.
                  </div>
                </div>

                {checkoutError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isProcessingPayment}
                  onClick={handleConfirmPayment}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-orange-600/25 transition hover:bg-orange-700 disabled:opacity-70"
                >
                  {isProcessingPayment
                    ? 'Verifying Simulated UPI...'
                    : paymentMethod === 'upi'
                    ? `Confirm Simulated UPI Payment (₹${cartSubtotal})`
                    : `Place Order — Pay ₹${cartSubtotal} at Counter`}
                </button>
              </div>
            )}
          </>
        )}

        {/* ==================== TRACK & QR TOKEN TAB ==================== */}
        {activeTab === 'track' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1F242B]">Order & QR Token</h2>
              <span className="text-xs font-semibold text-slate-500">Live Sync</span>
            </div>

            {/* Order switcher if multiple orders exist */}
            {myOrders.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {myOrders.slice(0, 8).map((o) => {
                  const active = trackedOrder?.id === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSelectedOrderId(o.id)}
                      className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-orange-500 bg-orange-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {o.token} · {o.status}
                    </button>
                  );
                })}
              </div>
            )}

            {!trackedOrder ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <QrCode className="mx-auto h-10 w-10 text-slate-300" />
                <div className="mt-3 text-sm font-bold text-slate-700">No active orders yet</div>
                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  className="mt-4 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white"
                >
                  Order Food
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Ready Banner */}
                {trackedOrder.status === 'Ready' && (
                  <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-600 p-4 text-white shadow-md">
                    <CheckCircle2 className="h-6 w-6 shrink-0" />
                    <div className="text-sm font-bold">
                      Your food is ready! Please collect it from the counter.
                    </div>
                  </div>
                )}

                {/* Awaiting Counter Payment Banner */}
                {trackedOrder.paymentStatus !== 'Paid' && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-900">
                    <Wallet className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-bold">Awaiting Counter Payment</div>
                      <p className="mt-0.5">
                        This order is NOT in the kitchen queue yet. Pay ₹{trackedOrder.totalAmount}{' '}
                        at the counter so staff can send it to the kitchen.
                      </p>
                    </div>
                  </div>
                )}

                {/* QR Confirmation Card */}
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 text-center shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Order {trackedOrder.id}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        trackedOrder.paymentStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {trackedOrder.paymentStatus}
                    </span>
                  </div>

                  <div className="mt-2 text-3xl font-black tracking-tight text-orange-600">
                    {trackedOrder.token}
                  </div>
                  <div className="text-xs font-semibold text-slate-500">
                    Slot {trackedOrder.slotLabel} ·{' '}
                    {trackedOrder.orderType === 'dine-in' ? 'Dine-in' : 'Takeaway'}
                  </div>

                  <div className="relative mx-auto my-4 inline-flex rounded-2xl border border-slate-200 bg-white p-3 shadow-inner">
                    <QRCodeSVG
                      value={trackedOrder.qrCode}
                      size={148}
                      bgColor="#FFFFFF"
                      fgColor={trackedOrder.status === 'Collected' ? '#94A3B8' : '#1F242B'}
                    />
                    {trackedOrder.status === 'Collected' && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/85 backdrop-blur-[1px]">
                        <span className="rounded-xl border-2 border-red-600 bg-red-50 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-red-700">
                          Collected · Token Used
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-600 break-all">
                    {trackedOrder.qrCode}
                  </div>
                </div>

                {/* 4-Stage Progress Bar */}
                {trackedOrder.paymentStatus === 'Paid' && (
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                    <div className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">
                      Live Preparation Progress
                    </div>
                    <div className="space-y-3">
                      {TRACKING_STAGES.map((stage, idx) => {
                        const currentIdx = TRACKING_STAGES.indexOf(trackedOrder.status);
                        const done = idx <= currentIdx;
                        const active = idx === currentIdx;
                        return (
                          <div key={stage} className="flex items-center gap-3">
                            <div
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                done
                                  ? stage === 'Ready' && active
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-orange-600 text-white'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {idx + 1}
                            </div>
                            <div className="flex-1">
                              <div
                                className={`text-sm font-bold ${
                                  done ? 'text-[#1F242B]' : 'text-slate-400'
                                }`}
                              >
                                {stage}
                              </div>
                            </div>
                            {active && (
                              <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-600">
                                Current
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Order Items Breakdown */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">
                    <Receipt className="h-3.5 w-3.5" /> Items
                  </div>
                  {trackedOrder.items.map((it) => (
                    <div key={it.itemId} className="flex justify-between text-xs font-medium">
                      <span>
                        {it.name} × {it.quantity}
                      </span>
                      <span className="font-bold">₹{it.price * it.quantity}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-extrabold">
                    <span>Total</span>
                    <span className="text-orange-600">₹{trackedOrder.totalAmount}</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== TIME-PASS STUDENT TAB ==================== */}
        {activeTab === 'timepass' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Time-Pass Mode
                  </span>
                  <h2 className="mt-1.5 text-lg font-extrabold text-[#1F242B]">
                    Seating & Crowd Monitor
                  </h2>
                  <p className="text-xs text-slate-500">
                    No purchase required. Check live seating rules before heading in.
                  </p>
                </div>
                <CrowdBadge level={metrics.crowdLevel} color={metrics.crowdColor} size="sm" />
              </div>
            </div>

            {/* Peak Mode Rule Enforcement */}
            {metrics.peakMode ? (
              <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-900 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-extrabold text-red-700">
                  <ShieldAlert className="h-5 w-5" />
                  PEAK MODE RESTRICTIONS ENFORCED
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-red-800">
                  General dining hall seats ({metrics.availableDiningSeats} open) are{' '}
                  <span className="font-bold">strictly reserved for students ordering food</span>.
                  Time-pass students cannot occupy dining tables during Peak Mode.
                </p>
                <div className="mt-3 rounded-xl bg-white/90 p-3 border border-red-200">
                  <div className="text-xs font-bold text-emerald-700">
                    Designated Hangout Zone Available
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    Use the Hangout Zone ({metrics.availableHangoutSeats} of {metrics.hangoutTotal}{' '}
                    seats open) or order a snack to unlock Dine-in seating.
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" />
                  Normal Seating Access Open
                </div>
                <p className="mt-1 text-xs text-emerald-800">
                  Peak Mode is off. You may sit in either the Dining Hall or the Hangout Zone.
                </p>
              </div>
            )}

            {/* Availability Cards */}
            <div className="grid grid-cols-1 gap-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">Main Dining Hall</div>
                    <div className="mt-1 text-2xl font-extrabold text-[#1F242B]">
                      {metrics.peakMode ? 0 : metrics.availableDiningSeats}
                      <span className="text-xs font-semibold text-slate-400">
                        {' '}
                        seats for Time-Pass
                      </span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      metrics.peakMode
                        ? 'bg-red-100 text-red-700'
                        : metrics.availableDiningSeats > 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {metrics.peakMode
                      ? 'Reserved (Food Only)'
                      : `${metrics.availableDiningSeats}/${metrics.totalSeats} Open`}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      metrics.peakMode ? 'bg-red-500' : 'bg-orange-500'
                    }`}
                    style={{ width: `${metrics.occupancyPct}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[11px] text-slate-500">
                  Current dining occupancy: {metrics.occupiedSeats}/{metrics.totalSeats} (
                  {metrics.occupancyPct}%)
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">
                      Designated Hangout Zone
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-[#1F242B]">
                      {metrics.availableHangoutSeats}
                      <span className="text-xs font-semibold text-slate-400">
                        {' '}
                        / {metrics.hangoutTotal} open
                      </span>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                    Always Open
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs font-bold text-orange-700 hover:bg-orange-100"
            >
              Want to grab Tea or Masala Dosa? Browse Menu →
            </button>
          </div>
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur sm:rounded-b-3xl">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'menu', label: 'Menu', icon: Utensils },
          { id: 'cart', label: 'Cart', icon: ShoppingCart, badge: cartCount },
          { id: 'track', label: 'Track', icon: QrCode },
          { id: 'timepass', label: 'Time-Pass', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold transition ${
                active ? 'text-orange-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="absolute -top-0.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
