import {buildPages} from './lib/pages-build.mjs';
try { console.log(JSON.stringify(buildPages(process.cwd()))); }
catch { console.error('PAGES_BUILD_FAILED: periksa allowlist, file publik, symlink, atau output dist. Tidak ada nilai credential dicetak.'); process.exitCode=1; }
