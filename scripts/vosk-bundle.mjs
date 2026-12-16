import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const bundleUrl = new URL('../node_modules/vosk-browser/dist/vosk.js', import.meta.url);
const expectedHash = '29504515526e974f4cb053cf08811c4de5fb2a74007c0a5a957db50eaa8d5d0c';

export async function loadVoskBundle() {
  const contents = await readFile(bundleUrl);
  if (createHash('sha256').update(contents).digest('hex') !== expectedHash) {
    throw new Error('Review the embedded UUID code before using a different Vosk Browser bundle.');
  }

  // Vosk 0.0.8 only calls v4() without arguments. Keep that entry point
  // and remove the embedded uuid@9 code, including the affected v3/v5 code.
  const source = contents.toString('utf8');
  const start = source.indexOf('    // Unique ID creation requires');
  const end = source.indexOf('    function decodeBase64(', start);
  if (start < 0 || end < 0) throw new Error('Cannot locate the embedded UUID code in Vosk Browser.');

  const replacement = `    // Modified for Un sorso alla nazione: use Web Crypto for UUIDs.
    function v4() {
        return globalThis.crypto.randomUUID();
    }

`;
  return Buffer.from(source.slice(0, start) + replacement + source.slice(end));
}
