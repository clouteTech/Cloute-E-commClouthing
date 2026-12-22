import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const envFile = join(SERVER_ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile); // variables already set in the shell win

const number = (name, fallback) => {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${name} must be a positive number`);
  return parsed;
};

const delivery = JSON.parse(readFileSync(join(SERVER_ROOT, 'config/delivery.json'), 'utf8'));
const invoice = JSON.parse(readFileSync(join(SERVER_ROOT, 'config/invoice.json'), 'utf8'));
// Company details can be overridden from server/.env, so a GSTIN never has to be committed.
const company = {
  ...invoice.company,
  ...Object.fromEntries(
    [['gstin', 'COMPANY_GSTIN'], ['addressLine', 'COMPANY_ADDRESS'], ['pincode', 'COMPANY_PINCODE'], ['email', 'COMPANY_EMAIL'], ['phone', 'COMPANY_PHONE']]
      .filter(([, name]) => process.env[name]).map(([key, name]) => [key, process.env[name].trim()]),
  ),
};
const dbPath = process.env.DB_PATH || './data/cloute.db';

export const config = {
  port: number('PORT', 3000),
  host: process.env.HOST || '127.0.0.1',
  dbPath: dbPath === ':memory:' ? dbPath : resolve(SERVER_ROOT, dbPath),
  sessionHours: number('SESSION_HOURS', 8),
  admin: {
    name: process.env.ADMIN_NAME || 'Store Admin',
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
  },
  warehousePincode: process.env.WAREHOUSE_PINCODE || '560001',
  roadFactor: number('ROAD_FACTOR', 1.3),
  freeDeliveryFrom: number('FREE_DELIVERY_FROM', 500),
  freeDeliveryMaxKm: number('FREE_DELIVERY_MAX_KM', 150),
  slabs: [...delivery.slabs].sort((a, b) => a.maxKm - b.maxKm),
  blockedPrefixes: delivery.blockedPrefixes,
  invoice: { ...invoice, company },
  staticDir: resolve(SERVER_ROOT, '../dist/cloute-ecommerce/browser'),
};
