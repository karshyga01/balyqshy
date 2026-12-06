// Plain `tsc` does not know .astro files (astro check does). Unit tests that render
// components with the Container API import them through this shim.
declare module '*.astro' {
  import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
  const Component: AstroComponentFactory;
  export default Component;
}
