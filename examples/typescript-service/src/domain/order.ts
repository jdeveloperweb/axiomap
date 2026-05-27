import { add, type Money } from './money.js';

export interface Order {
  id: string;
  items: Money[];
}

export function orderTotal(order: Order): Money {
  return order.items.reduce((total, item) => add(total, item), {
    amount: 0,
    currency: 'USD',
  });
}
