import { authenticate } from '../auth.js';
import { HttpError, send } from '../http.js';
import { ensureInvoice } from '../invoice.js';
import { toOrder } from './orders.js';

export function invoiceRoutes({ db }) {
  const admin = (req) => {
    const user = authenticate(db, req);
    if (user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.', 'FORBIDDEN');
    return user;
  };
  const orderRow = (id, userId) => {
    const row = userId
      ? db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(id, userId)
      : db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    // Another customer's order looks exactly like a missing one.
    if (!row) throw new HttpError(404, 'Order not found.');
    return { ...toOrder(row), userId: row.user_id };
  };

  return [
    ['GET', '/api/orders/:id/invoice', (req, res, { id }) => {
      const user = authenticate(db, req);
      send(res, 200, ensureInvoice(db, orderRow(id, user.id)));
    }],
    // Administrators see which orders have an invoice without generating any.
    ['GET', '/api/admin/invoices', (req, res) => {
      admin(req);
      send(res, 200, db.prepare(
        `SELECT i.order_id AS orderId, i.invoice_number AS invoiceNumber, i.generated_at AS generatedAt,
                CASE WHEN o.cancelled_at IS NULL THEN 'Issued' ELSE 'Cancelled' END AS status
         FROM invoices i JOIN orders o ON o.id = i.order_id ORDER BY i.id DESC`,
      ).all());
    }],
    ['GET', '/api/admin/orders/:id/invoice', (req, res, { id }) => {
      admin(req);
      send(res, 200, ensureInvoice(db, orderRow(id)));
    }],
  ];
}
