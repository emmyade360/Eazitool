/**
 * Who runs Eazitool and how to reach them, shown on the Privacy, Terms and
 * Refund Policy pages (payment providers such as Paystack check these).
 * Set the values in the deployment's environment; a blank value is left out.
 */
const operator = process.env.BUSINESS_NAME?.trim() || '';

export const business = {
  /** The registered business or person behind Eazitool, if set. */
  operator,
  /** Who the terms are with: the operator, or Eazitool until one is set. */
  name: operator || 'Eazitool',
  email: process.env.CONTACT_EMAIL?.trim() || '',
  phone: process.env.CONTACT_PHONE?.trim() || '',
  address: process.env.BUSINESS_ADDRESS?.trim() || '',
};

/** Shown as "Last updated" on every legal page. Change it with the wording. */
export const LEGAL_UPDATED = '14 December 2026';

export const LEGAL_PAGES = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/refunds', label: 'Refunds' },
] as const;
