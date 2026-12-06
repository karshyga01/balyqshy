// Page entry of the stale-green guard (see staleGreen.ts). Loaded by StaleGreenGuard.astro, which pages
// render only when the built HTML holds at least one green status.
import { guardAllGreen } from './staleGreen';

guardAllGreen();
