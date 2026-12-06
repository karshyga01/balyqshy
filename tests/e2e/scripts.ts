// Scripts a page loads for itself: not JSON data, not JSON-LD, and not the site-wide consent banner
// island (it is on every page of a build with a Metrika counter id; seo.spec.ts covers it).
export const PAGE_SCRIPTS =
  'script:not([type="application/ld+json"]):not([type="application/json"]):not([src*="/ConsentBanner."])';
