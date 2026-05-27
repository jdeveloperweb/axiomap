import { createOrder, type Order } from '../domain/order.js';
import type { HttpRequest } from '../http/request.js';

export function placeOrder(id: string, request: HttpRequest): Order {
  return createOrder(id, request);
}
