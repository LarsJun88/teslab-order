import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Rebuild from the repo root with npm --prefix scripts/web run build.
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const modules = 'scripts/web/node_modules';
const icons = modules + '/@fortawesome/fontawesome-free';
const inter = modules + '/@fontsource-variable/inter';
const read = path => readFileSync(path, 'utf8');
const sources = ['index.html', 'admin/index.html', 'assets/connection-check.js',
    ...readdirSync('assets').filter(file => file.endsWith('.mjs')).map(file => 'assets/' + file)];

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
    '--content', sources.join(','),
    '--output', 'assets/site.css'
], { stdio: 'inherit' });
const metadata = JSON.parse(read(icons + '/metadata/icon-families.json'));
const used = new Set(sources.flatMap(file => read(file).match(/\bfa-[a-z0-9-]+/g) || []));
used.delete('fa-solid');
const graphics = [...used].sort().map(className => {
    const { raw, width, height } = metadata[className.slice(3)].svgs.classic.solid;
    const svg = Buffer.from(raw).toString('base64');
    return 'i.' + className + '{--icon-width:' + width / height + 'em;--icon:url(data:image/svg+xml;base64,' + svg + ')}';
});
writeFileSync('assets/site.css', [
    read('assets/site.css'), read('scripts/web/typography.css'),
    '/*! Font Awesome Free 6.4.0 by Fonticons, Inc. | CC BY 4.0 | https://fontawesome.com/license/free */',
    ...graphics, ''
].join('\n'));
copyFileSync(inter + '/files/inter-latin-wght-normal.woff2', 'assets/inter-latin.woff2');
copyFileSync(inter + '/LICENSE', 'assets/inter.LICENSE');
copyFileSync(icons + '/LICENSE.txt', 'assets/fontawesome.LICENSE');
copyFileSync(modules + '/tailwindcss/LICENSE', 'assets/tailwindcss.LICENSE');
