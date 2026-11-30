// 순서 목록: 줄을 끌어서 옮긴다. 보이기/숨기기 체크 목록과는 따로 둔다(체크와 순서가 한 줄에 섞이면 헷갈린다).
// 숨긴 항목은 목록에 나오지 않는다.
//
// 저장하는 값은 키의 배열이다(옮긴 순간의 전체 순서). 비어 있으면 원래 순서다.
// 저장된 뒤에 새로 생긴 항목(다른 확장을 새로 깔았을 때 등)은 저장된 것들 뒤에 원래 순서대로 온다.

import { h, icon } from './controls.js';

/** 저장된 순서대로 늘어놓는다. 저장되지 않은 것은 뒤에 원래 순서대로. */
export function sortByOrder(items, stored) {
    const index = new Map((Array.isArray(stored) ? stored : []).map((key, at) => [key, at]));
    return items
        .map((item, at) => ({ item, at, rank: index.has(item.key) ? index.get(item.key) : Infinity }))
        .sort((a, b) => (a.rank - b.rank) || (a.at - b.at))
        .map((entry) => entry.item);
}

export const cleanOrder = (value) => (Array.isArray(value) ? value : []).filter((key) => typeof key === 'string' && key);

/**
 * 순서를 고치는 목록.
 *   key     저장 키
 *   items   () => [{ key, text, icon, group }] 지금 화면에 있는 항목(원래 순서). group이 다른 항목끼리는 자리를 바꿀 수 없다.
 *   hidden  () => 숨긴 항목의 키 목록. 숨긴 항목은 목록에 나오지 않고, 저장된 순서에서는 제자리를 지킨다.
 *   empty   항목이 없을 때 보여 줄 글
 */
export function buildOrderList(settings, { key, items, hidden, empty }) {
    const list = h('div', { class: 'tk-list tk-order' });
    const el = h('div', { class: 'tk-order-wrap' }, list);
    let drag = null;
    let drawn = null; // 마지막으로 그린 내용. 같으면 다시 그리지 않는다.

    const rowsOf = (row) => {
        // 같은 묶음 안에서 이웃한 줄 (묶음 제목을 넘어가지 않는다)
        const isRow = (node) => node?.classList.contains('tk-list-row');
        return { prev: isRow(row.previousElementSibling) ? row.previousElementSibling : null, next: isRow(row.nextElementSibling) ? row.nextElementSibling : null };
    };

    // 화면에 보이는 줄의 순서를 저장한다. 숨긴 항목은 전체 순서에서 있던 자리를 그대로 지킨다.
    function save() {
        drawn = null; // 줄을 직접 옮겨 놓았으므로 다음에는 저장된 순서대로 다시 그린다
        const shown = [...list.querySelectorAll('.tk-list-row')].map((row) => row.dataset.key);
        const visible = new Set(shown);
        const full = sortByOrder(items(), cleanOrder(settings.get(key))).map((item) => item.key);
        let at = 0;
        settings.set(key, full.map((entry) => (visible.has(entry) ? shown[at++] : entry)));
    }

    function place(pointerY) {
        const row = drag.row;
        let delta = pointerY - drag.originY;
        for (;;) {
            const { prev, next } = rowsOf(row);
            if (next && delta > next.offsetHeight / 2) {
                next.after(row);
                drag.originY += next.offsetHeight;
            } else if (prev && delta < -prev.offsetHeight / 2) {
                prev.before(row);
                drag.originY -= prev.offsetHeight;
            } else {
                // 묶음의 끝에서는 더 나가지 않는다
                if (!next) delta = Math.min(delta, 0);
                if (!prev) delta = Math.max(delta, 0);
                break;
            }
            delta = pointerY - drag.originY;
        }
        row.style.transform = `translateY(${delta}px)`;
    }

    // 끌고 있는 동안 창의 위아래 끝에 가까이 가면 목록을 밀어 준다.
    function autoScroll() {
        if (!drag) return;
        const scroller = drag.scroller;
        if (scroller) {
            const box = scroller.getBoundingClientRect();
            const edge = 48;
            const speed = drag.lastY < box.top + edge ? -Math.ceil((box.top + edge - drag.lastY) / 4)
                : drag.lastY > box.bottom - edge ? Math.ceil((drag.lastY - (box.bottom - edge)) / 4) : 0;
            if (speed) {
                const before = scroller.scrollTop;
                scroller.scrollTop += Math.max(-16, Math.min(16, speed));
                const moved = scroller.scrollTop - before;
                if (moved) {
                    drag.originY -= moved;
                    place(drag.lastY);
                }
            }
        }
        drag.frame = requestAnimationFrame(autoScroll);
    }

    function start(event, row) {
        if (drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
        event.preventDefault();
        drag = { row, originY: event.clientY, lastY: event.clientY, id: event.pointerId, scroller: row.closest('.tk-body'), frame: 0 };
        row.classList.add('tk-dragging');
        list.classList.add('tk-drag-active');
        try { row.setPointerCapture(event.pointerId); } catch { /* 이미 끝난 포인터 */ }
        drag.frame = requestAnimationFrame(autoScroll);
    }

    function move(event) {
        if (!drag || event.pointerId !== drag.id) return;
        drag.lastY = event.clientY;
        place(event.clientY);
    }

    function end(event) {
        if (!drag || (event && event.pointerId !== drag.id)) return;
        const { row, frame } = drag;
        cancelAnimationFrame(frame);
        drag = null;
        row.style.transform = '';
        row.classList.remove('tk-dragging');
        list.classList.remove('tk-drag-active');
        save();
    }

    // 키보드: 손잡이에 초점을 두고 위·아래 화살표로 옮긴다.
    function onKey(event, row) {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const { prev, next } = rowsOf(row);
        if (event.key === 'ArrowUp' && prev) prev.before(row);
        else if (event.key === 'ArrowDown' && next) next.after(row);
        else return;
        const moved = row.dataset.key;
        save();
        // 저장하면 목록을 다시 그리므로 같은 항목의 손잡이를 다시 찾아 초점을 돌려준다.
        [...list.querySelectorAll('.tk-list-row')].find((entry) => entry.dataset.key === moved)?.querySelector('.tk-order-grip')?.focus({ preventScroll: true });
    }

    function render() {
        if (drag) return; // 끄는 중에는 다시 그리지 않는다
        const gone = new Set(hidden?.() ?? []);
        const all = items().filter((item) => !gone.has(item.key));
        const stored = cleanOrder(settings.get(key));
        // 설정 창은 다른 설정이 바뀔 때도 이 목록을 다시 맞추러 온다. 보여 줄 것이 그대로면 손대지 않는다.
        const signature = JSON.stringify([all.map((item) => [item.key, item.text, item.icon, item.group]), stored]);
        if (signature === drawn) return;
        drawn = signature;
        if (!all.length) {
            list.replaceChildren(h('div', { class: 'tk-list-empty', text: empty ?? '항목이 없습니다.' }));
            return;
        }
        const groupNames = [...new Set(all.map((item) => item.group ?? ''))];
        list.replaceChildren(...groupNames.flatMap((name) => [
            groupNames.length > 1 && h('div', { class: 'tk-order-group', text: name }),
            ...sortByOrder(all.filter((item) => (item.group ?? '') === name), stored).map((item) => {
                const grip = h('button', {
                    type: 'button', class: 'tk-icon-btn tk-order-grip', title: '끌어서 옮기기 (키보드: 위·아래 화살표)', 'aria-label': `${item.text} 옮기기`,
                }, icon('fa-grip-vertical'));
                const row = h('div', { class: 'tk-list-row', 'data-key': item.key },
                    grip,
                    item.icon ? h('i', { class: `tk-check-icon ${item.icon}`, 'aria-hidden': 'true' }) : h('i', { class: 'tk-check-icon', 'aria-hidden': 'true' }),
                    h('span', { class: 'tk-list-name', text: item.text }));
                // 손잡이는 손가락·마우스 모두, 줄의 나머지 부분은 마우스로만 잡는다(손가락으로는 목록을 밀어 넘길 수 있어야 한다).
                grip.addEventListener('pointerdown', (event) => start(event, row));
                row.addEventListener('pointerdown', (event) => { if (event.pointerType === 'mouse' && !event.target.closest('.tk-order-grip')) start(event, row); });
                row.addEventListener('pointermove', move);
                row.addEventListener('pointerup', end);
                row.addEventListener('pointercancel', end);
                grip.addEventListener('keydown', (event) => onKey(event, row));
                return row;
            }),
        ]).filter(Boolean));
    }

    return { el, set: render, setDisabled() {} };
}
