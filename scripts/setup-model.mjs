import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const model = 'vosk-model-small-it-0.22';
const destination = fileURLToPath(new URL('../public/models/', import.meta.url));
const archive = join(destination, 'italian.tar.gz');

if (existsSync(archive)) {
  console.log('The Italian model is already installed.');
} else {
  await mkdir(destination, { recursive: true });
  const scratch = await mkdtemp(join(tmpdir(), 'unsorsoallanazione-'));
  const staging = await mkdtemp(join(destination, '.setup-'));

  try {
    const zip = join(scratch, 'model.zip');
    execFileSync('curl', [
      '--fail', '--location', '--retry', '2', '--connect-timeout', '20',
      '--output', zip, `https://alphacephei.com/vosk/models/${model}.zip`,
    ], { stdio: 'inherit' });
    execFileSync('unzip', ['-q', zip, '-d', scratch], { stdio: 'inherit' });
    const packaged = join(staging, 'italian.tar.gz');
    execFileSync('tar', ['-czf', packaged, '-C', scratch, model], { stdio: 'inherit' });
    await rename(packaged, archive);
    console.log('Italian model installed.');
  } finally {
    await rm(staging, { recursive: true, force: true });
    await rm(scratch, { recursive: true, force: true });
  }
}
