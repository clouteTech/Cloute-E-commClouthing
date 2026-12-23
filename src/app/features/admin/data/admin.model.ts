/** The compact user row used by the dashboard, header search and analytics. */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: string;
  active: boolean;
  /** ISO date. */
  joinedAt: string;
}
