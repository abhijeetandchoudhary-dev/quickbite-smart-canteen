import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_ACCOUNTS, STORAGE_KEY, buildInitialState } from '../data/initialData';
import {
  applyQuickBiteAction,
  getEffectiveSlotCapacity,
  getSlotAllocatedCount,
} from '../utils/quickbiteEngine';

const QuickBiteContext = createContext(null);

export { getEffectiveSlotCapacity, getSlotAllocatedCount };

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.menuItems) || !Array.isArray(parsed.slots)) {
      return buildInitialState();
    }
    return parsed;
  } catch {
    return buildInitialState();
  }
}

export function QuickBiteProvider({ children }) {
  const [state, setState] = useState(loadInitialState);
  const [backendMode, setBackendMode] = useState('checking'); // 'checking' | 'netlify-blobs' | 'local-storage'
  const stateRef = useRef(state);
  stateRef.current = state;
  const inFlightMutationsRef = useRef(0);
  const backendAvailableRef = useRef(false);

  const commitState = (updater) => {
    const next = typeof updater === 'function' ? updater(stateRef.current) : updater;
    stateRef.current = next;
    setState(next);
  };

  const mergeServerState = (serverShared) => {
    if (!serverShared || !Array.isArray(serverShared.menuItems)) return;
    commitState((prev) => ({
      ...prev,
      ...serverShared,
    }));
  };

  // Probe & poll Netlify Function (/api/quickbite) for cross-device live sync
  useEffect(() => {
    let cancelled = false;

    const fetchServerState = async () => {
      if (inFlightMutationsRef.current > 0) return;
      try {
        const res = await fetch('/api/quickbite', { cache: 'no-store' });
        if (!res.ok) {
          if (!cancelled && !backendAvailableRef.current) {
            setBackendMode('local-storage');
          }
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          if (!cancelled && !backendAvailableRef.current) {
            setBackendMode('local-storage');
          }
          return;
        }
        const data = await res.json();
        if (!cancelled && data?.ok && data?.state) {
          backendAvailableRef.current = true;
          setBackendMode('netlify-blobs');
          if (inFlightMutationsRef.current === 0) {
            mergeServerState(data.state);
          }
        }
      } catch {
        if (!cancelled && !backendAvailableRef.current) {
          setBackendMode('local-storage');
        }
      }
    };

    fetchServerState();
    const timer = setInterval(fetchServerState, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors in demo mode
    }
  }, [state]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          stateRef.current = parsed;
          setState(parsed);
        } catch {
          // ignore malformed external change
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const syncActionToServer = async (action, payload) => {
    if (!backendAvailableRef.current) return;
    inFlightMutationsRef.current += 1;
    try {
      const res = await fetch('/api/quickbite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, payload }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data?.state) {
          mergeServerState(data.state);
          if (action === 'createOrder' && data?.outcome?.ok && data?.outcome?.order?.id) {
            commitState((prev) => ({ ...prev, lastCreatedOrderId: data.outcome.order.id }));
          }
        }
      }
    } catch {
      // keep local state if network hiccups
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
    }
  };

  const dispatchSharedAction = (action, payload = {}) => {
    const { nextState, outcome } = applyQuickBiteAction(stateRef.current, action, payload);
    if (nextState !== stateRef.current) {
      stateRef.current = nextState;
      setState(nextState);
    }
    if (outcome?.ok || nextState !== stateRef.current || action === 'verifyQrToken') {
      syncActionToServer(action, payload);
    }
    return outcome;
  };

  const computedSlots = useMemo(() => {
    return state.slots.map((slot) => {
      const effectiveCapacity = getEffectiveSlotCapacity(slot, state.kitchenSettings.kitchenSlow);
      const allocated = getSlotAllocatedCount(state.orders, slot.id);
      const remaining = Math.max(0, effectiveCapacity - allocated);
      const isFull = !slot.enabled || remaining <= 0;
      return {
        ...slot,
        effectiveCapacity,
        allocated,
        remaining,
        isFull,
      };
    });
  }, [state.slots, state.orders, state.kitchenSettings.kitchenSlow]);

  const metrics = useMemo(() => {
    const { totalSeats, occupiedSeats, hangoutTotal, hangoutOccupied, peakMode, peakReservedSeats } =
      state.diningSettings;
    const availableDiningSeats = Math.max(0, totalSeats - occupiedSeats);
    const availableHangoutSeats = Math.max(0, hangoutTotal - hangoutOccupied);
    const occupancyPct =
      totalSeats > 0 ? Math.min(100, Math.round((occupiedSeats / totalSeats) * 100)) : 0;

    const paidOrders = state.orders.filter((o) => o.paymentStatus === 'Paid');
    const awaitingPaymentOrders = state.orders.filter((o) => o.paymentStatus !== 'Paid');
    const placedOrders = paidOrders.filter((o) => o.status === 'Placed');
    const preparingOrders = paidOrders.filter((o) => o.status === 'Preparing');
    const readyOrders = paidOrders.filter((o) => o.status === 'Ready');
    const collectedOrders = paidOrders.filter((o) => o.status === 'Collected');

    const activeQueueCount = placedOrders.length + preparingOrders.length;
    const totalActiveSlotCap = computedSlots
      .filter((s) => s.enabled)
      .reduce((acc, s) => acc + s.effectiveCapacity, 0);
    const kitchenWorkloadPct =
      totalActiveSlotCap > 0
        ? Math.min(
            100,
            Math.round(
              ((activeQueueCount + readyOrders.length) / Math.max(10, totalActiveSlotCap * 0.6)) * 100
            )
          )
        : 0;

    const estimatedWaitMins =
      state.kitchenSettings.basePrepMins +
      activeQueueCount * (state.kitchenSettings.kitchenSlow ? 3 : 2);

    let crowdLevel = 'Low';
    let crowdColor = 'green';
    if (peakMode || occupancyPct >= 80 || kitchenWorkloadPct >= 80) {
      crowdLevel = 'High';
      crowdColor = 'red';
    } else if (occupancyPct >= 50 || kitchenWorkloadPct >= 45 || state.kitchenSettings.kitchenSlow) {
      crowdLevel = 'Moderate';
      crowdColor = 'amber';
    }

    return {
      totalSeats,
      occupiedSeats,
      availableDiningSeats,
      occupancyPct,
      hangoutTotal,
      hangoutOccupied,
      availableHangoutSeats,
      peakMode,
      peakReservedSeats,
      timePassDiningAllowed: !peakMode && availableDiningSeats > 0,
      hangoutAllowed: availableHangoutSeats > 0,
      paidOrders,
      awaitingPaymentOrders,
      placedOrders,
      preparingOrders,
      readyOrders,
      collectedOrders,
      activeQueueCount,
      kitchenWorkloadPct,
      estimatedWaitMins,
      crowdLevel,
      crowdColor,
      activeSlotsCount: computedSlots.filter((s) => !s.isFull).length,
    };
  }, [state.diningSettings, state.orders, state.kitchenSettings, computedSlots]);

  const login = ({ mode, identifier, password }) => {
    const cleanId = (identifier || '').trim();
    const cleanPw = (password || '').trim();

    if (mode === 'staff') {
      if (
        cleanId.toLowerCase() === DEMO_ACCOUNTS.staff.username &&
        cleanPw === DEMO_ACCOUNTS.staff.password
      ) {
        commitState((prev) => ({
          ...prev,
          currentUser: DEMO_ACCOUNTS.staff,
          activeView: 'staff',
        }));
        return { ok: true };
      }
      return { ok: false, error: 'Invalid staff credentials. Demo: staff / demo123' };
    }

    if (mode === 'timepass') {
      if (!cleanId || cleanPw !== DEMO_ACCOUNTS.timepass.password) {
        return { ok: false, error: 'Enter USN and demo password (demo123).' };
      }
      commitState((prev) => ({
        ...prev,
        currentUser: {
          ...DEMO_ACCOUNTS.timepass,
          usn: cleanId.toUpperCase(),
        },
        activeView: 'student',
      }));
      return { ok: true };
    }

    if (!cleanId || cleanPw !== DEMO_ACCOUNTS.student.password) {
      return { ok: false, error: 'Invalid USN or password. Demo: 1EW23IS001 / demo123' };
    }
    const isDefault = cleanId.toUpperCase() === DEMO_ACCOUNTS.student.usn;
    commitState((prev) => ({
      ...prev,
      currentUser: {
        ...DEMO_ACCOUNTS.student,
        usn: cleanId.toUpperCase(),
        name: isDefault ? DEMO_ACCOUNTS.student.name : `Student (${cleanId.toUpperCase()})`,
      },
      activeView: 'student',
    }));
    return { ok: true };
  };

  const quickDemoLogin = (role) => {
    const account = DEMO_ACCOUNTS[role] || DEMO_ACCOUNTS.student;
    commitState((prev) => ({
      ...prev,
      currentUser: account,
      activeView: role === 'staff' ? 'staff' : 'student',
    }));
  };

  const logout = () => {
    commitState((prev) => ({
      ...prev,
      currentUser: null,
    }));
  };

  const switchView = (view) => {
    commitState((prev) => {
      let nextUser = prev.currentUser;
      if (view === 'staff' && (!nextUser || nextUser.role !== 'staff')) {
        nextUser = DEMO_ACCOUNTS.staff;
      } else if (view === 'student' && (!nextUser || nextUser.role === 'staff')) {
        nextUser = DEMO_ACCOUNTS.student;
      }
      return {
        ...prev,
        activeView: view,
        currentUser: nextUser,
      };
    });
  };

  const resetDemoData = () => {
    dispatchSharedAction('resetDemoData');
    commitState((prev) => ({
      ...prev,
      cart: buildInitialState().cart,
      lastCreatedOrderId: null,
    }));
  };

  const addToCart = (itemId) => {
    commitState((prev) => {
      const item = prev.menuItems.find((m) => m.id === itemId);
      if (!item || item.soldOut || item.stock <= 0) return prev;
      const existing = prev.cart.items.find((c) => c.itemId === itemId);
      const nextQty = (existing ? existing.quantity : 0) + 1;
      if (nextQty > item.stock) return prev;
      const items = existing
        ? prev.cart.items.map((c) => (c.itemId === itemId ? { ...c, quantity: nextQty } : c))
        : [...prev.cart.items, { itemId, quantity: 1 }];
      return { ...prev, cart: { ...prev.cart, items } };
    });
  };

  const updateCartQty = (itemId, delta) => {
    commitState((prev) => {
      const item = prev.menuItems.find((m) => m.id === itemId);
      const existing = prev.cart.items.find((c) => c.itemId === itemId);
      if (!existing) return prev;
      const target = existing.quantity + delta;
      if (target <= 0) {
        return {
          ...prev,
          cart: {
            ...prev.cart,
            items: prev.cart.items.filter((c) => c.itemId !== itemId),
          },
        };
      }
      if (item && target > item.stock) return prev;
      return {
        ...prev,
        cart: {
          ...prev.cart,
          items: prev.cart.items.map((c) => (c.itemId === itemId ? { ...c, quantity: target } : c)),
        },
      };
    });
  };

  const removeFromCart = (itemId) => {
    commitState((prev) => ({
      ...prev,
      cart: {
        ...prev.cart,
        items: prev.cart.items.filter((c) => c.itemId !== itemId),
      },
    }));
  };

  const setOrderType = (orderType) => {
    commitState((prev) => ({
      ...prev,
      cart: { ...prev.cart, orderType },
    }));
  };

  const setSelectedSlot = (selectedSlotId) => {
    commitState((prev) => ({
      ...prev,
      cart: { ...prev.cart, selectedSlotId },
    }));
  };

  const createOrder = (payload) => dispatchSharedAction('createOrder', payload);
  const recordCounterPayment = (orderId) =>
    dispatchSharedAction('recordCounterPayment', { orderId });
  const advanceOrderStatus = (orderId, targetStatus) =>
    dispatchSharedAction('advanceOrderStatus', { orderId, targetStatus });
  const verifyQrToken = (rawInput) => dispatchSharedAction('verifyQrToken', { rawInput });
  const toggleMenuItemSoldOut = (itemId) =>
    dispatchSharedAction('toggleMenuItemSoldOut', { itemId });
  const adjustMenuStock = (itemId, delta) =>
    dispatchSharedAction('adjustMenuStock', { itemId, delta });
  const updateSlotCapacity = (slotId, nextBaseCapacity) =>
    dispatchSharedAction('updateSlotCapacity', { slotId, nextBaseCapacity });
  const toggleSlotEnabled = (slotId) => dispatchSharedAction('toggleSlotEnabled', { slotId });
  const toggleKitchenSlow = () => dispatchSharedAction('toggleKitchenSlow');
  const adjustOccupiedSeats = (deltaOrExact, isExact = false) =>
    dispatchSharedAction('adjustOccupiedSeats', { deltaOrExact, isExact });
  const adjustHangoutSeats = (delta) => dispatchSharedAction('adjustHangoutSeats', { delta });
  const togglePeakMode = () => dispatchSharedAction('togglePeakMode');

  const setLastCreatedOrderId = (orderId) => {
    commitState((prev) => ({ ...prev, lastCreatedOrderId: orderId }));
  };

  const value = {
    state,
    backendMode,
    computedSlots,
    metrics,
    login,
    quickDemoLogin,
    logout,
    switchView,
    resetDemoData,
    addToCart,
    updateCartQty,
    removeFromCart,
    setOrderType,
    setSelectedSlot,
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
    setLastCreatedOrderId,
  };

  return <QuickBiteContext.Provider value={value}>{children}</QuickBiteContext.Provider>;
}

export function useQuickBite() {
  const ctx = useContext(QuickBiteContext);
  if (!ctx) throw new Error('useQuickBite must be used within QuickBiteProvider');
  return ctx;
}
