export const ACCESS_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', description: 'Business and financial overview' },
  { id: 'leads', label: 'Leads', description: 'Enquiries, follow-ups and lead activity' },
  { id: 'products', label: 'Products', description: 'Product catalog and specifications' },
  { id: 'templates', label: 'Templates', description: 'Quotation templates' },
  { id: 'quotations', label: 'Quotations', description: 'Prices, proposals and PDFs' },
  { id: 'customers', label: 'Customers', description: 'Customer directory' },
  { id: 'labours', label: 'Labours', description: 'Crew, attendance and payments' },
  { id: 'staff', label: 'Staff', description: 'Staff, attendance and salaries' },
  { id: 'projects', label: 'Projects', description: 'Project details and progress' },
  { id: 'vendors', label: 'Vendors', description: 'Suppliers and payees' },
  { id: 'payment-accounts', label: 'Payment Accounts', description: 'Account details, balances and statements' },
  { id: 'ledger', label: 'Ledger', description: 'Income, expenses and financial records' },
] as const;
export type AccessModule = typeof ACCESS_SECTIONS[number]['id'];
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  username: string;
  role: 'ADMIN' | 'MEMBER';
  permissions: AccessModule[];
  isOwner: boolean;
  mustChangePassword: boolean;
  staffId?: string | null;
}
export function hasAccess(user: SessionUser | null | undefined, section: AccessModule): boolean {
  return !!user && (user.role === 'ADMIN' || user.permissions.includes(section));
}
export function homePath(user: SessionUser): string {
  if (user.mustChangePassword) return '/account';
  return '/' + (ACCESS_SECTIONS.find((section) => hasAccess(user, section.id))?.id ?? 'account');
}
export function canVisit(user: SessionUser, path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//')) return false;
  const section = path.split(/[/?#]/)[1];
  if (section === 'account') return true;
  if (section === 'team' || section === 'trash' || section === 'users' || section === 'backups') return user.role === 'ADMIN';
  if (section === 'groups') return hasAccess(user, 'labours');
  return ACCESS_SECTIONS.some((module) => module.id === section && hasAccess(user, module.id));
}
