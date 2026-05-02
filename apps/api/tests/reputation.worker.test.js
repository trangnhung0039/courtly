import { describe, it, expect } from 'vitest';
import {
  FREE_PAID_CANCELLATIONS,
  calculateReputationMetrics,
} from '../src/jobs/workers/reputation.worker.js';

describe('calculateReputationMetrics', () => {
  it('ignores unpaid cancellations entirely', () => {
    const metrics = calculateReputationMetrics([
      { status: 'CANCELLED', paymentStatus: 'PENDING' },
      { status: 'CANCELLED', paymentStatus: 'FAILED' },
      { status: 'PENDING', paymentStatus: null },
    ]);

    expect(metrics.total).toBe(0);
    expect(metrics.completed).toBe(0);
    expect(metrics.paidCancelled).toBe(0);
    expect(metrics.cancellationRate).toBe(0);
    expect(metrics.onTimeRate).toBe(100);
    expect(metrics.reputationScore).toBe(100);
  });

  it('does not penalize the first three paid cancellations', () => {
    const metrics = calculateReputationMetrics(
      Array.from({ length: FREE_PAID_CANCELLATIONS }, () => ({
        status: 'CANCELLED',
        paymentStatus: 'COMPLETED',
      })),
    );

    expect(metrics.paidCancelled).toBe(FREE_PAID_CANCELLATIONS);
    expect(metrics.total).toBe(0);
    expect(metrics.cancellationRate).toBe(0);
    expect(metrics.reputationScore).toBe(100);
  });

  it('starts reducing reputation after the fourth paid cancellation', () => {
    const metrics = calculateReputationMetrics([
      { status: 'COMPLETED', paymentStatus: 'COMPLETED' },
      { status: 'COMPLETED', paymentStatus: 'COMPLETED' },
      { status: 'CANCELLED', paymentStatus: 'COMPLETED' },
      { status: 'CANCELLED', paymentStatus: 'COMPLETED' },
      { status: 'CANCELLED', paymentStatus: 'COMPLETED' },
      { status: 'CANCELLED', paymentStatus: 'COMPLETED' },
    ]);

    expect(metrics.completed).toBe(2);
    expect(metrics.paidCancelled).toBe(4);
    expect(metrics.total).toBe(6);
    expect(metrics.cancellationRate).toBe(66.67);
    expect(metrics.onTimeRate).toBe(33.33);
    expect(metrics.reputationScore).toBeLessThan(100);
  });
});
