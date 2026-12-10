/** Stricter than Validators.email, which accepts addresses without a domain suffix. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
