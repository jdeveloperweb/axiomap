import type { Order } from '../domain/order.js';

const store = new Map<string, Order>();

export function save(order: Order): void {
  store.set(order.id, order);
}

export function find(id: string): Order | undefined {
  return store.get(id);
}
