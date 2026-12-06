// Imported first by keystatic.config.ts, before any Zod schema is built. The admin's CSP forbids eval
// (src/lib/security/headers.ts); Zod probes `new Function` to speed up parsing. The probe is harmless
// but logs a CSP violation in the browser console, so switch it off.
import { z } from 'astro/zod';

z.config({ jitless: true });
