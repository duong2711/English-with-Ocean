// Per warm worker. No tokens, IPs or request payloads are retained.
export function requestBudget(burst: number, refillMs: number, maxKeys = 2048) {
  const users = new Map<string, { at: number; left: number }>();
  return (id: string, now = Date.now()) => {
    if (!id) return 1;
    const previous = users.get(id);
    if (!previous && users.size >= maxKeys) {
      // Oldest access first. A new identity cannot evict a live counter.
      for (const [key, row] of users) {
        if (now - row.at < burst * refillMs) break;
        users.delete(key);
      }
      if (users.size >= maxKeys) return 1;
    }
    const available = previous
      ? Math.min(burst, previous.left + Math.max(0, now - previous.at) / refillMs)
      : burst;
    users.delete(id);
    users.set(id, { at: now, left: available >= 1 ? available - 1 : available });
    return available >= 1 ? 0 : Math.max(1, Math.ceil((1 - available) * refillMs / 1000));
  };
}

export function rejectBurst(response: Response, seconds: number) {
  response.headers.set('Retry-After', String(seconds));
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

// Bound chunked input as well as requests with an explicit length.
export async function boundedObject(req: Request, max: number, error: (status: number) => Response):
  Promise<Record<string, unknown> | Response> {
  const length = req.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > max)) return error(413);
  const reader = req.body?.getReader();
  if (!reader) return error(400);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > max) {
        void reader.cancel().catch(() => {});
        return error(413);
      }
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode());
    return data && typeof data === 'object' && !Array.isArray(data) ? data : error(400);
  } catch {
    return error(400);
  } finally {
    reader.releaseLock();
  }
}
