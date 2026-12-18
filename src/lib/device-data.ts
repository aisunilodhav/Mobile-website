/**
 * Static brand → models map for the repair booking wizard.
 * ("My model isn't listed" is always available as a free-text fallback.)
 */
export const deviceBrands = [
  'Apple',
  'Samsung',
  'Xiaomi',
  'Vivo',
  'Oppo',
  'OnePlus',
  'Realme',
  'Google',
] as const;

export type DeviceBrand = (typeof deviceBrands)[number];

export const deviceModels: Record<DeviceBrand, string[]> = {
  Apple: ['iPhone 15 Pro Max', 'iPhone 15', 'iPhone 14', 'iPhone 13', 'iPhone 12', 'iPhone 11', 'iPhone XR'],
  Samsung: ['Galaxy S24 Ultra', 'Galaxy S23', 'Galaxy S22', 'Galaxy A55', 'Galaxy A35', 'Galaxy M35', 'Galaxy F15'],
  Xiaomi: ['Redmi Note 13 Pro', 'Redmi Note 12', 'Redmi 13C', 'Poco X6 Pro', 'Poco M6 Pro', 'Xiaomi 14'],
  Vivo: ['Vivo V30 Pro', 'Vivo V29', 'Vivo Y28', 'Vivo Y18', 'Vivo T3', 'Vivo X100'],
  Oppo: ['Oppo Reno 11', 'Oppo F25 Pro', 'Oppo A58', 'Oppo A38', 'Oppo Find X7', 'Oppo A18'],
  OnePlus: ['OnePlus 12R', 'OnePlus 12', 'OnePlus Nord CE4', 'OnePlus Nord 3', 'OnePlus 11R', 'OnePlus Open'],
  Realme: ['Realme Narzo 70 Pro', 'Realme 12 Pro+', 'Realme 11x', 'Realme C67', 'Realme GT 6T', 'Realme P1'],
  Google: ['Pixel 9 Pro', 'Pixel 9', 'Pixel 8a', 'Pixel 8', 'Pixel 7a', 'Pixel 7'],
};

export function isDeviceBrand(value: string): value is DeviceBrand {
  return (deviceBrands as readonly string[]).includes(value);
}
