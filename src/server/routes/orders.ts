import type { Express } from 'express';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';

import { getDb, schema } from '@/server/db';
import { addPaymentRecord } from './payments';

interface CreateOrderItem {
  itemId: string;
  quantity: number;
  notes?: string;
}

interface OrderItem {
  id: string;
  itemId: string;
  name: string;
  quantity: number;
  priceCents: number;
  notes: string | null;
}

interface OrderSummary {
  id: string;
  code: string;
  status: 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
  type: 'dine-in' | 'takeout' | 'delivery';
  tableId: string | null;
  totalCents: number;
  placedAt: string;
  items: OrderItem[];
}

const orders: OrderSummary[] = [];

export const registerOrderRoutes = (app: Express): void => {
  app.post('/api/orders', async (req, res) => {
    const { type, tableId, items, payment, notes } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ message: 'At least one item is required.' });
      return;
    }

    const normalizedItems: CreateOrderItem[] = items.map((item) => ({
      itemId: String(item.itemId),
      quantity: Math.max(1, Number(item.quantity) || 1),
      notes: item.notes ? String(item.notes) : undefined,
    }));

    try {
      const db = getDb();
      const uniqueIds = Array.from(new Set(normalizedItems.map((item) => item.itemId)));

      const menuItems = uniqueIds.length
        ? db
            .select({
              id: schema.menuItems.id,
              name: schema.menuItems.name,
              priceCents: schema.menuItems.priceCents,
            })
            .from(schema.menuItems)
            .where(and(inArray(schema.menuItems.id, uniqueIds), eq(schema.menuItems.isActive, true)))
            .all()
        : [];

      const menuLookup = new Map(menuItems.map((item) => [item.id, item]));

      const orderItems: OrderItem[] = normalizedItems.map((item) => {
        const menuItem = menuLookup.get(item.itemId);
        return {
          id: randomUUID(),
          itemId: item.itemId,
          name: menuItem?.name ?? 'Menu Item',
          quantity: item.quantity,
          priceCents: menuItem?.priceCents ?? 0,
          notes: item.notes ?? null,
        };
      });

      const totalCents = orderItems.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);

      const order: OrderSummary = {
        id: randomUUID(),
        code: `ORD-${Math.floor(Math.random() * 9000 + 1000)}`,
        status: 'NEW',
        type: type === 'takeout' || type === 'delivery' ? type : 'dine-in',
        tableId: tableId ? String(tableId) : null,
        totalCents,
        placedAt: new Date().toISOString(),
        items: orderItems,
      };

      orders.unshift(order);

      if (payment && typeof payment === 'object') {
        addPaymentRecord({
          id: randomUUID(),
          orderId: order.id,
          amountCents: totalCents,
          tipCents: typeof payment.tipCents === 'number' ? payment.tipCents : 0,
          method: payment.method === 'card' ? 'Card' : 'Cash',
          status: 'completed',
          currency: 'USD',
          createdAt: new Date().toISOString(),
          customerName: 'Walk-in',
        });
      }

      res.status(201).json({ order, payment: payment ?? { method: 'cash' } });
    } catch (error) {
      console.error('[orders] failed to create order', error);
      res.status(500).json({ message: 'Failed to create order' });
    }
  });

  app.put('/api/orders/:id/status', (req, res) => {
    const { id } = req.params;
    const { status } = req.body ?? {};

    const order = orders.find((entry) => entry.id === id);
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (!status || typeof status !== 'string') {
      res.status(400).json({ message: 'Status is required.' });
      return;
    }

    order.status = status as OrderSummary['status'];
    res.json({ order });
  });
};






