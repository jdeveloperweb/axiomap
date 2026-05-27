export interface HttpRequest {
  method: string;
  path: string;
  body: unknown;
}

export function jsonBody<T>(request: HttpRequest): T {
  return request.body as T;
}
