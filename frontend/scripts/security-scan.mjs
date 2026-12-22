import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const scanRoots = ['src', 'public', 'scripts'].map((directory) => path.resolve(directory));
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.html', '.json', '.css', '.scss', '.yml', '.yaml']);
const ignoredDirectories = new Set(['node_modules', '.next', '.git', 'dist', 'build', 'coverage']);
const blocked = [
  { name: 'unsafe HTML insertion', pattern: /dangerouslySetInnerHTML|\.(?:innerHTML|outerHTML)\s*=/ },
  { name: 'dynamic code execution', pattern: /\beval\s*\(|\bnew\s+Function\s*\(/ },
  { name: 'publicly exposed secret configuration', pattern: /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|PRIVATE|API_KEY|ACCESS_TOKEN|PASSWORD|WEBHOOK)/i },
  { name: 'Stripe or payment-provider secret key', pattern: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: 'OpenAI or other model-provider secret key', pattern: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: 'GitHub personal access token', pattern: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/ },
  { name: 'AWS access key ID', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Google API key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'private key material', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'hard-coded bearer credential', pattern: /\bBearer\s+[A-Za-z0-9._-]{24,}/i },
  { name: 'fake payment success generation', pattern: /PAY_(?:PS_|MM_)?\$\{Date\.now\(\)/ },
];

async function collect(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }

  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) files.push(...await collect(fullPath));
    } else if (
      extensions.has(path.extname(entry.name))
      || entry.name === '.env'
      || entry.name.startsWith('.env.')
    ) {
      files.push(fullPath);
    }
  }
  return files;
}

const roots = [...scanRoots, path.resolve('.')];
const files = new Set();
for (const root of roots) {
  for (const file of await collect(root)) files.add(file);
}

const failures = [];
for (const file of files) {
  // The scanner necessarily contains the sink names and token patterns it detects.
  if (path.relative(process.cwd(), file) === path.join('scripts', 'security-scan.mjs')) continue;

  const source = await readFile(file, 'utf8');
  for (const rule of blocked) {
    if (rule.pattern.test(source)) {
      failures.push({ file: path.relative(process.cwd(), file), issue: rule.name });
    }
  }
}

if (failures.length) {
  for (const failure of failures) {
    process.stderr.write(`SECURITY SCAN: ${failure.issue} in ${failure.file}\n`);
  }
  process.exitCode = 1;
} else {
  process.stdout.write(`Frontend security source scan passed (${files.size} files scanned).\n`);
}
