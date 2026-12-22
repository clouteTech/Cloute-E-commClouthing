export interface DeliveryQuote {
  pincode: string;
  serviceable: boolean;
  message: string;
<<<<<<< HEAD
=======
  /** Bangalore or Chennai: the master the pincode is listed in. */
  city?: 'Bangalore' | 'Chennai';
  locationName?: string;
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
