import type { Money } from './money.js';
// ❌ Architecture violation (intentional, for the demo):
// the domain layer must not depend on the HTTP layer.
import { jsonBody, type HttpRequest } from '../http/request.js';

export function priceFromRequest(request: HttpRequest): Money {
  const body = jsonBody<{ amount: number }>(request);
  return { amount: body.amount, currency: 'USD' };
}
