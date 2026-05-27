import { checkout } from '../application/checkout.js';
import { save } from '../infrastructure/order-repository.js';
import type { Order } from '../domain/order.js';

export function handleCheckout(order: Order): { total: number } {
  save(order);
  return { total: checkout(order).amount };
}
