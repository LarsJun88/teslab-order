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
