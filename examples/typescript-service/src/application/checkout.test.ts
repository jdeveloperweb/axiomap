import { checkout } from './checkout.js';

// Marks checkout.ts as covered (no test runner wired in this example).
export function testCheckout(): boolean {
  const total = checkout({ id: '1', items: [{ amount: 10, currency: 'USD' }] });
  return total.amount === 10;
}
