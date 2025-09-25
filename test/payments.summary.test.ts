import request from 'supertest';

describe('GET /api/payments summary', () => {
  const anchor = new Date('2025-01-10T12:00:00Z');

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(anchor);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.resetModules();
  });

  it('returns filtered payments and summary scoped to the date range', async () => {
    const { createApp } = await import('@/server/app');
    const app = createApp();

    const from = new Date(anchor.getTime() - 60 * 60 * 1000).toISOString();
    const to = anchor.toISOString();

    const response = await request(app)
      .get('/api/payments')
      .query({ from, to });

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);

    expect(Array.isArray(response.body.payments)).toBe(true);
    expect(response.body.payments).toHaveLength(2);

    const ids = response.body.payments.map((payment: { id: string }) => payment.id);
    expect(ids).toEqual(expect.arrayContaining(['pay_001', 'pay_002']));
    expect(ids).not.toContain('pay_003');

    expect(response.body.summary).toEqual({
      totalCount: 2,
      totalAmountCents: 7475,
      totalTipCents: 1100,
      refundedCount: 0,
      refundedAmountCents: 0,
    });
  });
});
