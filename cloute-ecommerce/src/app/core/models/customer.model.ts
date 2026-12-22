export type Gender = 'Female' | 'Male' | 'Other' | 'Prefer not to say';

export interface Customer {
  name: string;
  email: string;
  mobile: string;
  gender: Gender | '';
  /** ISO date (yyyy-MM-dd). */
  dateOfBirth: string;
  accountType: string;
  /** Optional photo URL. Initials are shown without one. */
  avatar?: string;
}
