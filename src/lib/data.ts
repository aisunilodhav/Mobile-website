/**
 * Static demo data used by the storefront pages.
 * Everything here is replaced by D1 queries in the next build phase —
 * the shapes mirror the tables in drizzle/schema.ts.
 */

export type DemoProduct = {
  id: number;
  name: string;
  brand: string;
  pricePaise: number;
  salePaise?: number;
  tag?: string;
};

export const demoProducts: DemoProduct[] = [
  { id: 1, name: 'Galaxy S24 Ultra 5G', brand: 'Samsung', pricePaise: 12999000, salePaise: 11499000, tag: 'Bestseller' },
  { id: 2, name: 'iPhone 15', brand: 'Apple', pricePaise: 7990000, salePaise: 7199000, tag: 'Hot Deal' },
  { id: 3, name: 'Redmi Note 13 Pro', brand: 'Xiaomi', pricePaise: 2499900, tag: 'Value Pick' },
  { id: 4, name: 'OnePlus 12R', brand: 'OnePlus', pricePaise: 4599900, salePaise: 4299900 },
  { id: 5, name: 'Narzo 70 Pro 5G', brand: 'realme', pricePaise: 1999900, tag: 'New' },
  { id: 6, name: 'Vivo V30 Pro', brand: 'Vivo', pricePaise: 4699900 },
];

export const demoServices = [
  { slug: 'screen-replacement', name: 'Screen Replacement', fromPaise: 249900, minutes: 45, icon: 'phone' },
  { slug: 'battery-replacement', name: 'Battery Replacement', fromPaise: 149900, minutes: 30, icon: 'battery' },
  { slug: 'charging-port', name: 'Charging Port Repair', fromPaise: 99900, minutes: 40, icon: 'plug' },
  { slug: 'water-damage', name: 'Water Damage Recovery', fromPaise: 199900, minutes: 120, icon: 'drop' },
  { slug: 'software-issue', name: 'Software & OS Issues', fromPaise: 49900, minutes: 30, icon: 'chip' },
  { slug: 'other-repair', name: 'Other / Not Sure', fromPaise: 0, minutes: 20, icon: 'wrench' },
];

export const demoPosts = [
  {
    slug: '5-signs-you-need-a-new-battery',
    title: '5 Signs Your Phone Battery Needs Replacing',
    excerpt: 'Draining fast, shutting down at 20%, or getting warm? Here is how to tell when the battery is the culprit.',
    date: '2026-12-05',
    readMins: 4,
  },
  {
    slug: 'protect-your-screen',
    title: 'Screen Protection 101: Tempered Glass vs. Hydrogel',
    excerpt: 'We compared the two most popular screen protectors so you can pick the right one for your phone.',
    date: '2026-11-22',
    readMins: 5,
  },
  {
    slug: 'monsoon-phone-care',
    title: 'Monsoon-Proof Your Phone: A Complete Guide',
    excerpt: 'Humidity, rain and pockets do not mix well. Simple habits that can save your device this season.',
    date: '2026-11-10',
    readMins: 6,
  },
  {
    slug: 'buying-refurbished-guide',
    title: 'Buying a Refurbished Phone? Read This First',
    excerpt: 'What to check, which grades matter, and how to make sure you are getting real value for money.',
    date: '2026-10-28',
    readMins: 7,
  },
];
