import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { openImport, matchPickingRows } from '../assets/hanjin-import.mjs';

function reader(name) {
    const source = readFileSync(new URL('../assets/' + name + '.min.js', import.meta.url), 'utf8');
    const context = { setTimeout, clearTimeout, setImmediate, TextEncoder, TextDecoder, ArrayBuffer, Uint8Array };
    context.window = context.self = context;
    vm.runInNewContext(source, context);
    return context;
}
const { ExcelJS } = reader('exceljs');
const { Papa } = reader('papaparse');

test('XLSX and quoted CSV files preview and submit only matched rows', async () => {
    const id = 'ORD-261112-12345';
    const rows = [['주문번호', '운송장번호', '메모'], [id, '001234567890', '합포장, 요청'], ['없음', '123456789011', '']];
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('출고');
    rows.forEach((row, i) => row.forEach((value, j) => { sheet.getCell(i + 1, j + 1).value = value; }));
    const xlsx = await book.xlsx.writeBuffer();
    const files = [
        new File([xlsx], '출고.xlsx'),
        new File([Papa.unparse(rows)], '출고.csv')
    ];
    globalThis.window = { ExcelJS, Papa };
    globalThis.Option = class { constructor(text, value) { this.text = text; this.value = String(value); } };
    for (const file of files) {
        const elements = new Map();
        const el = key => {
            if (!elements.has(key)) elements.set(key, { classList: { add() {}, remove() {} },
                replaceChildren(first) { this.value = first.value; }, add() {} });
            return elements.get(key);
        };
        globalThis.document = { getElementById: el, createElement: () => ({}), head: { append: script => script.onload() } };
        const saved = [];
        await openImport(file, () => [{ orderId: id, status: '배송준비' }],
            async row => { saved.push(row); return { data: { changed: true } }; }, async () => true);
        assert.equal(el('hanjin-summary').textContent, '일치 1건 · 확인 필요 1건');
        await el('hanjin-apply').onclick();
        assert.deepEqual(saved, [{ orderId: id, trackingNumber: '001234567890' }]);
    }
});

test('picking rows match first two name characters and partial address, rejecting ambiguous matches', () => {
    const columns = { waybill: 1, name: 2, zip: 6, address: 7, items: 10 };
    const row = ['1', '123456789012', '홍길*', '', '', '', '01234', '서울 강남로 10 *****', '', '', '도어도크 (블랙) x1 '];
    const order = { orderId: 'ORD-261117-12345', status: '배송준비', shipName: '홍길동',
        postalCode: '01234', addressBasic: '서울 강남로 10', addressDetail: '101호',
        cart: [{ optionName: '도어도크 (블랙)', quantity: 1 }] };
    const match = orders => matchPickingRows([[], row], 0, columns, orders);
    assert.equal(match([order])[0].orderId, order.orderId);
    assert.equal(match([order])[0].reason, '');
    assert.match(match([order, { ...order, orderId: 'ORD-261117-12346' }])[0].reason, /여러 건/);
    assert.equal(match([{ ...order, postalCode: '99999', cart: [{ optionName: '다른 상품', quantity: 1 }] }])[0].reason, '');
    assert.equal(match([{ ...order, shipName: '홍길순' }])[0].reason, '');
    assert.equal(match([{ ...order, addressBasic: '서울 다른길 22', addressDetail: '101호' }])[0].reason, '');
    assert.match(match([{ ...order, addressBasic: '서울 다른길 22', postalCode: '99999' }])[0].reason, /없음/);
    const differentItems = { ...order, orderId: 'ORD-261117-12346', cart: [{ optionName: '클립', quantity: 1 }] };
    assert.equal(match([order, differentItems])[0].orderId, order.orderId);
    const differentZip = { ...order, orderId: 'ORD-261117-12346', postalCode: '12345' };
    assert.equal(match([order, differentZip])[0].orderId, order.orderId);
    assert.match(match([order, { ...order, orderId: 'ORD-261117-12346', shipName: '홍길순' }])[0].reason, /여러 건/);
    assert.match(match([{ ...order, status: '배송중' }])[0].reason, /없음/);
    assert.match(matchPickingRows([[], row, row], 0, columns, [order])[0].reason, /중복/);
});

test('two-character masked recipients require matching address and any supplied postcode', () => {
    const columns = { waybill: 0, name: 1, zip: 2, address: 3, items: 4 };
    const order = { orderId: 'ORD-261208-12345', status: '배송준비', shipName: '김별',
        postalCode: '01234', addressBasic: '서울 강남로 10', addressDetail: '101호',
        cart: [{ optionName: '테스트 상품', quantity: 1 }] };
    const other = { ...order, orderId: 'ORD-261208-12346', shipName: '김봄' };
    const longer = { ...other, shipName: '김별빛' };
    const match = (orders, name = '김*', zip = '01234', address = '서울 강남로 10 *****') =>
        matchPickingRows([[], ['123456789012', name, zip, address, '테스트 상품 x1']], 0, columns, orders)[0];

    assert.equal(match([order, longer]).orderId, order.orderId);
    assert.equal(match([order]).matchMethod, '이름·주소·우편번호');
    assert.equal(match([order], '김＊', '').orderId, order.orderId);
    assert.equal(match([order, other], '김별').orderId, order.orderId);
    assert.match(match([longer], '김별').reason, /없음/);
    assert.match(match([longer]).reason, /없음/);
    assert.match(match([order], '김*', '99999').reason, /없음/);
    assert.match(match([order], '김*', '01234', '*****').reason, /없음/);
    assert.match(match([order, other]).reason, /여러 건/);
});

test('masked picking rows match equivalent province names without ignoring address differences', () => {
    const columns = { waybill: 0, name: 1, zip: 2, address: 3, items: 4 };
    const row = ['123456789012', '김*', '31234', '충청남도 가상시 가상구 테스트12길 34 **********', '테스트 상품 x1'];
    const order = { orderId: 'ORD-261208-98765', status: '배송준비', shipName: '김별',
        postalCode: '31234', addressBasic: '충남 가상시 가상구 테스트12길 34', addressDetail: '101호',
        cart: [{ optionName: '테스트 상품', quantity: 1 }] };
    const match = (addressBasic, postalCode = order.postalCode) =>
        matchPickingRows([[], row], 0, columns, [{ ...order, addressBasic, postalCode }])[0];

    assert.equal(match(order.addressBasic).reason, '');
    assert.equal(match(order.addressBasic).orderId, order.orderId);
    assert.match(match(order.addressBasic.replace('충남', '충북')).reason, /없음/);
    assert.match(match(order.addressBasic.replace('34', '35')).reason, /없음/);
    assert.match(match(order.addressBasic, '31235').reason, /없음/);
});
