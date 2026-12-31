export interface DeliveryQuote {
  pincode: string;
  serviceable: boolean;
  message: string;
  /** City of the pincode (Pincode Master); its district when no city is set. */
  city?: string;
  locationName?: string;
  /** Warehouse the Pincode Master assigns; customers are not shown it, the order records it. */
  warehouseId?: string;
  warehouseName?: string;
  warehouseCity?: string;
  /** Demo store: nearby (3 days) or distant (7 days), from config/delivery-zones.ts. */
  zone?: 'nearby' | 'distant';
  /** From the Pincode Master, when its file lists post offices. */
  postOffice?: string;
  district?: string;
  state?: string;
  distanceKm?: number;
  /** Charge for the amount the quote was asked for. */
  charge?: number;
  standardCharge?: number;
  days?: number;
  estimatedDate?: string;
  freeEligible?: boolean;
  freeFrom?: number;
}
