import { randomInt } from 'node:crypto';
import { authenticate } from '../auth.js';
import { istDay } from '../dates.js';
import { transaction } from '../db.js';
import { HttpError, readJson, send, text } from '../http.js';
import {
  REASONS, REJECTED, RETURN_WINDOW_DAYS, eligibility, flowOf, initialStatus, isFinal, nextStatuses, refundMethod, variantsOf,
} from '../returns.js';
import { toOrder } from './orders.js';

const MAX_BODY = 1_500_000;
const MAX_IMAGES = 3;
const MAX_IMAGE_CHARS = 350_000;
const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const PAGE_SIZE_MAX = 50;

/** Dashboard groups of statuses, shared by the summary cards and the status filter. */
const GROUPS = {
  pending: ['Refund Requested', 'Exchange Requested'],
  approved: ['Return Approved', 'Exchange Approved', 'Product Pickup Scheduled', 'Pickup Scheduled', 'Product Received', 'Replacement Processing', 'Replacement Shipped'],
  rejected: ['Refund Rejected', 'Exchange Rejected'],
  completed: ['Refund Completed', 'Exchange Completed'],
};
const marks = (list) => list.map(() => '?').join(', ');

/** What the customer is told, and what the admin log records, when a request reaches a status. */
const CUSTOMER_MESSAGES = {
  'Refund Requested': 'We have received your return request. Our team will review it shortly.',
  'Return Approved': 'Your return has been approved. We will schedule a pickup soon.',
  'Product Pickup Scheduled': 'Pickup scheduled for your return. Keep the item and its packaging ready.',
  'Product Received': 'We have received your returned product and are checking it.',
  'Refund Processing': 'Your refund is being processed.',
  'Refund Completed': 'Your refund has been completed.',
  'Refund Rejected': 'Your return request was rejected.',
  'Exchange Requested': 'We have received your exchange request. Our team will review it shortly.',
  'Exchange Approved': 'Your exchange has been approved. We will schedule a pickup soon.',
  'Pickup Scheduled': 'Pickup scheduled for your exchange. Keep the item and its packaging ready.',
  'Replacement Processing': 'Your replacement is being prepared.',
  'Replacement Shipped': 'Your replacement has been shipped.',
  'Exchange Completed': 'Your exchange is complete.',
  'Exchange Rejected': 'Your exchange request was rejected.',
};

export const toReturn = (row, events) => ({
  id: row.id,
  orderId: row.order_id,
  lineKey: row.line_key,
  product: JSON.parse(row.product_json),
  type: row.type,
  reason: row.reason,
  note: row.note,
  evidence: JSON.parse(row.evidence_json),
  refundAmount: row.refund_amount,
  refundMethod: row.refund_method,
  refundReference: row.refund_reference,
  exchange: row.exchange_json ? JSON.parse(row.exchange_json) : undefined,
  status: row.status,
  rejectionReason: row.rejection_reason,
  deliveredOn: row.delivered_on,
  deadlineOn: row.deadline_on,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  nextStatuses: nextStatuses(row.type, row.status),
  flow: row.type === 'exchange' ? flowOf('exchange') : flowOf('return'),
  ...(row.customer_name !== undefined && { customer: { id: row.user_id, name: row.customer_name, email: row.customer_email, mobile: row.customer_mobile } }),
  ...(events && { events }),
});

export function returnRoutes({ db, catalogue }) {
  const admin = (req) => {
    const user = authenticate(db, req);
    if (user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.', 'FORBIDDEN');
    return user;
  };
  const orderOf = (id, userId) => {
    const row = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(id, userId);
    if (!row) throw new HttpError(404, 'Order not found.'); // another customer's order looks like a missing one
    return toOrder(row);
  };
  const SELECT = `SELECT r.*, u.name AS customer_name, u.email AS customer_email, u.mobile AS customer_mobile
                  FROM return_requests r JOIN users u ON u.id = r.user_id`;
  const events = (id) =>
    db.prepare(`SELECT e.status, e.note, e.created_at AS at, e.actor_role AS byRole, u.name AS byName
                FROM return_events e JOIN users u ON u.id = e.actor_id WHERE e.request_id = ? ORDER BY e.id`).all(id);
  const notify = (audience, userId, requestId, title, message) =>
    db.prepare('INSERT INTO notifications (audience, user_id, request_id, title, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(audience, userId, requestId, title, message, new Date().toISOString());
  const ownReturn = (user, id) => {
    const row = db.prepare(`${SELECT} WHERE r.id = ? AND r.user_id = ?`).get(id, user.id);
    if (!row) throw new HttpError(404, 'Return request not found.');
    return row;
  };
  const anyReturn = (id) => {
    const row = db.prepare(`${SELECT} WHERE r.id = ?`).get(id);
    if (!row) throw new HttpError(404, 'Return request not found.');
    return row;
  };

  /** Moves a request to a new status, records who did it, and tells the customer. One transaction. */
  function moveTo(row, status, user, { note = '', reason = '', reference = '' } = {}) {
    if (!nextStatuses(row.type, row.status).includes(status)) {
      throw new HttpError(409, `A request that is "${row.status}" cannot move to "${status}".`, 'INVALID_TRANSITION');
    }
    const rejected = status === REJECTED[row.type];
    if (rejected && !reason) throw new HttpError(400, 'Give a reason for the rejection.');
    if (status === 'Refund Completed' && !reference) throw new HttpError(400, 'Enter the refund reference to confirm the refund was paid.');
    const now = new Date().toISOString();
    transaction(db, () => {
      db.prepare('UPDATE return_requests SET status = ?, rejection_reason = ?, refund_reference = ?, updated_at = ? WHERE id = ?')
        .run(status, rejected ? reason : row.rejection_reason, status === 'Refund Completed' ? reference : row.refund_reference, now, row.id);
      db.prepare('INSERT INTO return_events (request_id, status, note, actor_id, actor_role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(row.id, status, rejected ? reason : note, user.id, user.role, now);
      const product = JSON.parse(row.product_json).name;
      notify('customer', row.user_id, row.id, status, `${CUSTOMER_MESSAGES[status]} (${product}, order #${row.order_id})${rejected ? ` Reason: ${reason}` : ''}`);
    });
    return anyReturn(row.id);
  }

  return [
    /** Which lines of an order can be returned, how long is left, and the exchange options for each. */
    ['GET', '/api/orders/:id/return-eligibility', (req, res, { id }) => {
      const user = authenticate(db, req);
      const order = orderOf(id, user.id);
      const window = eligibility(order);
      const taken = new Map(db.prepare('SELECT line_key, id, type, status FROM return_requests WHERE order_id = ?').all(id).map((r) => [r.line_key, r]));
      send(res, 200, {
        orderId: id,
        windowDays: RETURN_WINDOW_DAYS,
        reasons: REASONS,
        ...window,
        lines: order.lines.map((line) => {
          const existing = taken.get(line.key);
          const live = catalogue.get(line.productId) ?? line.product;
          return {
            key: line.key,
            productId: line.productId,
            name: line.product.name,
            image: line.product.image,
            price: line.product.price,
            quantity: line.quantity,
            size: line.size,
            color: line.color,
            total: line.total,
            canRequest: window.eligible && !existing,
            existing: existing && { id: existing.id, type: existing.type, status: existing.status },
            variants: variantsOf(live),
          };
        }),
      });
    }],

    ['POST', '/api/returns', async (req, res) => {
      const user = authenticate(db, req);
      const body = await readJson(req, MAX_BODY);
      const order = orderOf(String(body.orderId ?? ''), user.id); // the customer is the signed-in user, never a client-supplied id
      const window = eligibility(order);
      if (!window.eligible) throw new HttpError(409, window.message, window.code);

      const line = order.lines.find((l) => l.key === body.lineKey);
      if (!line) throw new HttpError(400, 'Choose an item from this order.');
      if (!['return', 'exchange'].includes(body.type)) throw new HttpError(400, 'Choose return or exchange.');
      const reason = text(body, 'reason', { max: 60 });
      if (!REASONS.includes(reason)) throw new HttpError(400, 'Choose one of the listed reasons.');
      const note = text(body, 'note', { max: 500, optional: true });
      if (reason === 'Other' && !note) throw new HttpError(400, 'Please describe the problem.');

      const evidence = body.evidence ?? [];
      if (!Array.isArray(evidence) || evidence.length > MAX_IMAGES) throw new HttpError(400, `Attach at most ${MAX_IMAGES} photos.`);
      if (evidence.some((src) => typeof src !== 'string' || src.length > MAX_IMAGE_CHARS || !IMAGE.test(src))) {
        throw new HttpError(400, 'A photo could not be accepted. Use a JPG, PNG or WebP image.');
      }

      let exchange = null;
      if (body.type === 'exchange') {
        const live = catalogue.get(line.productId);
        const variants = variantsOf(live ?? line.product);
        const pick = (label, value, all, open) => {
          if (!all.length) return undefined;
          if (!all.includes(value)) throw new HttpError(400, `Choose a ${label} for the replacement.`);
          if (!open.includes(value)) throw new HttpError(409, `${value} is not available right now. Choose another ${label}.`, 'VARIANT_UNAVAILABLE');
          return value;
        };
        exchange = {
          size: pick('size', body.exchange?.size, variants.sizes, variants.availableSizes),
          color: pick('colour', body.exchange?.color, variants.colors, variants.availableColors),
        };
      }

      const type = body.type;
      const id = (() => {
        let candidate;
        do candidate = `RET-${randomInt(10_000_000, 100_000_000)}`; while (db.prepare('SELECT 1 FROM return_requests WHERE id = ?').get(candidate));
        return candidate;
      })();
      const now = new Date().toISOString();
      const status = initialStatus(type);
      const product = { productId: line.productId, name: line.product.name, image: line.product.image, price: line.product.price, quantity: line.quantity, size: line.size, color: line.color };
      try {
        transaction(db, () => {
          db.prepare(`INSERT INTO return_requests (id, order_id, user_id, line_key, product_json, type, reason, note, evidence_json, refund_amount, refund_method,
                      exchange_json, status, delivered_on, deadline_on, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(id, order.id, user.id, line.key, JSON.stringify(product), type, reason, note, JSON.stringify(evidence),
              type === 'return' ? line.total : 0, type === 'return' ? refundMethod(order.payment) : '',
              exchange && JSON.stringify(exchange), status, window.deliveredOn, window.deadlineOn, now, now);
          db.prepare('INSERT INTO return_events (request_id, status, note, actor_id, actor_role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
            .run(id, status, note, user.id, 'customer', now);
          notify('customer', user.id, id, status, `${CUSTOMER_MESSAGES[status]} (${product.name}, order #${order.id})`);
          notify('admin', null, id, `New ${type} request`, `${user.name} requested a ${type} for ${product.name} (order #${order.id}). Reason: ${reason}.`);
        });
      } catch (error) {
        if (String(error.message).includes('UNIQUE')) throw new HttpError(409, 'A request already exists for this item.', 'DUPLICATE');
        throw error;
      }
      send(res, 201, toReturn(anyReturn(id), events(id)));
    }],

    ['GET', '/api/returns', (req, res) => {
      const user = authenticate(db, req);
      send(res, 200, db.prepare(`${SELECT} WHERE r.user_id = ? ORDER BY r.created_at DESC`).all(user.id).map((r) => toReturn(r)));
    }],
    ['GET', '/api/returns/:id', (req, res, { id }) => {
      const row = ownReturn(authenticate(db, req), id);
      send(res, 200, toReturn(row, events(id)));
    }],

    ['GET', '/api/admin/returns/summary', (req, res) => {
      admin(req);
      const count = (where = '1=1', ...args) => db.prepare(`SELECT COUNT(*) AS n FROM return_requests WHERE ${where}`).get(...args).n;
      const group = (name) => count(`status IN (${marks(GROUPS[name])})`, ...GROUPS[name]);
      send(res, 200, {
        total: count(),
        pending: group('pending'),
        approved: group('approved'),
        rejected: group('rejected'),
        refundProcessing: count(`status = 'Refund Processing'`),
        completed: group('completed'),
        exchanges: count(`type = 'exchange'`),
      });
    }],
    ['GET', '/api/admin/returns', (req, res, _params, url) => {
      admin(req);
      const q = url.searchParams;
      const where = [];
      const args = [];
      const term = (q.get('q') ?? '').trim().replace(/^#/, '');
      if (term) {
        where.push(`(r.order_id LIKE ? OR r.id LIKE ? OR u.name LIKE ? OR u.email LIKE ?)`);
        args.push(...Array(4).fill(`%${term.replace(/[%_]/g, '')}%`));
      }
      const type = q.get('type');
      if (type === 'return' || type === 'exchange') { where.push('r.type = ?'); args.push(type); }
      // "Refund" lists returns that have reached the money stage.
      if (type === 'refund') where.push(`r.type = 'return' AND r.status IN ('Product Received', 'Refund Processing', 'Refund Completed')`);
      const status = q.get('status');
      if (GROUPS[status]) { where.push(`r.status IN (${marks(GROUPS[status])})`); args.push(...GROUPS[status]); }
      else if (status) { where.push('r.status = ?'); args.push(status); }
      for (const [key, op] of [['from', '>='], ['to', '<=']]) {
        const day = q.get(key);
        if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
          where.push(`substr(r.created_at, 1, 10) ${op} ?`);
          args.push(day);
        }
      }
      const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
      const pageSize = Math.min(PAGE_SIZE_MAX, Math.max(1, Number(q.get('pageSize')) || 10));
      const total = db.prepare(`SELECT COUNT(*) AS n FROM return_requests r JOIN users u ON u.id = r.user_id${clause}`).get(...args).n;
      const page = Math.min(Math.max(1, Number(q.get('page')) || 1), Math.max(1, Math.ceil(total / pageSize)));
      const rows = db.prepare(`${SELECT}${clause} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`).all(...args, pageSize, (page - 1) * pageSize);
      send(res, 200, { items: rows.map((r) => toReturn(r)), total, page, pageSize });
    }],
    ['GET', '/api/admin/returns/:id', (req, res, { id }) => {
      admin(req);
      const row = anyReturn(id);
      const order = toOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(row.order_id));
      send(res, 200, {
        ...toReturn(row, events(id)),
        order: { id: order.id, placedAt: order.placedAt, payment: order.payment, total: order.summary.total, address: order.address },
        eligibilityAtRequest: { deliveredOn: row.delivered_on, deadlineOn: row.deadline_on, withinWindow: istDay(row.created_at) <= row.deadline_on },
      });
    }],
    ['POST', '/api/admin/returns/:id/approve', async (req, res, { id }) => {
      const user = admin(req);
      const body = await readJson(req).catch(() => ({}));
      const row = anyReturn(id);
      const to = row.type === 'exchange' ? 'Exchange Approved' : 'Return Approved';
      send(res, 200, toReturn(moveTo(row, to, user, { note: text(body, 'note', { max: 300, optional: true }) }), events(id)));
    }],
    ['POST', '/api/admin/returns/:id/reject', async (req, res, { id }) => {
      const user = admin(req);
      const body = await readJson(req);
      const row = anyReturn(id);
      send(res, 200, toReturn(moveTo(row, REJECTED[row.type], user, { reason: text(body, 'reason', { max: 300 }) }), events(id)));
    }],
    ['POST', '/api/admin/returns/:id/status', async (req, res, { id }) => {
      const user = admin(req);
      const body = await readJson(req);
      const row = anyReturn(id);
      const status = String(body.status ?? '');
      if (isFinal(row.type, row.status)) throw new HttpError(409, `This request is already "${row.status}".`, 'INVALID_TRANSITION');
      send(res, 200, toReturn(moveTo(row, status, user, {
        note: text(body, 'note', { max: 300, optional: true }),
        reason: text(body, 'reason', { max: 300, optional: true }),
        reference: text(body, 'reference', { max: 80, optional: true }),
      }), events(id)));
    }],

    /** Customers get their own notifications; administrators get the shared admin ones. */
    ['GET', '/api/notifications', (req, res) => {
      const user = authenticate(db, req);
      const rows = user.role === 'admin'
        ? db.prepare(`SELECT * FROM notifications WHERE audience = 'admin' ORDER BY id DESC LIMIT 30`).all()
        : db.prepare(`SELECT * FROM notifications WHERE audience = 'customer' AND user_id = ? ORDER BY id DESC LIMIT 30`).all(user.id);
      const unread = user.role === 'admin'
        ? db.prepare(`SELECT COUNT(*) AS n FROM notifications WHERE audience = 'admin' AND read_at IS NULL`).get().n
        : db.prepare(`SELECT COUNT(*) AS n FROM notifications WHERE audience = 'customer' AND user_id = ? AND read_at IS NULL`).get(user.id).n;
      send(res, 200, {
        unread,
        items: rows.map((n) => ({ id: n.id, requestId: n.request_id, title: n.title, message: n.message, read: !!n.read_at, createdAt: n.created_at })),
      });
    }],
    ['POST', '/api/notifications/read-all', (req, res) => {
      const user = authenticate(db, req);
      const now = new Date().toISOString();
      if (user.role === 'admin') db.prepare(`UPDATE notifications SET read_at = ? WHERE audience = 'admin' AND read_at IS NULL`).run(now);
      else db.prepare(`UPDATE notifications SET read_at = ? WHERE audience = 'customer' AND user_id = ? AND read_at IS NULL`).run(now, user.id);
      send(res, 204);
    }],
    ['POST', '/api/notifications/:id/read', (req, res, { id }) => {
      const user = authenticate(db, req);
      const now = new Date().toISOString();
      const result = user.role === 'admin'
        ? db.prepare(`UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND audience = 'admin'`).run(now, id)
        : db.prepare(`UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND audience = 'customer' AND user_id = ?`).run(now, id, user.id);
      if (!result.changes) throw new HttpError(404, 'Notification not found.');
      send(res, 204);
    }],
  ];
}
