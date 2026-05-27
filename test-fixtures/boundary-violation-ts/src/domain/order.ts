import type { Money } from './money.js';
import { zero } from './money.js';
// Architecture violation: the domain layer must not depend on the HTTP layer.
import type { HttpRequest } from '../http/request.js';

export interface Order {
  id: string;
  total: Money;
}

export function createOrder(id: string, request: HttpRequest): Order {
  return { id: `${id}:${request.url}`, total: zero('USD') };
}
