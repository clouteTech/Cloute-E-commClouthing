import { randomInt } from 'node:crypto';
import { authenticate } from '../auth.js';
import { daysBetween, isDay, istDay, moveToDay } from '../dates.js';
import { transaction } from '../db.js';
import { config } from '../config.js';
import { policy, quote } from '../delivery.js';
import { HttpError, readJson, send, text } from '../http.js';
import { issueInvoice } from '../invoice.js';
import { canCancel } from '../order-status.js';
import { addressInput, saveAddress } from './account.js';

const PAYMENTS = ['Cash on Delivery', 'UPI', 'Credit/Debit Card', 'Net Banking'];
const MAX_QUANTITY = 10;
/** An order date can be corrected at most this far back from the day the order was really placed. */
const MAX_BACKDATE_DAYS = 365;

export const toOrder = (row) => ({
  id: row.id,
  placedAt: row.order_date,
  lines: JSON.parse(row.lines_json),
  summary: JSON.parse(row.summary_json),
  address: JSON.parse(row.address_json),
  payment: row.payment,
  delivery: JSON.parse(row.delivery_json),
  cancelledAt: row.cancelled_at ?? undefined,
  returnRequest: row.return_json ? JSON.parse(row.return_json) : undefined,
});

/** Prices every line from the server's catalogue. Amounts sent by the browser are never used. */
function priceLines(catalogue, input) {
  if (!Array.isArray(input) || !input.length || input.length > 50) throw new HttpError(400, 'Your shopping bag is empty.');
  const seen = new Set();
  const lines = input.map((item) => {
    const product = catalogue.get(item?.productId);
    const { quantity } = item ?? {};
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new HttpError(400, 'An item in your bag is not valid. Remove it and add it again.');
    }
    const choose = (options, value) => {
      if (!options) return undefined;
      if (!options.includes(value)) throw new HttpError(400, `Choose a valid option for ${product.name}.`);
      return value;
    };
    const size = choose(product.sizes, item.size);
    const color = choose(product.colors, item.color);
    const key = [product.id, size ?? '', color ?? ''].join('_');
    if (seen.has(key)) throw new HttpError(400, 'Your bag lists the same item twice.');
    seen.add(key);
    return { key, productId: product.id, product, quantity, size, color, total: product.price * quantity };
  });
  checkStock(lines);
  return lines;
}

/** Units wanted per product, so two lines of one product (for example two sizes) share its stock. */
function wanted(lines) {
  const units = new Map();
  for (const l of lines) units.set(l.productId, (units.get(l.productId) ?? 0) + l.quantity);
  return units;
}

function checkStock(lines) {
  for (const [id, quantity] of wanted(lines)) {
<<<<<<< HEAD
    const { name, stock } = lines.find((l) => l.productId === id).product;
=======
    const { name, stock, status } = lines.find((l) => l.productId === id).product;
    // An Inactive product is Out of Stock for customers, whatever its stock count.
    if (status === 'inactive') throw new HttpError(409, `${name} is out of stock.`, 'OUT_OF_STOCK');
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    if (stock <= 0) throw new HttpError(409, `${name} is out of stock.`, 'OUT_OF_STOCK');
    if (quantity > stock) throw new HttpError(409, `Only ${stock} of ${name} left in stock.`, 'OUT_OF_STOCK');
  }
}

export function orderRoutes({ db, catalogue, reloadCatalogue }) {
  const find = (id) => db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  /** Another user's order looks exactly like a missing one. */
  const own = (user, id) => {
    const row = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(id, user.id);
    if (!row) throw new HttpError(404, 'Order not found.');
    return row;
  };
  const admin = (req) => {
    const user = authenticate(db, req);
    if (user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.', 'FORBIDDEN');
    return user;
  };

  return [
    ['GET', '/api/delivery/policy', (req, res) => send(res, 200, policy())],
    ['GET', '/api/delivery/quote', (req, res, _params, url) => {
      const amount = Math.max(0, Number(url.searchParams.get('amount')) || 0);
<<<<<<< HEAD
      send(res, 200, quote(url.searchParams.get('pincode'), amount));
=======
      send(res, 200, quote(db, url.searchParams.get('pincode'), amount));
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    }],

    ['GET', '/api/orders', (req, res) => {
      const user = authenticate(db, req);
      send(res, 200, db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY order_date DESC, created_at DESC').all(user.id).map(toOrder));
    }],
    ['GET', '/api/orders/:id', (req, res, { id }) => send(res, 200, toOrder(own(authenticate(db, req), id)))],
    ['POST', '/api/orders', async (req, res) => {
      const user = authenticate(db, req);
      const body = await readJson(req);
      const lines = priceLines(catalogue, body.lines);
      if (!PAYMENTS.includes(body.payment)) throw new HttpError(400, 'Choose a payment method.');
      const input = addressInput(body.address ?? {});

      const net = lines.reduce((sum, l) => sum + l.total, 0);
<<<<<<< HEAD
      const delivery = quote(input.pincode, net);
=======
      const delivery = quote(db, input.pincode, net);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      if (!delivery.serviceable) throw new HttpError(422, delivery.message, 'NOT_SERVICEABLE');
      const subtotal = lines.reduce((sum, l) => sum + l.product.originalPrice * l.quantity, 0);
      const total = net + delivery.charge;
      // Prices include GST: this is the tax contained in what the customer pays (shown on the invoice too).
      const rate = config.invoice.gst.defaultRate;
      const summary = { subtotal, discount: subtotal - net, delivery: delivery.charge, total, tax: Math.round((total * rate) / (100 + rate)), taxRate: rate };

      const row = transaction(db, () => {
        for (const [productId, quantity] of wanted(lines)) {
<<<<<<< HEAD
          const taken = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?').run(quantity, productId, quantity);
=======
          // Checked again inside the transaction: the product may have been made Inactive since the bag was priced.
          const taken = db.prepare("UPDATE products SET stock = stock - ?, sold = sold + ? WHERE id = ? AND stock >= ? AND status = 'active'").run(quantity, quantity, productId, quantity);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
          if (!taken.changes) throw new HttpError(409, 'This item just went out of stock. Please review your bag.', 'OUT_OF_STOCK');
        }
        const address = saveAddress(db, user.id, body.address.id, input);
        let id;
        do id = `CLT-${randomInt(10_000_000, 100_000_000)}`; while (find(id));
        const now = new Date().toISOString();
        db.prepare(`INSERT INTO orders (id, user_id, created_at, order_date, payment, lines_json, summary_json, address_json, delivery_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          id, user.id, now, now, body.payment, JSON.stringify(lines), JSON.stringify(summary), JSON.stringify(address),
<<<<<<< HEAD
          JSON.stringify({ pincode: delivery.pincode, distanceKm: delivery.distanceKm, days: delivery.days }),
=======
          JSON.stringify({ pincode: delivery.pincode, city: delivery.city, distanceKm: delivery.distanceKm, days: delivery.days }),
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
        );
        const placed = find(id);
        issueInvoice(db, toOrder(placed), user); // same transaction: an order never exists without its invoice
        return placed;
      });
      reloadCatalogue();
      send(res, 201, toOrder(row));
    }],
    ['POST', '/api/orders/:id/cancel', (req, res, { id }) => {
      const order = toOrder(own(authenticate(db, req), id));
      if (!canCancel(order)) throw new HttpError(409, 'This order can no longer be cancelled.');
      transaction(db, () => {
        db.prepare('UPDATE orders SET cancelled_at = ? WHERE id = ?').run(new Date().toISOString(), id);
        for (const [productId, quantity] of wanted(order.lines)) {
<<<<<<< HEAD
          db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(quantity, productId);
=======
          db.prepare('UPDATE products SET stock = stock + ?, sold = MAX(sold - ?, 0) WHERE id = ?').run(quantity, quantity, productId);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
        }
      });
      reloadCatalogue();
      send(res, 200, toOrder(find(id)));
    }],

    ['GET', '/api/admin/orders', (req, res) => {
      admin(req);
      send(res, 200, db.prepare('SELECT * FROM orders ORDER BY order_date DESC, created_at DESC').all().map(toOrder));
    }],
    ['GET', '/api/admin/orders/:id/date-history', (req, res, { id }) => {
      admin(req);
      send(res, 200, db.prepare(
        `SELECT c.old_date AS oldDate, c.new_date AS newDate, c.reason, c.changed_at AS changedAt, u.name AS changedBy
         FROM order_date_changes c JOIN users u ON u.id = c.changed_by WHERE c.order_id = ? ORDER BY c.id DESC`,
      ).all(id));
    }],
    ['PATCH', '/api/admin/orders/:id/date', async (req, res, { id }) => {
      const user = admin(req);
      const body = await readJson(req);
      const reason = text(body, 'reason', { max: 200 });
      const row = find(id);
      if (!row) throw new HttpError(404, 'Order not found.');
      if (row.cancelled_at) throw new HttpError(409, 'The date of a cancelled order cannot be changed.');

      const day = body.date;
      const today = istDay(new Date());
      if (!isDay(day)) throw new HttpError(400, 'Enter a valid date.');
      if (day > today) throw new HttpError(400, 'The order date cannot be in the future.');
      if (daysBetween(`${day}T12:00:00Z`, row.created_at) > MAX_BACKDATE_DAYS) {
        throw new HttpError(400, `The order date can be at most ${MAX_BACKDATE_DAYS} days before the order was placed.`);
      }
      if (day === istDay(row.order_date)) throw new HttpError(400, 'Choose a date different from the current one.');
      const returned = db.prepare('SELECT MIN(created_at) AS at FROM return_requests WHERE order_id = ?').get(id).at ?? (row.return_json ? JSON.parse(row.return_json).requestedAt : null);
      if (returned && day > istDay(returned)) throw new HttpError(400, 'The order date cannot be after its return request.');

      let next = moveToDay(row.order_date, day);
      if (Date.parse(next) > Date.now()) next = new Date().toISOString();
      transaction(db, () => {
        db.prepare('UPDATE orders SET order_date = ? WHERE id = ?').run(next, id);
        db.prepare('INSERT INTO order_date_changes (order_id, old_date, new_date, reason, changed_by, changed_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(id, row.order_date, next, reason, user.id, new Date().toISOString());
      });
      send(res, 200, toOrder(find(id)));
    }],
  ];
}
