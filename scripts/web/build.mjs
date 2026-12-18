import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Rebuild from the repo root with npm --prefix scripts/web run build.
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const modules = 'scripts/web/node_modules';
const icons = modules + '/@fortawesome/fontawesome-free';
const read = path => readFileSync(path, 'utf8');

await build({
    absWorkingDir: process.cwd(),
    entryPoints: ['scripts/web/client.mjs'],
    outfile: 'assets/client.js',
    format: 'esm',
    bundle: true,
    minify: true,
    legalComments: 'eof',
    target: 'es2020'
});

execFileSync(process.execPath, [
    modules + '/tailwindcss/lib/cli.js', '--minify',
    '--content', './index.html,./admin/index.html,./assets/*.mjs,./assets/connection-check.js',
    '--output', 'assets/site.css'
], { stdio: 'inherit' });
const solid = read(icons + '/css/solid.min.css')
    .replace(/src:url\(\.\.\/webfonts\/fa-solid-900\.woff2\)[^}]+/, 'src:url(fa-solid-900.woff2) format("woff2")');
writeFileSync('assets/site.css', [
    read('assets/site.css'), read(icons + '/css/fontawesome.min.css'), solid, ''
].join('\n'));
copyFileSync(icons + '/webfonts/fa-solid-900.woff2', 'assets/fa-solid-900.woff2');
copyFileSync(icons + '/LICENSE.txt', 'assets/fontawesome.LICENSE');
copyFileSync(modules + '/tailwindcss/LICENSE', 'assets/tailwindcss.LICENSE');
