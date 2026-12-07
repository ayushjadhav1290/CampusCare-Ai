export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets & IDs',
  'Keys',
  'Bags & Backpacks',
  'Books & Stationery',
  'Accessories & Jewelry',
  'Clothing & Wearables',
  'Water Bottles & Containers',
  'Sports & Lab Gear',
  'Other',
];

export const ROLES = {
  STUDENT_FACULTY: 'student_faculty',
  STAFF_SECURITY: 'staff_security',
  ADMIN: 'admin',
};

export const ROLE_LABELS = {
  student_faculty: 'Student / Faculty',
  staff_security: 'Staff / Security',
  admin: 'Administrator',
};

export const STATUS_STYLES = {
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  matched: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  claim_pending: 'bg-amber-50 text-amber-700 border-amber-200',
  recovered: 'bg-teal-50 text-teal-700 border-teal-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
  searching: 'bg-sky-50 text-sky-700 border-sky-200',
  match_pending_review: 'bg-amber-50 text-amber-700 border-amber-200',
  match_approved: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  claim_submitted: 'bg-purple-50 text-purple-700 border-purple-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
  pending_admin: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  claimed: 'bg-purple-50 text-purple-700 border-purple-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  under_review: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function formatStatus(status) {
  if (!status) return 'Unknown';
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
