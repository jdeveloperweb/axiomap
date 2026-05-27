import { orderTotal, type Order } from '../domain/order.js';
import type { Money } from '../domain/money.js';

export function checkout(order: Order): Money {
  return orderTotal(order);
}
