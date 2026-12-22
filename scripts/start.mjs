// Starts the API (port 3000) and the Angular dev server (port 4200) together.
import { spawn } from 'node:child_process';
<<<<<<< HEAD
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
=======
import { existsSync } from 'node:fs';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ng = join(root, 'node_modules/@angular/cli/bin/ng.js');

if (!existsSync(ng)) {
  console.error('Dependencies are missing. Run "npm ci" first.');
  process.exit(1);
}

<<<<<<< HEAD
// An older backend left running on port 3000 would answer this website's requests (login fails,
// /api/products returns 404). So use the first free port and point the website's proxy at it.
const answers = (port) => new Promise((done) => {
  const socket = connect(port, '127.0.0.1');
  socket.once('connect', () => { socket.destroy(); done(true); });
  socket.once('error', () => done(false));
});
const canListen = (port) => new Promise((done) => {
  const probe = createServer().once('error', () => done(false));
  probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)));
});

let port = 3000;
while ((await answers(port)) || !(await canListen(port))) port += 1;
if (port !== 3000) console.warn(`\nPort 3000 is used by another program (often an old copy of this backend). Using port ${port} instead.\n`);

process.env.PORT = String(port); // wins over server/.env
const proxy = join(root, 'node_modules/.cache/cloute-proxy.json');
mkdirSync(dirname(proxy), { recursive: true });
writeFileSync(proxy, JSON.stringify({ '/api': { target: `http://127.0.0.1:${port}` } }));

=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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

<<<<<<< HEAD
run(`Backend (port ${port})`, ['--disable-warning=ExperimentalWarning', 'src/index.js'], join(root, 'server'));
run('Website (port 4200)', [ng, 'serve', '--proxy-config', proxy, ...process.argv.slice(2)], root);
=======
run('Backend (port 3000)', ['--disable-warning=ExperimentalWarning', 'src/index.js'], join(root, 'server'));
run('Website (port 4200)', [ng, 'serve', ...process.argv.slice(2)], root);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
