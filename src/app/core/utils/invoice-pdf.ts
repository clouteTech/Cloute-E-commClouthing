import type { jsPDF } from 'jspdf';
<<<<<<< HEAD
import { Invoice } from '../models/invoice.model';
import { cityLine, paidPrice, productMeta } from './invoice-format';
=======
import { Invoice, InvoiceAddress } from '../models/invoice.model';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
<<<<<<< HEAD
const BRAND: [number, number, number] = [0, 86, 95];
const LINE: [number, number, number] = [209, 213, 219];
const TINT: [number, number, number] = [232, 242, 243];
=======
const BRAND: [number, number, number] = [23, 124, 205];
const LINE: [number, number, number] = [209, 213, 219];
const TINT: [number, number, number] = [243, 246, 250];
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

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

<<<<<<< HEAD
=======
const addressLines = (a: InvoiceAddress) => [a.name, a.line, `${a.city}, ${a.state} - ${a.pincode}`, `Phone: ${a.phone}`];

>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
const companyLines = (invoice: Invoice) => {
  const c = invoice.company;
  return [
    c.legalName,
    [c.addressLine, c.city, c.state, c.pincode].filter(Boolean).join(', '),
    c.gstin ? `GSTIN: ${c.gstin}` : '',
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

<<<<<<< HEAD
  const t = invoice.totals;
  text(t.totalTax ? 'TAX INVOICE' : 'INVOICE', right, 18, 17, 'bold', BRAND, 'right');
  text(invoice.invoiceNumber, right, 24.5, 11, 'bold', INK, 'right');
  text(`Date: ${date(invoice.invoiceDate)}`, right, 29.5, 9, 'normal', MUTED, 'right');
  if (invoice.status === 'Cancelled') text('CANCELLED', right, 34, 10, 'bold', [185, 28, 28], 'right');
=======
  text('TAX INVOICE', right, 18, 17, 'bold', INK, 'right');
  text(invoice.invoiceNumber, right, 24.5, 11, 'bold', INK, 'right');
  text(`Date: ${date(invoice.invoiceDate)}`, right, 29.5, 9, 'normal', MUTED, 'right');
  text(`Status: ${invoice.status}`, right, 34, 9, 'bold', invoice.status === 'Cancelled' ? [185, 28, 28] : [4, 120, 87], 'right');
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

  y = Math.max(y, 38) + 2;
  doc.setDrawColor(...BRAND).setLineWidth(0.6).line(MARGIN, y, right, y);
  y += 6;

<<<<<<< HEAD
  // ---- Bill to | Ship to | Order details
  const column = (width - MARGIN * 2) / 3;
  const colB = MARGIN + column;
  const colC = MARGIN + column * 2;
  text('BILL TO', MARGIN, y, 8.5, 'bold', BRAND);
  text('SHIP TO', colB, y, 8.5, 'bold', BRAND);
  text('ORDER DETAILS', colC, y, 8.5, 'bold', BRAND);
  const { customer, billingAddress: bill, shippingAddress: ship } = invoice;
  const billEnd = block(
    [customer.name || 'Name not recorded', customer.email, customer.mobile ? `Mobile: ${customer.mobile}` : '', bill.line, cityLine(bill)].filter(Boolean),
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
    invoice.orderStatus ? `Order status: ${invoice.orderStatus}` : '',
    invoice.deliveryStatus ? `Delivery: ${invoice.deliveryStatus}` : '',
  ].filter(Boolean);
  const detailsEnd = block(details, colC, y + 5, column);
  y = Math.max(billEnd, shipEnd, detailsEnd) + 3;
=======
  // ---- Invoice details | customer
  const half = (width - MARGIN * 2) / 2;
  const colB = MARGIN + half + 4;
  text('INVOICE DETAILS', MARGIN, y, 8.5, 'bold', BRAND);
  text('CUSTOMER', colB, y, 8.5, 'bold', BRAND);
  const details: [string, string][] = [
    ['Invoice Number', invoice.invoiceNumber],
    ['Invoice Date', date(invoice.invoiceDate)],
    ['Order ID', invoice.orderId],
    ['Order Date', date(invoice.orderDate)],
    ['Payment Method', invoice.payment.method],
    ['Payment Status', invoice.payment.status],
    ['Invoice Status', invoice.status],
    ['Place of Supply', invoice.placeOfSupply],
  ];
  const customer: [string, string][] = [
    ['Name', invoice.customer.name],
    ['Customer ID', invoice.customer.code],
    ['Email', invoice.customer.email],
    ['Mobile', invoice.customer.mobile],
  ];
  const pairs = (rows: [string, string][], x: number, top: number, labelWidth: number, maxWidth: number) => {
    let at = top;
    for (const [label, value] of rows) {
      text(label, x, at, 8.5, 'normal', MUTED);
      const parts = doc.setFont(FONT, 'bold').setFontSize(9).splitTextToSize(value || '-', maxWidth - labelWidth) as string[];
      parts.forEach((part, i) => text(part, x + labelWidth, at + i * 4, 9, 'bold'));
      at += 4.6 + (parts.length - 1) * 4;
    }
    return at;
  };
  const detailsEnd = pairs(details, MARGIN, y + 5, 30, half - 4);
  const customerEnd = pairs(customer, colB, y + 5, 24, half - 4);
  y = Math.max(detailsEnd, customerEnd) + 2;

  // ---- Addresses
  const boxTop = y;
  text('BILLING ADDRESS', MARGIN, boxTop + 3, 8.5, 'bold', BRAND);
  text('SHIPPING ADDRESS', colB, boxTop + 3, 8.5, 'bold', BRAND);
  const billEnd = block([...addressLines(invoice.billingAddress), `PIN Code: ${invoice.billingAddress.pincode}`], MARGIN, boxTop + 8, half - 6);
  const shipEnd = block([...addressLines(invoice.shippingAddress), `PIN Code: ${invoice.shippingAddress.pincode}`], colB, boxTop + 8, half - 6);
  y = Math.max(billEnd, shipEnd) + 3;
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

  // ---- Products
  const IMAGE = 12;
  autoTable(doc, {
    startY: y,
    margin: { top: 22, left: MARGIN, right: MARGIN, bottom: 18 },
<<<<<<< HEAD
    theme: 'striped',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: { font: FONT, fontSize: 9, textColor: INK, lineColor: LINE, cellPadding: 2, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: IMAGE + 4 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 30, halign: 'right' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 30, halign: 'right' },
    },
    head: [['', 'Product', 'Unit Price', 'Quantity', 'Total']],
    body: invoice.lines.map((l) => [
      '',
      [l.name, l.variant, productMeta(l)].filter(Boolean).join('\n'),
      formatInr(paidPrice(l)) + (l.discount ? `\nMRP ${formatInr(l.unitPrice)}` : ''),
      String(l.quantity),
      formatInr(l.total),
    ]),
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) data.cell.styles.minCellHeight = IMAGE + 3;
      if (data.section === 'head' && (data.column.index === 2 || data.column.index === 4)) data.cell.styles.halign = 'right';
      if (data.section === 'head' && data.column.index === 3) data.cell.styles.halign = 'center';
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 0) return;
=======
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: { font: FONT, fontSize: 8.5, textColor: INK, lineColor: LINE, lineWidth: 0.2, cellPadding: 1.8, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: IMAGE + 4, halign: 'center' },
      3: { cellWidth: 11, halign: 'center' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 21, halign: 'right' },
      6: { cellWidth: 24, halign: 'right' },
      7: { cellWidth: 25, halign: 'right' },
    },
    head: [['S.No', 'Product Name', 'Image', 'Qty', 'Unit Price', 'Discount', 'Tax (GST)', 'Total']],
    body: invoice.lines.map((l) => [
      String(l.sno),
      l.variant ? `${l.name}\n${l.variant}` : l.name,
      '',
      String(l.quantity),
      formatInr(l.unitPrice),
      l.discount ? `-${formatInr(l.discount)}` : formatInr(0),
      `${formatInr(l.tax)}\n(${l.gstRate}%)`,
      formatInr(l.total),
    ]),
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 2) data.cell.styles.minCellHeight = IMAGE + 3;
      if (data.section === 'head' && data.column.index === 1) data.cell.styles.halign = 'left';
      if (data.section === 'head' && data.column.index >= 4) data.cell.styles.halign = 'right';
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 2) return;
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      const image = thumbnails.get(invoice.lines[data.row.index].image);
      if (!image) return;
      const scale = Math.min(IMAGE / image.width, IMAGE / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      doc.addImage(image.data, 'JPEG', data.cell.x + (data.cell.width - w) / 2, data.cell.y + (data.cell.height - h) / 2, w, h);
    },
  });
  const afterTable = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

<<<<<<< HEAD
  // ---- Totals
  const totalsWidth = 84;
  const emphasis = { fontStyle: 'bold' as const, fontSize: 11, fillColor: TINT, textColor: BRAND };
  const taxRows: [string, string][] = !t.totalTax
    ? []
    : [
        ['Taxable Amount (included)', formatInr(t.taxableAmount)],
        ...(t.igst ? ([['IGST (included)', formatInr(t.igst)]] as [string, string][]) : ([['CGST (included)', formatInr(t.cgst)], ['SGST (included)', formatInr(t.sgst)]] as [string, string][])),
      ];
=======
  // ---- Totals (right) and the tax breakdown
  const t = invoice.totals;
  const totalsWidth = 84;
  const single = t.gstSummary.length === 1 ? t.gstSummary[0].rate : null; // a rate is named only when there is just one
  const rate = (share: number) => (single === null ? '' : ` (${single * share}%)`);
  const gstRows: [string, string][] = t.igst
    ? [[`IGST${rate(1)}`, formatInr(t.igst)]]
    : [[`CGST${rate(0.5)}`, formatInr(t.cgst)], [`SGST${rate(0.5)}`, formatInr(t.sgst)]];
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  autoTable(doc, {
    startY: afterTable() + 5,
    margin: { top: 22, left: width - MARGIN - totalsWidth, right: MARGIN, bottom: 18 },
    theme: 'plain',
<<<<<<< HEAD
    pageBreak: 'avoid',
    styles: { font: FONT, fontSize: 9, textColor: INK, cellPadding: { top: 1.3, bottom: 1.3, left: 2, right: 2 } },
    columnStyles: { 0: { cellWidth: 50 }, 1: { halign: 'right' } },
    body: [
      ['Subtotal (MRP)', formatInr(t.subtotal)],
      ['Discount', t.discount ? `-${formatInr(t.discount)}` : formatInr(0)],
      ['Delivery Charges', t.shipping ? formatInr(t.shipping) : 'FREE'],
      [{ content: 'Grand Total', styles: emphasis }, { content: formatInr(t.grandTotal), styles: emphasis }],
      ...taxRows,
      ...(t.totalTax ? [] : [[{ content: 'Inclusive of all taxes.', colSpan: 2, styles: { fontSize: 8, textColor: MUTED, halign: 'right' as const } }]]),
    ],
  });

=======
    rowPageBreak: 'avoid',
    styles: { font: FONT, fontSize: 9, textColor: INK, cellPadding: { top: 1.3, bottom: 1.3, left: 2, right: 2 } },
    columnStyles: { 0: { cellWidth: 52 }, 1: { halign: 'right' } },
    body: [
      ['Subtotal (at original price)', formatInr(t.subtotal)],
      ['Product Discount', t.discount ? `-${formatInr(t.discount)}` : formatInr(0)],
      [`Shipping Charges (incl. GST)`, t.shipping ? formatInr(t.shipping) : 'FREE'],
      [{ content: 'Grand Total', styles: { fontStyle: 'bold', fontSize: 11, fillColor: TINT, textColor: BRAND } }, { content: formatInr(t.grandTotal), styles: { fontStyle: 'bold', fontSize: 11, fillColor: TINT, textColor: BRAND } }],
      [{ content: 'GST included in the total', colSpan: 2, styles: { fontStyle: 'bold', fontSize: 8.5, textColor: MUTED, cellPadding: { top: 3, bottom: 0.8, left: 2, right: 2 } } }],
      [`Taxable Amount`, formatInr(t.taxableAmount)],
      ...gstRows,
      [{ content: 'Total GST', styles: { fontStyle: 'bold' } }, { content: formatInr(t.totalTax), styles: { fontStyle: 'bold' } }],
    ],
  });

  autoTable(doc, {
    startY: afterTable() + 5,
    margin: { top: 22, left: MARGIN, right: MARGIN, bottom: 18 },
    theme: 'grid',
    rowPageBreak: 'avoid',
    styles: { font: FONT, fontSize: 8.5, textColor: INK, lineColor: LINE, lineWidth: 0.2, cellPadding: 1.6 },
    headStyles: { fillColor: TINT, textColor: INK, fontStyle: 'bold' },
    columnStyles: { 0: { halign: 'center' }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    head: [['GST Rate', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total GST']],
    body: t.gstSummary.map((r) => [`${r.rate}%`, formatInr(r.taxableValue), formatInr(r.cgst), formatInr(r.sgst), formatInr(r.igst), formatInr(r.tax)]),
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index > 0) data.cell.styles.halign = 'right';
      if (data.section === 'head' && data.column.index === 0) data.cell.styles.halign = 'center';
    },
  });

>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  // ---- Payment, terms, thank-you (kept together; moves to a new page if it will not fit)
  let at = afterTable() + 8;
  const terms = invoice.terms.map((term, i) => `${i + 1}. ${term}`);
  doc.setFont(FONT, 'normal').setFontSize(8.5);
  const termRows = terms.reduce((n, term) => n + (doc.splitTextToSize(term, width - MARGIN * 2) as string[]).length, 0);
<<<<<<< HEAD
  const needed = 5 + termRows * 3.9 + 4 + 8; // heading, terms, gap, thank-you line
=======
  const needed = 12 + 5 + termRows * 3.9 + 4 + 8; // payment, heading, terms, gap, thank-you line
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  if (at + needed > height - 18) {
    doc.addPage();
    at = 24;
  }
<<<<<<< HEAD
  text('TERMS AND CONDITIONS', MARGIN, at, 8.5, 'bold', BRAND);
  at = block(terms, MARGIN, at + 5, width - MARGIN * 2, 8.5, MUTED) + 4;
  doc.setTextColor(...BRAND).setFont(FONT, 'bold').setFontSize(11);
  doc.text('Thank you for shopping with Cloute!', width / 2, at + 2, { align: 'center' });
=======
  text('PAYMENT INFORMATION', MARGIN, at, 8.5, 'bold', BRAND);
  text(`Method: ${invoice.payment.method}     Status: ${invoice.payment.status}     Amount: ${formatInr(t.grandTotal)}`, MARGIN, at + 5, 9);
  at += 12;
  text('TERMS AND CONDITIONS', MARGIN, at, 8.5, 'bold', BRAND);
  at = block(terms, MARGIN, at + 5, width - MARGIN * 2, 8.5, MUTED) + 4;
  doc.setTextColor(...BRAND).setFont(FONT, 'bold').setFontSize(11);
  doc.text(`Thank you for shopping with ${invoice.company.name}!`, width / 2, at + 2, { align: 'center' });
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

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
