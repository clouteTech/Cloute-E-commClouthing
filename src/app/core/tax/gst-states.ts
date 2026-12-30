import { GstError, SupplyType } from './gst';

export interface GstState {
  name: string;
  /** Two-digit GST state code, also the first two digits of a GSTIN. */
  code: string;
}

/** States and union territories with their GST state codes. */
export const GST_STATES: readonly GstState[] = [
  { name: 'Andaman and Nicobar Islands', code: '35' }, { name: 'Andhra Pradesh', code: '37' },
  { name: 'Arunachal Pradesh', code: '12' }, { name: 'Assam', code: '18' }, { name: 'Bihar', code: '10' },
  { name: 'Chandigarh', code: '04' }, { name: 'Chhattisgarh', code: '22' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', code: '26' }, { name: 'Delhi', code: '07' }, { name: 'Goa', code: '30' },
  { name: 'Gujarat', code: '24' }, { name: 'Haryana', code: '06' }, { name: 'Himachal Pradesh', code: '02' },
  { name: 'Jammu and Kashmir', code: '01' }, { name: 'Jharkhand', code: '20' }, { name: 'Karnataka', code: '29' },
  { name: 'Kerala', code: '32' }, { name: 'Ladakh', code: '38' }, { name: 'Lakshadweep', code: '31' },
  { name: 'Madhya Pradesh', code: '23' }, { name: 'Maharashtra', code: '27' }, { name: 'Manipur', code: '14' },
  { name: 'Meghalaya', code: '17' }, { name: 'Mizoram', code: '15' }, { name: 'Nagaland', code: '13' },
  { name: 'Odisha', code: '21' }, { name: 'Puducherry', code: '34' }, { name: 'Punjab', code: '03' },
  { name: 'Rajasthan', code: '08' }, { name: 'Sikkim', code: '11' }, { name: 'Tamil Nadu', code: '33' },
  { name: 'Telangana', code: '36' }, { name: 'Tripura', code: '16' }, { name: 'Uttar Pradesh', code: '09' },
  { name: 'Uttarakhand', code: '05' }, { name: 'West Bengal', code: '19' },
];

const key = (name: string) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z]/g, '');

/** Other spellings customers type. */
const ALIASES: Record<string, string> = {
  newdelhi: 'Delhi', nctofdelhi: 'Delhi', orissa: 'Odisha', pondicherry: 'Puducherry', uttaranchal: 'Uttarakhand',
  tn: 'Tamil Nadu', ka: 'Karnataka', mh: 'Maharashtra', jandk: 'Jammu and Kashmir', andamanandnicobar: 'Andaman and Nicobar Islands',
  dadraandnagarhaveli: 'Dadra and Nagar Haveli and Daman and Diu', damananddiu: 'Dadra and Nagar Haveli and Daman and Diu',
};

const BY_KEY = new Map(GST_STATES.map((s) => [key(s.name), s]));

/** The state a typed name means, whatever its case or spelling of "and"; undefined if it is not one. */
export function findState(name: string | null | undefined): GstState | undefined {
  const k = key(name ?? '');
  return k ? BY_KEY.get(k) ?? BY_KEY.get(key(ALIASES[k] ?? '')) : undefined;
}

/** Same state: CGST + SGST. Different states: IGST. Refuses when either state is missing or not recognised. */
export function supplyTypeFor(sellerState: string, buyerState: string): SupplyType {
  const seller = findState(sellerState);
  if (!seller) throw new GstError("The seller's state is not set, so GST cannot be worked out. Set company.state in the invoice settings.");
  const buyer = findState(buyerState);
  if (!buyer) throw new GstError(buyerState?.trim() ? `"${buyerState}" is not a state of India, so GST cannot be worked out.` : 'The delivery address has no state, so GST cannot be worked out.');
  return seller.code === buyer.code ? 'intra-state' : 'inter-state';
}

/** "Karnataka (29)" */
export const stateWithCode = (state: GstState) => `${state.name} (${state.code})`;

export { GSTIN_PATTERN } from './gst';
