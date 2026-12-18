import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

for (const file of ['index.html', 'admin/index.html']) {
    test(file + ': Hanjin links pass only a single normalized waybill', () => {
        const html = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
        const start = html.indexOf('    function getHanjinTrackingUrl(');
        const end = html.indexOf('    function renderFoundOrders(', start);
        assert.ok(start >= 0 && end > start);
        const link = vm.runInNewContext(html.slice(start, end) + '\ngetHanjinTrackingUrl');
        const base = 'https://www.hanjin.com/kor/CMS/DeliveryMgr/';
        const result = base + 'WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2=';
        assert.equal(link(' 0012-3456 7890 '), result + '001234567890');
        assert.equal(link(123456789012), result + '123456789012');
        for (const missing of [null, undefined, '', ' - ']) assert.equal(link(missing), '');
        for (const invalid of ['12345', '123456789012&extra=1', '123456789012,123456789013']) {
            assert.equal(link(invalid), base + 'WaybillSch.do?mCode=MN038');
        }
    });
}
