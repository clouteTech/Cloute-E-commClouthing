export const USER_ROLES = ['Admin', 'Manager', 'Customer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  active: boolean;
  /** ISO date. */
  joinedAt: string;
}

export type UserDraft = Omit<AdminUser, 'id' | 'joinedAt'>;

export const MODULES = [
  'Dashboard', 'Products', 'Categories', 'Orders', 'User Management', 'Payments', 'Inventory', 'Reports', 'Settings',
] as const;
export const ACTIONS = ['View', 'Add', 'Edit', 'Delete'] as const;

export interface AccessRole {
  id: string;
  name: string;
  description: string;
  userIds: string[];
  active: boolean;
  /** Entries look like "Orders:View". Anything not listed is restricted. */
  permissions: string[];
}

export type RoleDraft = Omit<AccessRole, 'id'>;

/** A calendar month, keyed as YYYY-MM. */
export interface MonthOption {
  key: string;
  label: string;
}
