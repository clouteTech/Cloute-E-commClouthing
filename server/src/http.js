export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const MAX_BODY = 300_000;

export async function readJson(req, maxBody = MAX_BODY) {
  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
    throw new HttpError(415, 'Send the request as application/json.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBody) throw new HttpError(413, 'The request is too large.');
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // handled below
  }
  throw new HttpError(400, 'The request body is not valid JSON.');
}

export function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

/** Trimmed text of a sensible length, or a 400 naming the field. */
export function text(body, key, { max = 120, optional = false, pattern } = {}) {
  const value = typeof body[key] === 'string' ? body[key].trim() : '';
  if (!value && optional) return '';
  if (!value || value.length > max || (pattern && !pattern.test(value))) throw new HttpError(400, `Enter a valid ${key}.`);
  return value;
}

export const PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  mobile: /^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/,
  pincode: /^[1-9]\d{5}$/,
};
