import {verifyPages} from './lib/pages-build.mjs';
try { console.log(JSON.stringify(verifyPages(process.cwd()))); }
catch { console.error('PAGES_VERIFICATION_FAILED: artifact harus persis sesuai allowlist, bebas credential, dan memakai path relatif.'); process.exitCode=1; }
