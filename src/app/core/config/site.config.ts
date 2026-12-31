import invoiceSettings from '../../../../server/config/invoice.json';

const { email, phone, website } = invoiceSettings.company;

/**
 * The store's public web address and customer support contacts, shown in the footer, on the Contact page and on invoices.
 * Set them once in server/config/invoice.json (company.website, company.email, company.phone). An empty email or phone
 * is simply not shown.
 */
export const SITE = {
  domain: website || 'cloute.in',
  url: `https://${website || 'cloute.in'}`,
  supportEmail: email.trim(),
  supportPhone: phone.trim(),
  /** For a tel: link: digits and a leading +. */
  supportPhoneHref: phone.replace(/[^\d+]/g, ''),
} as const;
