export interface DeliveryQuote {
  pincode: string;
  serviceable: boolean;
  message: string;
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
