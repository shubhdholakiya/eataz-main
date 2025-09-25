import type { Express } from 'express';

export interface PaymentRecord {
  id: string;
  orderId: string;
  amountCents: number;
  tipCents?: number;
  method: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded' | 'voided';
  currency: string;
  createdAt: string;
  customerName?: string;
}

const payments: PaymentRecord[] = [
  {
    id: 'pay_001',
    orderId: 'ord_1001',
    amountCents: 4580,
    tipCents: 700,
    method: 'Stripe Card',
    status: 'completed',
    currency: 'USD',
    createdAt: new Date().toISOString(),
    customerName: 'Alex R.',
  },
  {
    id: 'pay_002',
    orderId: 'ord_1002',
    amountCents: 2895,
    tipCents: 400,
    method: 'Apple Pay',
    status: 'completed',
    currency: 'USD',
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    customerName: 'Morgan S.',
  },
  {
    id: 'pay_003',
    orderId: 'ord_1003',
    amountCents: 1725,
    tipCents: 0,
    method: 'Cash',
    status: 'refunded',
    currency: 'USD',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    customerName: 'Jamie L.',
  },
];

// Summary respects range filters.
const summarize = (source: PaymentRecord[]) => {
  const totalAmountCents = source.reduce((sum, payment) => sum + payment.amountCents, 0);
  const totalTipCents = source.reduce((sum, payment) => sum + (payment.tipCents ?? 0), 0);
  const refunded = source.filter((payment) => payment.status === 'refunded' || payment.status === 'voided');
  const refundedAmountCents = refunded.reduce((sum, payment) => sum + payment.amountCents, 0);

  return {
    totalCount: source.length,
    totalAmountCents,
    totalTipCents,
    refundedCount: refunded.length,
    refundedAmountCents,
  };
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const parseBoundary = (value: string | undefined, edge: 'start' | 'end'): Date | null => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (DATE_ONLY_PATTERN.test(value)) {
    if (edge === 'start') {
      parsed.setHours(0, 0, 0, 0);
    } else {
      parsed.setHours(23, 59, 59, 999);
    }
  }

  return parsed;
};

export const registerPaymentsRoutes = (app: Express): void => {
  app.get('/api/payments', (req, res) => {
    const fromParam = typeof req.query.from === 'string' ? req.query.from : undefined;
    const toParam = typeof req.query.to === 'string' ? req.query.to : undefined;

    const fromDate = parseBoundary(fromParam, 'start');
    const toDate = parseBoundary(toParam, 'end');

    const filtered = payments.filter((payment) => {
      const createdAt = new Date(payment.createdAt);
      if (Number.isNaN(createdAt.getTime())) {
        return false;
      }

      if (fromDate && createdAt < fromDate) {
        return false;
      }

      if (toDate && createdAt > toDate) {
        return false;
      }

      return true;
    });

    const summary = summarize(filtered);

    res.json({
      ok: true,
      data: filtered,
      payments: filtered,
      summary,
    });
  });

  app.get('/api/reports/sales', (req, res) => {
    if (req.query.format !== 'csv') {
      res.status(400).json({ message: 'Only CSV export is supported for now.' });
      return;
    }

    const csvLines = [
      'Payment ID,Order ID,Amount (cents),Tip (cents),Method,Status,Created At,Customer',
      ...payments.map((payment) =>
        [
          payment.id,
          payment.orderId,
          payment.amountCents,
          payment.tipCents ?? 0,
          payment.method,
          payment.status,
          payment.createdAt,
          payment.customerName ?? '',
        ].join(',')
      ),
    ];

    const csv = csvLines.join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="payments.csv"');
    res.send(csv);
  });
};

export const addPaymentRecord = (payment: PaymentRecord) => {
  payments.unshift(payment);
};
