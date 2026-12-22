/** Stricter than Validators.email, which accepts addresses without a domain suffix. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const MOBILE_PATTERN = /^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/;
export const PINCODE_PATTERN = /^[1-9]\d{5}$/;
/** Rejects values that are empty or only spaces. */
export const NOT_BLANK = /\S/;
<<<<<<< HEAD

/** The 10 digits of an Indian mobile number, however it was typed. Empty stays empty. */
export const normalizeMobile = (value: string): string => value.replace(/\D/g, '').slice(-10);
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
