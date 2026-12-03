// SPDX-License-Identifier: GPL-3.0-only
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const output = process.argv[2];
const keyPath = process.env.PRISM_CODEX_UPDATE_KEY_PATH;
if (!output || !keyPath) {
  throw new Error('Usage: PRISM_CODEX_UPDATE_KEY_PATH=/private/path/key.pem node scripts/sign-codex-update.mjs <build-directory>');
}

const manifest = new URL('../installer/macos/Codex/codex-package.json', import.meta.url);
const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw new Error('A stable Codex version is required.');

const key = createPrivateKey(readFileSync(keyPath));
const expected = readFileSync(new URL('../installer/macos/Codex/update-public-key.hex', import.meta.url), 'utf8').trim();
if (key.asymmetricKeyType !== 'ed25519' ||
    createPublicKey(key).export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex') !== expected) {
  throw new Error('The signing key does not match the public key bundled with Prism.');
}

const file = 'Prism-for-Codex-macOS-universal.dmg';
const packagePath = resolve(output, file);
const { size } = statSync(packagePath);
if (size < 1 || size > 64 * 1024 * 1024) throw new Error('The installer is outside the supported size limits.');
const mount = mkdtempSync(join(tmpdir(), 'prism-sign-'));
try {
  execFileSync('/usr/bin/hdiutil', ['attach', packagePath, '-readonly', '-nobrowse', '-mountpoint', mount], { stdio: 'ignore' });
  const bundled = execFileSync('/usr/bin/defaults', ['read', join(mount, 'Prism for Codex.app/Contents/Info'), 'CFBundleShortVersionString']).toString().trim();
  if (bundled !== version) throw new Error(`The installer contains ${bundled}, but codex-package.json is ${version}.`);
} finally {
  try { execFileSync('/usr/bin/hdiutil', ['detach', mount], { stdio: 'ignore' }); } catch {}
  rmSync(mount, { recursive: true, force: true });
}
const sha256 = createHash('sha256').update(readFileSync(packagePath)).digest('hex');
const payload = Buffer.from(JSON.stringify({ version, file, sha256, size }));
const envelope = { payload: payload.toString('base64'), signature: sign(null, payload, key).toString('base64') };
writeFileSync(join(output, 'Prism-for-Codex-update.json'), JSON.stringify(envelope) + '\n');
