import { access, copyFile, cp, rm } from 'node:fs/promises';

const publicDir = new URL('../public/', import.meta.url);
const outputDir = new URL('../_site/', import.meta.url);
const voskBundle = new URL('../node_modules/vosk-browser/dist/vosk.js', import.meta.url);

await access(new URL('models/italian.tar.gz', publicDir));
await access(voskBundle);

await rm(outputDir, { recursive: true, force: true });
await cp(publicDir, outputDir, { recursive: true });
await copyFile(voskBundle, new URL('vosk.js', outputDir));
