import { zero, type Money } from '../domain/money.js';

// Critical path (payments) intentionally left without a related test.
export function charge(amount: number): Money {
  return { ...zero('USD'), amount };
}
