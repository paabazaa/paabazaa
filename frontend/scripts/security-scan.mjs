import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('src');
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx']);
const blocked = [
  { name: 'unsafe HTML insertion', pattern: /dangerouslySetInnerHTML|\.(?:innerHTML|outerHTML)\s*=/ },
  { name: 'dynamic code execution', pattern: /\beval\s*\(|\bnew\s+Function\s*\(/ },
  { name: 'publicly exposed secret configuration', pattern: /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|PRIVATE_KEY|API_KEY|ACCESS_TOKEN)/i },
  { name: 'fake payment success generation', pattern: /PAY_(?:PS_|MM_)?\$\{Date\.now\(\)/ },
];

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collect(fullPath));
    else if (extensions.has(path.extname(entry.name))) files.push(fullPath);
  }
  return files;
}

const failures = [];
for (const file of await collect(root)) {
  const source = await readFile(file, 'utf8');
  for (const rule of blocked) {
    if (rule.pattern.test(source)) failures.push({ file: path.relative(process.cwd(), file), issue: rule.name });
  }
}

if (failures.length) {
  for (const failure of failures) {
    process.stderr.write(`SECURITY SCAN: ${failure.issue} in ${failure.file}\n`);
  }
  process.exitCode = 1;
} else {
  process.stdout.write('Frontend security source scan passed.\n');
}
