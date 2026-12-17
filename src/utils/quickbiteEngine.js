import { buildInitialState } from '../data/initialData.js';

export const VALID_TRANSITIONS = {
  Placed: 'Preparing',
  Preparing: 'Ready',
  Ready: 'Collected',
};

export const SHARED_STATE_KEYS = [
  'menuItems',
  'slots',
  'kitchenSettings',
  'diningSettings',
  'orders',
  'payments',
  'activityHistory',
  'nextOrderSeq',
  'nextTokenSeq',
];

export function pickSharedState(fullState) {
  const out = {};
  for (const k of SHARED_STATE_KEYS) {
    out[k] = fullState[k];
  }
  return out;
}

export function applyQuickBiteAction(prev, action, payload = {}) {
  switch (action) {
    case 'createOrder':
      return createOrderTransition(prev, payload);
    case 'recordCounterPayment':
      return recordCounterPaymentTransition(prev, payload.orderId);
    case 'advanceOrderStatus':
      return advanceOrderStatusTransition(prev, payload.orderId, payload.targetStatus);
    case 'verifyQrToken':
      return verifyQrTokenTransition(prev, payload.rawInput);
    case 'toggleMenuItemSoldOut': {
      const target = prev.menuItems.find((m) => m.id === payload.itemId);
      if (!target) return { nextState: prev, outcome: { ok: false, error: 'Item not found.' } };
      const nextSoldOut = !target.soldOut;
      const nextStock = !nextSoldOut && target.stock === 0 ? 15 : target.stock;
      return {
        nextState: {
          ...prev,
          menuItems: prev.menuItems.map((m) =>
            m.id === payload.itemId ? { ...m, soldOut: nextSoldOut, stock: nextStock } : m
          ),
          activityHistory: appendActivity(
            prev.activityHistory,
            `${target.name} marked as ${nextSoldOut ? 'Sold Out' : 'Available'}.`
          ),
        },
        outcome: { ok: true },
      };
    }
    case 'adjustMenuStock': {
      const delta = Number(payload.delta) || 0;
      return {
        nextState: {
          ...prev,
          menuItems: prev.menuItems.map((m) => {
            if (m.id !== payload.itemId) return m;
            const nextStock = Math.max(0, m.stock + delta);
            return {
              ...m,
              stock: nextStock,
              soldOut: nextStock === 0 ? true : delta > 0 ? false : m.soldOut,
            };
          }),
        },
        outcome: { ok: true },
      };
    }
    case 'updateSlotCapacity': {
      const cap = Math.max(1, Math.min(50, Number(payload.nextBaseCapacity) || 1));
      return {
        nextState: {
          ...prev,
          slots: prev.slots.map((s) =>
            s.id === payload.slotId ? { ...s, baseCapacity: cap } : s
          ),
          activityHistory: appendActivity(
            prev.activityHistory,
            `Updated slot ${String(payload.slotId || '').replace('slot-', '')} base capacity to ${cap}.`
          ),
        },
        outcome: { ok: true },
      };
    }
    case 'toggleSlotEnabled':
      return {
        nextState: {
          ...prev,
          slots: prev.slots.map((s) =>
            s.id === payload.slotId ? { ...s, enabled: !s.enabled } : s
          ),
        },
        outcome: { ok: true },
      };
    case 'toggleKitchenSlow': {
      const nextSlow = !prev.kitchenSettings.kitchenSlow;
      return {
        nextState: {
          ...prev,
          kitchenSettings: { ...prev.kitchenSettings, kitchenSlow: nextSlow },
          activityHistory: appendActivity(
            prev.activityHistory,
            `KITCHEN SLOW ${nextSlow ? 'ACTIVATED (slot capacities halved)' : 'DEACTIVATED (normal capacity restored)'}.`
          ),
        },
        outcome: { ok: true },
      };
    }
    case 'adjustOccupiedSeats': {
      const { totalSeats, occupiedSeats } = prev.diningSettings;
      const next = payload.isExact
        ? Math.max(0, Math.min(totalSeats, Number(payload.deltaOrExact) || 0))
        : Math.max(0, Math.min(totalSeats, occupiedSeats + (Number(payload.deltaOrExact) || 0)));
      return {
        nextState: {
          ...prev,
          diningSettings: { ...prev.diningSettings, occupiedSeats: next },
        },
        outcome: { ok: true },
      };
    }
    case 'adjustHangoutSeats': {
      const { hangoutTotal, hangoutOccupied } = prev.diningSettings;
      const next = Math.max(
        0,
        Math.min(hangoutTotal, hangoutOccupied + (Number(payload.delta) || 0))
      );
      return {
        nextState: {
          ...prev,
          diningSettings: { ...prev.diningSettings, hangoutOccupied: next },
        },
        outcome: { ok: true },
      };
    }
    case 'togglePeakMode': {
      const nextPeak = !prev.diningSettings.peakMode;
      return {
        nextState: {
          ...prev,
          diningSettings: { ...prev.diningSettings, peakMode: nextPeak },
          activityHistory: appendActivity(
            prev.activityHistory,
            `PEAK MODE ${nextPeak ? 'ACTIVATED (dining seats reserved for food orders)' : 'DEACTIVATED (normal seating restored)'}.`
          ),
        },
        outcome: { ok: true },
      };
    }
    case 'resetDemoData': {
      const fresh = buildInitialState();
      return {
        nextState: {
          ...prev,
          ...pickSharedState(fresh),
        },
        outcome: { ok: true },
      };
    }
    default:
      return { nextState: prev, outcome: { ok: false, error: `Unknown action: ${action}` } };
  }
}

export function getEffectiveSlotCapacity(slot, kitchenSlow) {
  if (!slot) return 0;
  return kitchenSlow ? Math.max(1, Math.floor(slot.baseCapacity / 2)) : slot.baseCapacity;
}

export function getSlotAllocatedCount(orders, slotId) {
  return orders.filter(
    (o) => o.slotId === slotId && o.status !== 'Cancelled' && o.paymentStatus === 'Paid'
  ).length;
}

export function appendActivity(history, message) {
  const entry = {
    id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    message,
    timestamp: new Date().toISOString(),
  };
  return [entry, ...(history || [])].slice(0, 30);
}

export function createOrderTransition(
  prev,
  {
    itemsInput,
    orderType,
    slotId,
    paymentMethod,
    customerUsn,
    customerName,
    source = 'online',
    clearCartOnSuccess = false,
  }
) {
  if (!itemsInput || itemsInput.length === 0) {
    return { nextState: prev, outcome: { ok: false, error: 'Your cart is empty.' } };
  }

  const slot = prev.slots.find((s) => s.id === slotId);
  if (!slot) {
    return {
      nextState: prev,
      outcome: { ok: false, error: 'Please select a valid 5-minute collection slot.' },
    };
  }
  if (!slot.enabled) {
    return {
      nextState: prev,
      outcome: { ok: false, error: `Slot ${slot.label} is currently disabled by staff.` },
    };
  }

  const effectiveCap = getEffectiveSlotCapacity(slot, prev.kitchenSettings.kitchenSlow);
  const allocated = getSlotAllocatedCount(prev.orders, slot.id);
  if (allocated >= effectiveCap) {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: `Slot ${slot.label} is full (${allocated}/${effectiveCap}). Please choose another slot.`,
      },
    };
  }

  const availableSeats = Math.max(
    0,
    prev.diningSettings.totalSeats - prev.diningSettings.occupiedSeats
  );
  if (orderType === 'dine-in' && availableSeats <= 0) {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: 'Dining seats are currently full. Please switch to Takeaway.',
      },
    };
  }

  const normalizedItems = [];
  let totalAmount = 0;
  for (const reqItem of itemsInput) {
    const menuItem = prev.menuItems.find((m) => m.id === reqItem.itemId);
    if (!menuItem) {
      return {
        nextState: prev,
        outcome: { ok: false, error: 'Selected item no longer exists.' },
      };
    }
    if (menuItem.soldOut || menuItem.stock <= 0) {
      return {
        nextState: prev,
        outcome: { ok: false, error: `${menuItem.name} is sold out.` },
      };
    }
    if (reqItem.quantity <= 0 || reqItem.quantity > menuItem.stock) {
      return {
        nextState: prev,
        outcome: {
          ok: false,
          error: `Only ${menuItem.stock} ${menuItem.name} left in stock.`,
        },
      };
    }
    normalizedItems.push({
      itemId: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      quantity: reqItem.quantity,
    });
    totalAmount += menuItem.price * reqItem.quantity;
  }

  const isPaidNow = paymentMethod === 'upi' || paymentMethod === 'walk-in-counter';
  const paymentStatus = isPaidNow ? 'Paid' : 'Awaiting Payment';
  const status = isPaidNow ? 'Placed' : 'Awaiting Payment';

  const orderId = `QB-${prev.nextOrderSeq}`;
  const token = `T-${prev.nextTokenSeq}`;
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  const qrCode = `QUICKBITE|${orderId}|${token}|${suffix}`;
  const nowIso = new Date().toISOString();

  const newOrder = {
    id: orderId,
    token,
    qrCode,
    customerUsn: customerUsn || 'WALK-IN',
    customerName: customerName || 'Walk-in Guest',
    source,
    orderType,
    slotId: slot.id,
    slotLabel: slot.label,
    items: normalizedItems,
    totalAmount,
    paymentMethod,
    paymentStatus,
    status,
    createdAt: nowIso,
    updatedAt: nowIso,
    collectedAt: null,
  };

  const updatedMenuItems = prev.menuItems.map((m) => {
    const ordered = normalizedItems.find((ni) => ni.itemId === m.id);
    if (!ordered) return m;
    const nextStock = Math.max(0, m.stock - ordered.quantity);
    return {
      ...m,
      stock: nextStock,
      soldOut: nextStock === 0 ? true : m.soldOut,
    };
  });

  const seatDelta = orderType === 'dine-in' && isPaidNow ? 1 : 0;
  const updatedDining = {
    ...prev.diningSettings,
    occupiedSeats: Math.min(
      prev.diningSettings.totalSeats,
      prev.diningSettings.occupiedSeats + seatDelta
    ),
  };

  const updatedPayments = isPaidNow
    ? [
        {
          id: `PAY-${Date.now()}-${prev.nextOrderSeq}`,
          orderId,
          method: paymentMethod === 'upi' ? 'UPI (Demo)' : 'Counter Cash/UPI (Demo)',
          amount: totalAmount,
          status: 'Verified (Simulated)',
          timestamp: nowIso,
        },
        ...prev.payments,
      ]
    : prev.payments;

  const activityMsg = isPaidNow
    ? `Order ${orderId} (${token}) placed for ${slot.label} [${orderType}].`
    : `Order ${orderId} (${token}) created — Awaiting Counter Payment.`;

  const nextState = {
    ...prev,
    menuItems: updatedMenuItems,
    diningSettings: updatedDining,
    orders: [newOrder, ...prev.orders],
    payments: updatedPayments,
    cart: clearCartOnSuccess ? { ...prev.cart, items: [] } : prev.cart,
    nextOrderSeq: prev.nextOrderSeq + 1,
    nextTokenSeq: prev.nextTokenSeq + 1,
    lastCreatedOrderId: orderId,
    activityHistory: appendActivity(prev.activityHistory, activityMsg),
  };

  return { nextState, outcome: { ok: true, order: newOrder } };
}

export function recordCounterPaymentTransition(prev, orderId) {
  const order = prev.orders.find((o) => o.id === orderId);
  if (!order) {
    return { nextState: prev, outcome: { ok: false, error: 'Order not found.' } };
  }
  if (order.paymentStatus === 'Paid') {
    return { nextState: prev, outcome: { ok: false, error: 'Order is already paid.' } };
  }

  const slot = prev.slots.find((s) => s.id === order.slotId);
  const effectiveCap = getEffectiveSlotCapacity(slot, prev.kitchenSettings.kitchenSlow);
  const allocated = getSlotAllocatedCount(prev.orders, order.slotId);
  if (!slot || !slot.enabled || allocated >= effectiveCap) {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: `Slot ${order.slotLabel} has reached capacity (${allocated}/${effectiveCap}). Increase slot capacity first.`,
      },
    };
  }

  const nowIso = new Date().toISOString();
  const seatDelta = order.orderType === 'dine-in' ? 1 : 0;

  const nextState = {
    ...prev,
    orders: prev.orders.map((o) =>
      o.id === orderId
        ? { ...o, paymentStatus: 'Paid', status: 'Placed', updatedAt: nowIso }
        : o
    ),
    diningSettings: {
      ...prev.diningSettings,
      occupiedSeats: Math.min(
        prev.diningSettings.totalSeats,
        prev.diningSettings.occupiedSeats + seatDelta
      ),
    },
    payments: [
      {
        id: `PAY-${Date.now()}-${order.id}`,
        orderId,
        method: 'Pay at Counter (Demo)',
        amount: order.totalAmount,
        status: 'Verified (Simulated)',
        timestamp: nowIso,
      },
      ...prev.payments,
    ],
    activityHistory: appendActivity(
      prev.activityHistory,
      `Counter payment recorded for ${order.id} (${order.token}) — moved to kitchen queue.`
    ),
  };

  return { nextState, outcome: { ok: true } };
}

export function advanceOrderStatusTransition(prev, orderId, targetStatus) {
  const order = prev.orders.find((o) => o.id === orderId);
  if (!order) {
    return { nextState: prev, outcome: { ok: false, error: 'Order not found.' } };
  }
  if (order.paymentStatus !== 'Paid') {
    return {
      nextState: prev,
      outcome: { ok: false, error: 'Unpaid orders cannot enter the kitchen queue.' },
    };
  }
  const expectedNext = VALID_TRANSITIONS[order.status];
  if (!expectedNext || (targetStatus && targetStatus !== expectedNext)) {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: `Cannot move from ${order.status} to ${targetStatus || 'next'}.`,
      },
    };
  }

  const nowIso = new Date().toISOString();
  const nextState = {
    ...prev,
    orders: prev.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: expectedNext,
            updatedAt: nowIso,
            collectedAt: expectedNext === 'Collected' ? nowIso : o.collectedAt,
          }
        : o
    ),
    activityHistory: appendActivity(
      prev.activityHistory,
      `Order ${order.id} (${order.token}) moved to ${expectedNext}.`
    ),
  };

  return { nextState, outcome: { ok: true, nextStatus: expectedNext } };
}

export function verifyQrTokenTransition(prev, rawInput) {
  const query = (rawInput || '').trim().toUpperCase();
  if (!query) {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: 'Enter or scan a QR payload, token (e.g. T-101), or Order ID.',
      },
    };
  }

  const order = prev.orders.find(
    (o) =>
      o.qrCode.toUpperCase() === query ||
      o.token.toUpperCase() === query ||
      o.id.toUpperCase() === query
  );
  if (!order) {
    return {
      nextState: prev,
      outcome: { ok: false, error: 'Invalid QR token — no matching order found.' },
    };
  }
  if (order.status === 'Collected') {
    return {
      nextState: {
        ...prev,
        activityHistory: appendActivity(
          prev.activityHistory,
          `Blocked duplicate QR scan for already-collected order ${order.id} (${order.token}).`
        ),
      },
      outcome: {
        ok: false,
        error: `REJECTED: Token ${order.token} (${order.id}) was already collected and cannot be reused.`,
        order,
      },
    };
  }
  if (order.paymentStatus !== 'Paid') {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: `Order ${order.id} (${order.token}) is Awaiting Payment at Counter.`,
        order,
      },
    };
  }
  if (order.status !== 'Ready') {
    return {
      nextState: prev,
      outcome: {
        ok: false,
        error: `Order ${order.id} (${order.token}) is currently "${order.status}". Mark it Ready before collection.`,
        order,
      },
    };
  }

  const nowIso = new Date().toISOString();
  const updatedOrder = {
    ...order,
    status: 'Collected',
    updatedAt: nowIso,
    collectedAt: nowIso,
  };

  return {
    nextState: {
      ...prev,
      orders: prev.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
      activityHistory: appendActivity(
        prev.activityHistory,
        `QR verified & collected for ${order.id} (${order.token}).`
      ),
    },
    outcome: {
      ok: true,
      order: updatedOrder,
      message: `Verified & Collected: ${order.token} (${order.id}) — ${order.customerName}`,
    },
  };
}
