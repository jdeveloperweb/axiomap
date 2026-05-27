export interface HttpRequest {
  method: string;
  url: string;
}

export function parseRequest(raw: string): HttpRequest {
  const [method, url] = raw.split(' ');
  return { method: method ?? 'GET', url: url ?? '/' };
}
