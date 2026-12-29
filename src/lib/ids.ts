/** Stable numeric id from an item's name (FNV-1a), so saved games survive catalogue changes. */
export function nameId(name: string, attempt = 0): number {
  const key = attempt ? `${name}#${attempt}` : name;
  let h = 0x811c9dc5;
  for (let k = 0; k < key.length; k++) {
    h ^= key.charCodeAt(k);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 2_000_000_000;
}
