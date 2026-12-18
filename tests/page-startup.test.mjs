import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const path of ['index.html', 'admin/index.html']) {
    test(path + ': initial styles and modules load from this site', () => {
        const url = new URL('../' + path, import.meta.url);
        const source = readFileSync(url, 'utf8');
        const styles = source.match(/<link rel="stylesheet" href="([^"]+)"/g);
        assert.equal(styles.length, 1);
        const css = readFileSync(new URL(styles[0].split('"')[3], url), 'utf8');
        assert.match(css, /\.hidden\{display:none\}/);
        assert.match(css, /font-family: "Teslab Latin", Arial,/);
        assert.doesNotMatch(css, /fa-solid-900\.woff2|Font Awesome 6 Free/);
        assert.equal(readFileSync(new URL('./assets/inter-latin.woff2', new URL('../', import.meta.url)))
            .toString('ascii', 0, 4), 'wOF2');
        for (const name of new Set(source.match(/\bfa-[a-z0-9-]+/g))) {
            if (name !== 'fa-solid') assert.ok(css.includes('i.' + name + '{--icon-width:'), name);
        }
        assert.doesNotMatch(source, /<script[^>]* src="https?:/);
        const module = source.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
        const imports = [...module.matchAll(/import\s*\{([^}]+)\}\s*from\s*"([^"]+)"/g)];
        assert.equal(imports.length, 1);
        const bundle = readFileSync(new URL(imports[0][2], url), 'utf8');
        assert.doesNotMatch(bundle, /\bfrom\s*["']https?:/);
        if (path.startsWith('admin/')) {
            assert.match(source, /id="view-order-form" class="[^"]*hidden/);
            assert.doesNotMatch(source, /id="view-admin-dashboard" class="[^"]*hidden/);
            assert.match(source, /id="admin-login-button" type="submit" disabled/);
        }
    });
}
