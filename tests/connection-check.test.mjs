import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../assets/connection-check.js', import.meta.url), 'utf8');

function diagnostics(search, fetch) {
    const elements = new Map();
    const element = () => ({ append() {}, replaceChildren() {}, select() {} });
    const getElementById = id => {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
    };
    vm.runInNewContext(script, {
        document: { getElementById, createElement: element }, location: { search },
        URLSearchParams, fetch, AbortController, setTimeout, clearTimeout, navigator: {}
    });
    return getElementById;
}

test('diagnostics identify partial outages without sending credentials or reading customer orders', async () => {
    const calls = [];
    const get = diagnostics('?mode=compat', async (url, options) => {
        calls.push({ url, options });
        const host = new URL(url).hostname;
        if (host.startsWith('identitytoolkit')) throw Error('network blocked');
        if (host.startsWith('securetoken')) return new Response('<html>filtered</html>', { headers: { 'Content-Type': 'text/html' } });
        if (host.startsWith('firestore.')) return Response.json({ name: 'project/config/notice' });
        if (host.startsWith('firebasestorage')) return Response.json({ error: { code: 403 } }, { status: 403 });
        return Response.json({ error: { status: 'INVALID_ARGUMENT' } }, { status: 400 });
    });
    await get('check-network').onclick();
    assert.equal(calls.length, 5);
    for (const { url, options } of calls) {
        assert.equal(options.credentials, 'omit');
        assert.equal(options.referrerPolicy, 'no-referrer');
        assert.equal(options.body, undefined);
        assert.equal(options.headers, undefined);
        assert.doesNotMatch(url, /\/orders|password|key=/);
    }
    assert.equal(get('connection-mode').href, '?mode=normal');
    assert.match(get('diagnosis-status').textContent, /3\/5/);
    assert.match(get('report-text').value, /로그인 .*연결 확인 불가/);
    assert.match(get('report-text').value, /세션 갱신 .*예상과 다른 응답/);
    await get('copy-report').onclick();
    assert.equal(get('report-text').hidden, false);
});

test('unexpected JSON does not pass as a working service', async () => {
    const get = diagnostics('', async () => Response.json({ message: 'filtered' }));
    await get('check-network').onclick();
    assert.match(get('diagnosis-status').textContent, /0\/5/);
    assert.equal(get('check-network').disabled, false);
});
