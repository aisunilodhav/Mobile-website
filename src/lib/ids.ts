/** cuid-style unique id generator (text PKs for repair tables). */
export function newId(): string {
  const time = Date.now().toString(36);
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let rand = '';
  for (const b of bytes) rand += b.toString(36).padStart(2, '0');
  return `c${time}${rand.slice(0, 20)}`;
}
