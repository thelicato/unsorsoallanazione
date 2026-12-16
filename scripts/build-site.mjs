import { access, cp, rm, writeFile } from 'node:fs/promises';
import { loadVoskBundle } from './vosk-bundle.mjs';

const publicDir = new URL('../public/', import.meta.url);
const outputDir = new URL('../_site/', import.meta.url);
await access(new URL('models/italian.tar.gz', publicDir));
const voskBundle = await loadVoskBundle();

await rm(outputDir, { recursive: true, force: true });
await cp(publicDir, outputDir, { recursive: true });
await writeFile(new URL('vosk.js', outputDir), voskBundle);
