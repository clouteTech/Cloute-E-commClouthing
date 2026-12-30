import type { jsPDF } from 'jspdf';
import { Invoice } from '../models/invoice.model';
import {
  TAX_LABEL, cityLine, columnRate, hasGst, isIntraState, paidPrice, percent, productMeta, sellerGstin, taxColumns, taxSummaryRows,
} from './invoice-format';
import { findState, stateWithCode } from '../tax/gst-states';
import { formatInr } from './money';

// Loaded on demand (see InvoiceService.download), so the PDF library is not part of the main bundle.
const FONT = 'CloutInvoice';
const FONT_FILES = [
  { style: 'normal', url: '/assets/fonts/carlito-Regular-subset.ttf' },
  { style: 'bold', url: '/assets/fonts/carlito-Bold-subset.ttf' },
] as const;
const LOGO_URL = '/assets/images/logo/cloute-technologies.png';

const MARGIN = 14;
const INK: [number, number, number] = [31, 41, 55];
const MUTED: [number, number, number] = [107, 114, 128];
const BRAND: [number, number, number] = [0, 86, 95];
const LINE: [number, number, number] = [209, 213, 219];
const TINT: [number, number, number] = [232, 242, 243];

const fontCache = new Map<string, Promise<string>>();

async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.arrayBuffer();
}

function base64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const loadFont = (url: string) => {
  if (!fontCache.has(url)) {
    fontCache.set(url, fetchBytes(url).then(base64).catch((error) => { fontCache.delete(url); throw error; }));
  }
  return fontCache.get(url)!;
};

/** An image as a data URL jsPDF can embed (it cannot read WebP). Resolves null if the image will not load. */
function loadImage(url: string, type: 'image/png' | 'image/jpeg'): Promise<{ data: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d')!;
        if (type === 'image/jpeg') {
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.drawImage(image, 0, 0);
        resolve({ data: canvas.toDataURL(type, 0.85), width: canvas.width, height: canvas.height });
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

const date = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(iso));

const companyLines = (invoice: Invoice) => {
  const c = invoice.company;
  const state = findState(c.state);
  return [
    c.legalName,
    [c.addressLine, c.city, c.state, c.pincode].filter(Boolean).join(', '),
    hasGst(invoice) ? `State: ${state ? stateWithCode(state) : c.state || 'Not configured'}` : '',
    hasGst(invoice) ? `GSTIN: ${sellerGstin(invoice)}` : c.gstin ? `GSTIN: ${c.gstin}` : '',
    [c.email, c.phone].filter(Boolean).join('  |  '),
  ].filter(Boolean);
};

/** The invoice as a PDF document. */
export async function buildInvoicePdf(invoice: Invoice): Promise<jsPDF> {
  const [{ jsPDF }, { default: autoTable }, regular, bold, logo] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    loadFont(FONT_FILES[0].url),
    loadFont(FONT_FILES[1].url),
    loadImage(LOGO_URL, 'image/png'),
  ]);
  const thumbnails = new Map(
    await Promise.all(
      [...new Set(invoice.lines.map((l) => l.image))].map(async (src) => [src, await loadImage(src, 'image/jpeg')] as const),
    ),
  );

  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `Invoice ${invoice.invoiceNumber}`, subject: `Order ${invoice.orderId}`, author: invoice.company.name });
  FONT_FILES.forEach(({ style }, i) => {
    const file = `${FONT}-${style}.ttf`;
    doc.addFileToVFS(file, i === 0 ? regular : bold);
    doc.addFont(file, FONT, style);
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const right = width - MARGIN;
  const text = (value: string, x: number, y: number, size = 9, style: 'normal' | 'bold' = 'normal', color = INK, align: 'left' | 'right' = 'left') => {
    doc.setFont(FONT, style).setFontSize(size).setTextColor(...color);
    doc.text(value, x, y, { align });
  };
  /** Wraps `lines` to `maxWidth` and returns the y after the last line. */
  const block = (lines: string[], x: number, y: number, maxWidth: number, size = 9, color = INK) => {
    doc.setFont(FONT, 'normal').setFontSize(size).setTextColor(...color);
    for (const line of lines) {
      for (const part of doc.splitTextToSize(line, maxWidth) as string[]) {
        doc.text(part, x, y);
        y += size * 0.45;
      }
    }
    return y;
  };

  // ---- Header: brand on the left, invoice identity on the right
  let top = 12;
  if (logo) {
    const logoWidth = 52;
    const logoHeight = (logoWidth * logo.height) / logo.width;
    doc.addImage(logo.data, 'PNG', MARGIN, top, logoWidth, logoHeight);
    top += logoHeight + 4;
  }
  let y = block(companyLines(invoice), MARGIN, top + 3, 100, 8.5, MUTED);

  const t = invoice.totals;
  const gst = hasGst(invoice);
  const intra = isIntraState(invoice);
  const exclusive = invoice.taxMode === 'exclusive';
  const columns = taxColumns(invoice);
  text(t.totalTax ? 'TAX INVOICE' : 'INVOICE', right, 18, 17, 'bold', BRAND, 'right');
  text(invoice.invoiceNumber, right, 24.5, 11, 'bold', INK, 'right');
  text(`Date: ${date(invoice.invoiceDate)}`, right, 29.5, 9, 'normal', MUTED, 'right');
  if (invoice.status === 'Cancelled') text('CANCELLED', right, 34, 10, 'bold', [185, 28, 28], 'right');

  y = Math.max(y, 38) + 2;
  doc.setDrawColor(...BRAND).setLineWidth(0.6).line(MARGIN, y, right, y);
  y += 6;

  // ---- Bill to | Ship to | Order details
  const column = (width - MARGIN * 2) / 3;
  const colB = MARGIN + column;
  const colC = MARGIN + column * 2;
  text('BILL TO', MARGIN, y, 8.5, 'bold', BRAND);
  text('SHIP TO', colB, y, 8.5, 'bold', BRAND);
  text('ORDER DETAILS', colC, y, 8.5, 'bold', BRAND);
  const { customer, billingAddress: bill, shippingAddress: ship } = invoice;
  const billEnd = block(
    [
      customer.name || 'Name not recorded', customer.mobile ? `Mobile: ${customer.mobile}` : '', customer.email, bill.line, cityLine(bill),
      customer.gstin ? `GSTIN: ${customer.gstin}` : '',
    ].filter(Boolean),
    MARGIN, y + 5, column - 5,
  );
  const shipEnd = block(
    [ship.name || 'Name not recorded', ship.line, cityLine(ship), ship.phone ? `Phone: ${ship.phone}` : ''].filter(Boolean),
    colB, y + 5, column - 5,
  );
  const details = [
    `Order ID: ${invoice.orderId}`,
    `Order date: ${date(invoice.orderDate)}`,
    `Payment: ${invoice.payment.method}`,
    `Pay status: ${invoice.payment.status}`,
    ...(gst
      ? [`Customer state: ${ship.state}`, `Place of supply: ${invoice.placeOfSupply}`, `Tax type: ${intra ? 'Intra-state (CGST + SGST)' : 'Inter-state (IGST)'}`]
      : [t.totalTax ? `Place of supply: ${invoice.placeOfSupply}` : '']),
    customer.code ? `Customer ID: ${customer.code}` : '',
    invoice.orderStatus ? `Order status: ${invoice.orderStatus}` : '',
    invoice.deliveryStatus ? `Delivery: ${invoice.deliveryStatus}` : '',
  ].filter(Boolean);
  const detailsEnd = block(details, colC, y + 5, column);
  y = Math.max(billEnd, shipEnd, detailsEnd) + 3;

  // ---- Products: the same columns as the invoice page
  const IMAGE = 12;
  type Column = { head: string; width: number | 'auto'; align: 'left' | 'right' | 'center'; cell: (l: Invoice['lines'][number]) => string };
  const productColumns: Column[] = [
    { head: '', width: IMAGE + 4, align: 'left', cell: () => '' },
    {
      head: 'Product', width: 'auto', align: 'left',
      cell: (l) => [l.name, l.variant, productMeta(l), !gst && t.totalTax ? `GST ${l.gstRate}%: ${formatInr(l.tax)}` : ''].filter(Boolean).join('\n'),
    },
    ...(gst ? [{ head: 'HSN', width: 12, align: 'left', cell: (l) => l.hsn ?? '' } as Column] : []),
    { head: 'Unit Price', width: gst ? 21 : 30, align: 'right', cell: (l) => formatInr(paidPrice(l)) + (l.discount ? `\nMRP ${formatInr(l.unitPrice)}` : '') },
    { head: 'Qty', width: gst ? 9 : 20, align: 'center', cell: (l) => String(l.quantity) },
    ...(gst
      ? [
          { head: 'GST Rate', width: 12, align: 'center', cell: (l) => `${l.gstRate}%` } as Column,
          { head: 'Taxable Amount', width: 21, align: 'right', cell: (l) => formatInr(l.taxableValue) } as Column,
          ...columns.map((c) => ({ head: TAX_LABEL[c], width: 19, align: 'right', cell: (l) => `${formatInr(l[c])}\n${percent(columnRate(l.gstRate, c))}` }) as Column),
        ]
      : []),
    { head: 'Total', width: gst ? 22 : 30, align: 'right', cell: (l) => formatInr(l.total) },
  ];
  autoTable(doc, {
    startY: y,
    margin: { top: 22, left: MARGIN, right: MARGIN, bottom: 18 },
    theme: 'striped',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: { font: FONT, fontSize: gst ? 8 : 9, textColor: INK, lineColor: LINE, cellPadding: gst ? 1.6 : 2, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold' },
    columnStyles: Object.fromEntries(productColumns.map((c, i) => [i, { cellWidth: c.width, halign: c.align }])),
    head: [productColumns.map((c) => c.head)],
    body: invoice.lines.map((l) => productColumns.map((c) => c.cell(l))),
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) data.cell.styles.minCellHeight = IMAGE + 3;
      if (data.section === 'head') data.cell.styles.halign = productColumns[data.column.index].align;
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 0) return;
      const image = thumbnails.get(invoice.lines[data.row.index].image);
      if (!image) return;
      const scale = Math.min(IMAGE / image.width, IMAGE / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      doc.addImage(image.data, 'JPEG', data.cell.x + (data.cell.width - w) / 2, data.cell.y + (data.cell.height - h) / 2, w, h);
    },
  });
  const afterTable = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const summaryTop = afterTable() + 5;

  // ---- GST summary on the left, totals on the right, as on the invoice page
  const totalsWidth = 84;
  let summaryEnd = summaryTop;
  if (gst && t.gstSummary.length) {
    text('GST SUMMARY', MARGIN, summaryTop + 3, 8.5, 'bold', BRAND);
    autoTable(doc, {
      startY: summaryTop + 5,
      margin: { top: 22, left: MARGIN, right: MARGIN + totalsWidth + 6, bottom: 18 },
      theme: 'grid',
      pageBreak: 'avoid',
      styles: { font: FONT, fontSize: 8, textColor: INK, lineColor: LINE, lineWidth: 0.2, cellPadding: 1.4, halign: 'right' },
      headStyles: { fillColor: TINT, textColor: INK, fontStyle: 'bold' },
      columnStyles: { 0: { halign: 'center' } },
      head: [['GST Rate', 'Taxable Value', ...columns.map((c) => TAX_LABEL[c]), 'Total GST']],
      body: t.gstSummary.map((r) => [
        `${r.rate}%`, formatInr(r.taxableValue), ...columns.map((c) => `${formatInr(r[c])}\n${percent(columnRate(r.rate, c))}`), formatInr(r.tax),
      ]),
    });
    summaryEnd = afterTable();
  }

  const emphasis = { fontStyle: 'bold' as const, fontSize: 11, fillColor: TINT, textColor: BRAND };
  const strong = { fontStyle: 'bold' as const };
  type Row = [string | { content: string; styles?: object; colSpan?: number }, ...({ content: string; styles?: object } | string)[]];
  const taxRows: Row[] = taxSummaryRows(invoice).map((r) => [r.label, formatInr(r.amount)]);
  const gstBlock: Row[] = [
    [{ content: 'Taxable Amount', styles: strong }, { content: formatInr(t.taxableAmount), styles: strong }],
    ...taxRows,
    [{ content: 'Total GST', styles: strong }, { content: formatInr(t.totalTax), styles: strong }],
  ];
  autoTable(doc, {
    startY: summaryTop,
    margin: { top: 22, left: width - MARGIN - totalsWidth, right: MARGIN, bottom: 18 },
    theme: 'plain',
    pageBreak: 'avoid',
    styles: { font: FONT, fontSize: 9, textColor: INK, cellPadding: { top: 1.3, bottom: 1.3, left: 2, right: 2 } },
    columnStyles: { 0: { cellWidth: 50 }, 1: { halign: 'right' } },
    body: [
      ['Subtotal (MRP)', formatInr(t.subtotal)],
      ['Discount', t.discount ? `-${formatInr(t.discount)}` : formatInr(0)],
      ...(exclusive ? gstBlock : []),
      ['Delivery Charges', t.shipping ? formatInr(t.shipping) : 'FREE'],
      [{ content: 'Grand Total', styles: emphasis }, { content: formatInr(t.grandTotal), styles: emphasis }],
      ...(!exclusive && t.totalTax
        ? [[{ content: 'GST INCLUDED IN THE TOTAL', colSpan: 2, styles: { fontSize: 8, fontStyle: 'bold' as const, textColor: MUTED } }] as Row, ...gstBlock]
        : []),
      ...(!gst ? [[{ content: 'Inclusive of all taxes.', colSpan: 2, styles: { fontSize: 8, textColor: MUTED, halign: 'right' as const } }] as Row] : []),
    ],
  });
  const totalsEnd = afterTable();
  (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY = Math.max(summaryEnd, totalsEnd);

  // ---- Payment, terms, thank-you (kept together; moves to a new page if it will not fit)
  let at = afterTable() + 8;
  const terms = invoice.terms.map((term, i) => `${i + 1}. ${term}`);
  doc.setFont(FONT, 'normal').setFontSize(8.5);
  const termRows = terms.reduce((n, term) => n + (doc.splitTextToSize(term, width - MARGIN * 2) as string[]).length, 0);
  const needed = 5 + termRows * 3.9 + 4 + 8; // heading, terms, gap, thank-you line
  if (at + needed > height - 18) {
    doc.addPage();
    at = 24;
  }
  text('TERMS AND CONDITIONS', MARGIN, at, 8.5, 'bold', BRAND);
  at = block(terms, MARGIN, at + 5, width - MARGIN * 2, 8.5, MUTED) + 4;
  doc.setTextColor(...BRAND).setFont(FONT, 'bold').setFontSize(11);
  doc.text('Thank you for shopping with Cloute!', width / 2, at + 2, { align: 'center' });

  // ---- Running header on later pages, footer on every page
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    if (page > 1) {
      text(`${invoice.company.name}  |  Invoice ${invoice.invoiceNumber}  |  Order ${invoice.orderId}`, MARGIN, 12, 8.5, 'normal', MUTED);
      doc.setDrawColor(...LINE).setLineWidth(0.2).line(MARGIN, 14, right, 14);
    }
    text('This is a computer-generated invoice.', MARGIN, height - 8, 8, 'normal', MUTED);
    text(`Page ${page} of ${pages}`, right, height - 8, 8, 'normal', MUTED, 'right');
  }
  return doc;
}

/** Builds the PDF and saves it as Invoice-INV-2026-0001.pdf. */
export async function downloadInvoicePdf(invoice: Invoice): Promise<void> {
  const doc = await buildInvoicePdf(invoice);
  doc.save(`Invoice-${invoice.invoiceNumber}.pdf`);
}
