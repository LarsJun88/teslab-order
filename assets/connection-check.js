(() => {
    const byId = id => document.getElementById(id);
    const mode = byId('connection-mode');
    const compat = new URLSearchParams(location.search).get('mode') === 'compat';
    if (compat) {
        mode.href = '?mode=normal';
        mode.textContent = '호환 모드 사용 중 · 일반 모드로 열기';
    }
    mode.title = '주문 서버 연결 방식 변경 (페이지 새로고침)';
    mode.onclick = () => byId('admin-content-panel').classList.contains('hidden')
        || confirm('페이지를 새로 열면 다시 로그인해야 합니다. 저장하지 않은 변경 사항이 사라질 수 있습니다. 계속할까요?');

    // Only public metadata and read-only requests. Never send auth, order or form data.
    const discovery = name => body => body?.name === name && body?.version === 'v1';
    const services = [
        ['로그인', 'identitytoolkit.googleapis.com/$discovery/rest?version=v1', discovery('identitytoolkit')],
        ['세션 갱신', 'securetoken.googleapis.com/$discovery/rest?version=v1', discovery('securetoken')],
        ['주문 서버', 'firestore.googleapis.com/v1/projects/teslab-order-center/databases/(default)/documents/artifacts/tkc-co-order-2026/public/data/config/notice',
            body => body?.name?.endsWith('/config/notice')],
        // This callable rejects GET before execution; the JSON rejection confirms reachability.
        ['주문 처리', 'asia-northeast3-teslab-order-center.cloudfunctions.net/getVisitorAnalytics',
            body => body?.error?.status === 'INVALID_ARGUMENT'],
        ['상품 사진', 'firebasestorage.googleapis.com/v0/b/teslab-order-center.firebasestorage.app/o/__teslab_check__',
            body => [403, 404].includes(body?.error?.code)]
    ];

    async function probe(path, expected) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7000);
        try {
            const response = await fetch('https://' + path, {
                credentials: 'omit', cache: 'no-store', redirect: 'error',
                referrerPolicy: 'no-referrer', signal: controller.signal
            });
            if (!response.headers.get('content-type')?.includes('application/json')) return '예상과 다른 응답';
            return expected(await response.json()) ? '응답 확인' : '응답 확인 필요';
        } catch {
            return controller.signal.aborted ? '시간 초과' : '연결 확인 불가';
        } finally {
            clearTimeout(timeout);
        }
    }

    const report = byId('network-report');
    const status = byId('diagnosis-status');
    const copy = byId('copy-report');
    const request = byId('report-text');
    const check = byId('check-network');
    byId('close-report').onclick = () => { report.hidden = true; };
    check.onclick = async () => {
        report.hidden = false;
        request.hidden = true;
        check.disabled = copy.disabled = true;
        status.textContent = '연결 확인 중…';
        const list = byId('network-results');
        list.replaceChildren();
        const results = await Promise.all(services.map(async ([label, path, expected]) => {
            const host = path.split('/')[0];
            const row = document.createElement('li');
            row.className = 'flex flex-wrap items-center justify-between gap-1 py-2';
            const title = document.createElement('div');
            title.className = 'min-w-0';
            title.textContent = label;
            const domain = document.createElement('div');
            domain.className = 'break-all text-xs text-slate-500';
            domain.textContent = host;
            const badge = document.createElement('strong');
            badge.textContent = '확인 중';
            title.append(domain);
            row.append(title, badge);
            list.append(row);
            const result = await probe(path, expected);
            const ok = result === '응답 확인';
            badge.className = ok ? 'text-emerald-700' : 'text-amber-700';
            badge.textContent = result;
            return { ok, line: label + ' · ' + host + ' : ' + result };
        }));
        const count = results.filter(item => item.ok).length;
        status.textContent = count + '/' + results.length + '개 서버 응답 확인';
        request.value = [
            '테슬랩 관리자 페이지의 HTTPS 연결 확인 요청',
            '회사 보안 정책상 허용 가능한 경우 아래 서비스의 HTTPS(443) 연결을 확인 부탁드립니다.',
            'https://larsjun88.github.io/teslab-order/admin/',
            new Date().toLocaleString('ko-KR') + (compat ? ' (호환 모드)' : ' (일반 모드)'),
            ...results.map(item => item.line),
            '비인증 연결 검사 결과이며, 연결 확인 불가는 차단 외에도 일시적 장애나 브라우저 제한 때문일 수 있습니다.'
        ].join('\n');
        check.disabled = copy.disabled = false;
    };
    copy.onclick = async () => {
        try {
            await navigator.clipboard.writeText(request.value);
            status.textContent = '요청문을 복사했습니다.';
        } catch {
            request.hidden = false;
            request.select();
            status.textContent = '자동 복사 불가';
        }
    };
})();
