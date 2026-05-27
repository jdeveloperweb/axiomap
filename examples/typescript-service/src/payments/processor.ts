import { checkout } from '../application/checkout.js';
import type { Order } from '../domain/order.js';
import type { Money } from '../domain/money.js';

// Critical path (payments) — intentionally left without a related test so the
// demo shows the critical-path-without-tests finding.
export function processPayment(order: Order): Money {
  return checkout(order);
}
