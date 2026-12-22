// Starts the API (port 3000) and the Angular dev server (port 4200) together.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ng = join(root, 'node_modules/@angular/cli/bin/ng.js');

if (!existsSync(ng)) {
  console.error('Dependencies are missing. Run "npm ci" first.');
  process.exit(1);
}

const children = [];
let stopping = false;

function run(name, args, cwd) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code) => {
    if (stopping) return;
    stopping = true;
    console.error(`\n${name} stopped, so everything is shutting down. See the message above.`);
    for (const other of children) other.kill();
    process.exitCode = code || 1;
  });
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopping = true;
    for (const child of children) child.kill();
  });
}

run('Backend (port 3000)', ['--disable-warning=ExperimentalWarning', 'src/index.js'], join(root, 'server'));
run('Website (port 4200)', [ng, 'serve', ...process.argv.slice(2)], root);
