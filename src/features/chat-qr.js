// 빠른 답장(QR) 바 정렬.
//   좌우 스크롤: 모든 버튼을 한 줄에 놓고 바 전체를 좌우로 민다.
//   상하: 세트마다 한 줄씩 놓고, 넘치는 줄만 그 줄 안에서 좌우로 민다.
// 정렬은 CSS(body 클래스)로만 하고, 마우스로 끌기와 휠은 입력창(#send_form)에 건 리스너 하나씩으로 처리한다.
// 실리태번은 QR 바를 통째로 다시 그리므로 바 자체에는 아무것도 걸지 않는다.

import { registerFeature } from '../core/features.js';

const LAYOUTS = { scroll: 'tk-qr-scroll', rows: 'tk-qr-rows' };
const DRAG_START = 5; // 이만큼 움직여야 끌기로 본다 (그 전에는 그냥 클릭)

const form = () => document.getElementById('send_form');
const isActive = (get) => get('chat.qrLayout') in LAYOUTS;

/** 이 위치에서 좌우로 밀리는 줄. 넘치지 않으면 null. */
function scrollerAt(target) {
    const bar = target.closest?.('#qr--bar');
    if (!bar) return null;
    const row = document.body.classList.contains(LAYOUTS.rows) ? target.closest('#qr--bar > .qr--buttons') : bar;
    return row && row.scrollWidth > row.clientWidth ? row : null;
}

registerFeature({
    id: 'chat.qrLayout',
    isActive,
    settings: [
        {
            key: 'chat.qrLayout', type: 'seg', category: 'chat', group: '빠른 답장(QR) 바', default: 'default',
            label: '정렬', desc: '버튼이 많을 때 어떻게 늘어놓을지 정합니다. 좌우 스크롤은 모든 버튼을 한 줄에, 상하는 세트마다 한 줄씩 놓습니다.',
            options: [['default', '기본'], ['scroll', '좌우 스크롤'], ['rows', '상하']],
        },
    ],
    enable: (get) => document.body.classList.add(LAYOUTS[get('chat.qrLayout')]),
    disable: () => document.body.classList.remove(...Object.values(LAYOUTS)),
});

// 마우스로 끌어서 스크롤. 손가락으로는 원래 밀 수 있으므로 마우스만 다룬다.
{
    let drag = null;

    function onDown(event) {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        const row = scrollerAt(event.target);
        if (!row) return;
        drag = { row, x: event.clientX, left: row.scrollLeft, moved: false };
        // 끄는 동안에만 창 전체의 마우스 움직임을 듣는다 (평소에는 아무것도 걸어 두지 않는다).
        listen(true);
    }

    function listen(on) {
        const change = on ? 'addEventListener' : 'removeEventListener';
        window[change]('pointermove', onMove);
        window[change]('pointerup', onUp);
        window[change]('pointercancel', onUp);
    }

    function onMove(event) {
        if (!drag) return;
        const distance = event.clientX - drag.x;
        if (!drag.moved && Math.abs(distance) < DRAG_START) return;
        if (!drag.moved) {
            drag.moved = true;
            document.body.classList.add('tk-qr-dragging');
        }
        drag.row.scrollLeft = drag.left - distance;
    }

    function onUp() {
        listen(false);
        if (!drag) return;
        const moved = drag.moved;
        drag = null;
        document.body.classList.remove('tk-qr-dragging');
        // 끌다가 놓은 자리의 버튼이 눌리지 않게, 바로 뒤따르는 클릭 한 번만 막는다.
        if (moved) {
            const swallow = (event) => { event.stopPropagation(); event.preventDefault(); };
            window.addEventListener('click', swallow, { capture: true, once: true });
            setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
        }
    }

    registerFeature({
        id: 'chat.qrDrag',
        isActive: (get) => isActive(get) && get('chat.qrDrag'),
        watch: ['chat.qrLayout'],
        settings: [{
            key: 'chat.qrDrag', type: 'toggle', category: 'chat', group: '빠른 답장(QR) 바', default: false, sub: true,
            label: '마우스로 끌어서 스크롤', desc: '넘치는 줄을 마우스로 잡고 좌우로 끕니다.',
            when: isActive,
        }],
        enable() {
            form()?.addEventListener('pointerdown', onDown);
        },
        disable() {
            form()?.removeEventListener('pointerdown', onDown);
            onUp();
        },
        update() {},
    });
}

// 휠로 좌우 스크롤
{
    function onWheel(event) {
        if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        const row = scrollerAt(event.target);
        if (!row) return;
        event.preventDefault();
        // deltaMode 1은 줄 단위(파이어폭스 마우스 휠)다.
        row.scrollLeft += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    }

    registerFeature({
        id: 'chat.qrWheel',
        isActive: (get) => isActive(get) && get('chat.qrWheel'),
        watch: ['chat.qrLayout'],
        settings: [{
            key: 'chat.qrWheel', type: 'toggle', category: 'chat', group: '빠른 답장(QR) 바', default: false, sub: true,
            label: '휠로 좌우 스크롤', desc: '넘치는 줄 위에서 마우스 휠을 굴리면 좌우로 움직입니다.',
            when: isActive,
        }],
        enable: () => form()?.addEventListener('wheel', onWheel, { passive: false }),
        disable: () => form()?.removeEventListener('wheel', onWheel),
        update() {},
    });
}
