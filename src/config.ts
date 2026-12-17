/**
 * Central shop configuration — edit these values to rebrand the site.
 * (Later these move into the D1 `settings` table + admin panel.)
 */
export const shop = {
  name: 'MobileHub',
  tagline: 'Sales · Service · Support',
  description:
    'Your trusted mobile shop in Patan — smartphones, accessories and expert same-day repairs.',
  phone: '+91 98765 43210',
  whatsapp: '+91 98765 43210',
  email: 'hello@mobilehub.example',
  address: 'Main Bazaar, Patan, Gujarat 384265',
  hours: 'Mon – Sat · 10:00 AM – 9:00 PM',
  currency: '₹',
} as const;

/** Format a price stored in paise as a display string, e.g. 19990000 -> ₹1,999. */
export function price(paise: number): string {
  return `${shop.currency}${(paise / 100).toLocaleString('en-IN')}`;
}
