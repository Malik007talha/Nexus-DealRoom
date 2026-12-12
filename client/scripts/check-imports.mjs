// Checks every relative import under src/: the file exists, and it really exports the names imported.
// Catches mistakes that only appear at build time. Run with: npm run check:imports
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const root = 'src';
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(js|jsx)$/.test(name)) files.push(full);
  }
})(root);

function exportsOf(text) {
  const names = new Set();
  for (const m of text.matchAll(/export\s+(?:async\s+)?(?:const|let|function|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of text.matchAll(/export\s*\{([^}]+)\}/g)) {
    m[1].split(',').forEach((n) => names.add(n.trim().split(/\s+as\s+/).pop()));
  }
  return { names, hasDefault: /export\s+default\b/.test(text) };
}

let problems = 0;
const report = (message) => {
  problems += 1;
  console.log(`  x ${message}`);
};

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/import\s+([^'";]+?)\s+from\s+['"](\.[^'"]+)['"]/g)) {
    const [, clause, spec] = m;
    const target = normalize(join(dirname(file), spec));
    if (target.endsWith('.css')) continue;
    if (!existsSync(target)) {
      report(`${file} imports a file that does not exist: ${spec}`);
      continue;
    }
    const { names, hasDefault } = exportsOf(readFileSync(target, 'utf8'));
    const braces = clause.match(/\{([^}]*)\}/);
    const defaultName = clause.replace(/\{[^}]*\}/, '').replace(/,/g, '').trim();
    if (braces) {
      braces[1]
        .split(',')
        .map((n) => n.trim().split(/\s+as\s+/)[0])
        .filter(Boolean)
        .forEach((name) => {
          if (!names.has(name)) report(`${file} imports "${name}" but ${target} does not export it`);
        });
    }
    if (defaultName && !defaultName.startsWith('*') && !hasDefault) {
      report(`${file} imports a default export but ${target} has none`);
    }
  }
}

console.log(`Checked ${files.length} files. Problems found: ${problems}`);
process.exit(problems ? 1 : 0);