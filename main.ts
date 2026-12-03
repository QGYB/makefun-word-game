import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(source, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(source, 'screenshots'))) {
  cpSync(join(source, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(refusalReport(output, 'game', caps, error));
  process.exitCode = 1;
}

// Dossier refusals. Report every local cap violation along with the builder's first refusal.
function dossierRefusals(directory: string, root: 'game' | 'app', limits: DossierCaps): string[] {
  const issues: string[] = [];
  const size = (value: number) => value.toLocaleString('en-US');
  const limit = (name: 'max_files' | 'max_bytes' | 'path_max_bytes') =>
    (limits as unknown as Record<string, number | undefined>)[`${root}_${name}`];
  const isDirectory = (path: string) => existsSync(path) && lstatSync(path).isDirectory();
  const listing = (path: string, display: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      issues.push(`dossier: ${display} cannot be read`);
      return [];
    }
  };

  const tree = join(directory, root);
  const maxEntries = limit('max_files') ?? Infinity;
  const maxBytes = limit('max_bytes') ?? Infinity;
  const maxPath = limit('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(tree)) {
    issues.push(`dossier: ${root}/ must be a directory with index.html at its root`);
  } else {
    const pending = [''];
    const branchCounts = new Map<string, number>();
    const files: { path: string; bytes: number }[] = [];
    const longPaths: string[] = [];
    let entryCount = 0;
    while (pending.length) {
      const parent = pending.pop()!;
      for (const entry of listing(join(tree, parent), join(root, parent))) {
        const path = parent ? `${parent}/${entry.name}` : entry.name;
        entryCount += 1;
        if (parent) {
          const branch = path.split('/')[0]!;
          branchCounts.set(branch, (branchCounts.get(branch) ?? 0) + 1);
        }
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPath) longPaths.push(`dossier cap: ${root}/${path} is a ${size(pathBytes)}-byte path (max ${size(maxPath)})`);
        if (entry.isDirectory()) pending.push(path);
        else if (entry.isFile()) files.push({ path, bytes: lstatSync(join(tree, path)).size });
        else issues.push(`dossier: ${root}/${path} must be a plain file or directory`);
      }
    }
    issues.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) issues.push(`dossier cap: ${longPaths.length - 5} more paths exceed ${size(maxPath)} bytes`);
    if (entryCount > maxEntries) {
      const largest = [...branchCounts].sort((left, right) => right[1] - left[1]).slice(0, 3);
      const detail = largest.map(([path, count]) => `${root}/${path} (${size(count)})`).join(', ');
      issues.push(`dossier cap: ${root}/ has ${size(entryCount)} entries (max ${size(maxEntries)})${detail ? `. Largest branches: ${detail}` : ''}`);
    }
    const total = files.reduce((sum, entry) => sum + entry.bytes, 0);
    if (total > maxBytes) {
      const largest = files.sort((left, right) => right.bytes - left.bytes).slice(0, 3);
      const detail = largest.map(({ path, bytes }) => `${root}/${path} (${size(bytes)} bytes)`).join(', ');
      issues.push(`dossier cap: ${root}/ totals ${size(total)} bytes (max ${size(maxBytes)}). Largest files: ${detail}`);
    }
    const index = files.find(entry => entry.path === 'index.html');
    if (!index) issues.push(`dossier: ${root}/index.html must be a regular file`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      issues.push(`dossier cap: ${root}/index.html is ${size(index.bytes)} bytes (max ${size(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const images = join(directory, 'screenshots');
  const maxImages = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxImageBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(images)) {
    issues.push('dossier: screenshots/ is missing or is not a directory');
    return issues;
  }
  const names = listing(images, 'screenshots/').filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .map(entry => entry.name).sort();
  if (!names.length) issues.push('dossier: screenshots/ holds no image');
  if (names.length > maxImages) {
    issues.push(`dossier cap: screenshots/ has ${names.length} images (max ${maxImages}): ${names.join(', ')}`);
  }
  for (const name of names) {
    const path = join(images, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      issues.push(`dossier: screenshots/${name} has an invalid image name`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxImageBytes) {
      issues.push(`dossier cap: screenshots/${name} is ${size(bytes)} bytes (max ${size(maxImageBytes)})`);
    }
    const header = Buffer.alloc(8);
    const file = openSync(path, 'r');
    try {
      readSync(file, header, 0, header.length, 0);
    } finally {
      closeSync(file);
    }
    const png = header.toString('hex') === '89504e470d0a1a0a';
    const jpg = header.subarray(0, 3).toString('hex') === 'ffd8ff';
    if (!png && !jpg) issues.push(`dossier: screenshots/${name} must be a PNG or JPEG`);
  }
  return issues;
}

function refusalReport(directory: string, root: 'game' | 'app', limits: DossierCaps, error: Error): string {
  let issues: string[] = [];
  try {
    issues = dossierRefusals(directory, root, limits);
  } catch {
    // Keep the original refusal when a second walk is interrupted.
  }
  if (!issues.length) return `main.ts: no dossier.json written: ${error.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${issues.length} reasons):`,
    ...issues.map(issue => `  ${issue}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}
