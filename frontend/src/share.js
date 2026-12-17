export function buildFamilyShareUrl(summary) {
  return `https://wa.me/?text=${encodeURIComponent(summary)}`;
}
