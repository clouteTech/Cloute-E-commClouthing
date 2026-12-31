/**
 * Delivery charge by location, in one place, kept separate from warehouse assignment. Change the districts or charges
 * here and the cart, checkout, order, invoice and policy text all follow. There is no free delivery.
 * Delivery days are not set here: each pincode's days come from the Pincode Master (admin: Masters > Pincode Master).
 *
 * A pincode is "nearby" when its district (from the Pincode Master) is listed below; every other pincode, and any
 * location that cannot be classified, is "distant".
 */
export type DeliveryZone = 'nearby' | 'distant';

export interface ZoneRule {
  label: string;
  /** Delivery charge for the whole order, in rupees. */
  charge: number;
}

export const DELIVERY_ZONES: Record<DeliveryZone, ZoneRule> = {
  nearby: { label: 'Bengaluru and Chennai', charge: 60 },
  distant: { label: 'Other locations', charge: 120 },
};

/** Districts of the Pincode Master that count as nearby, written exactly as the master writes them. */
export const NEARBY_DISTRICTS: readonly string[] = ['Bengaluru Urban', 'Bengaluru Rural', 'Chennai'];

const NEARBY = new Set(NEARBY_DISTRICTS.map((d) => d.toLowerCase()));

/** Nearby when the district is listed above; otherwise (unknown included) distant. */
export function zoneFor(district: string | null | undefined): DeliveryZone {
  return district && NEARBY.has(district.trim().toLowerCase()) ? 'nearby' : 'distant';
}
