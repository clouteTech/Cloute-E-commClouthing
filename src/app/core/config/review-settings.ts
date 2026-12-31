/** Limits for customer reviews and the photos added to them. Change them here; every check reads this file. */
export const REVIEW_SETTINGS = {
  /** Photos one review can carry. */
  maxImages: 5,
  /** Largest photo accepted, in megabytes. */
  maxImageMb: 2,
  /** File types accepted, with the names shown to customers. */
  imageTypes: ['image/jpeg', 'image/png', 'image/webp'] as readonly string[],
  imageTypeNames: 'JPG, JPEG, PNG or WEBP',
  /** The file picker's accept attribute. */
  accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  minTextLength: 10,
  maxTextLength: 1000,
} as const;
