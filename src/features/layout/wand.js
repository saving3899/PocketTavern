// 요술봉 메뉴: 항목 숨기기, 메뉴에 고정, 포켓태번 설정 바로가기.

import { registerFeature } from '../../core/features.js';
import { styleSheet } from '../../core/style.js';
import { openSettings } from '../../ui/dialog.js';
import { h, icon, keepFocus } from '../../ui/controls.js';
import { cleanIds, cleanPins, holder, wandItems } from './dom.js';
import { refreshMenu, runPinned } from './mode.js';
import { NAME } from '../../core/meta.js';
import { buildOrderList, cleanOrder, sortByOrder } from '../../ui/order-list.js';

const wandMenu = () => document.getElementById('extensionsMenu');

// ── 설정 창의 요술봉 항목 목록 (보이기 체크 + 고정 핀) ──

function buildWandList(settings) {
    const list = h('div', { class: 'tk-list' });
    let drawn = null;
    // 설정 창을 열 때마다 다시 읽지만, 열어 둔 채로 다른 확장이 항목을 넣었을 때를 위해 버튼도 둔다.
    const refresh = h('button', { type: 'button', class: 'tk-text-btn', text: '목록 새로고침', onClick: () => { drawn = null; render(); } });
    const el = h('div', { class: 'tk-wand' }, list, h('div', { class: 'tk-row-foot' }, refresh));

    function render() {
        const hidden = new Set(cleanIds(settings.get('layout.wandHidden')));
        const pinned = cleanPins(settings.get('layout.wandPinned'));
        const pinnedKeys = new Set(pinned.map((pin) => pin.key));
        const present = wandItems();
        const presentKeys = new Set(present.map((item) => item.key));
        // 고정했지만 지금 요술봉 메뉴에 없는 항목도 보여 준다. 그래야 고정을 풀 수 있다.
        const missing = pinned.filter((pin) => !presentKeys.has(pin.key)).map((pin) => ({ ...pin, missing: true }));
        const rows = [...present, ...missing];
        // 다른 설정이 바뀔 때도 다시 맞추러 온다. 보여 줄 것이 그대로면 손대지 않는다.
        const signature = JSON.stringify(rows.map((item) => [item.key, item.text, !!item.missing, hidden.has(item.key), pinnedKeys.has(item.key), item.missing ? true : item.shown]));
        if (signature === drawn) return;
        drawn = signature;

        if (!rows.length) {
            list.replaceChildren(h('div', { class: 'tk-list-empty', text: '요술봉 메뉴에 항목이 없습니다. 요술봉 메뉴에 항목을 추가하는 확장이 켜져 있으면 여기에 나타납니다.' }));
            return;
        }

        keepFocus(list, () => list.replaceChildren(...rows.map((item) => {
            const isPinned = pinnedKeys.has(item.key);
            const check = h('input', {
                type: 'checkbox', 'data-focus': `check:${item.key}`, checked: !hidden.has(item.key), disabled: item.missing,
                onChange: () => {
                    const next = new Set(cleanIds(settings.get('layout.wandHidden')));
                    if (check.checked) next.delete(item.key); else next.add(item.key);
                    settings.set('layout.wandHidden', [...next]);
                },
            });
            const pin = h('button', {
                type: 'button', class: 'tk-icon-btn tk-pin-toggle', 'data-focus': `pin:${item.key}`, 'aria-pressed': String(isPinned),
                title: isPinned ? '메뉴에서 고정 해제' : '메뉴에 고정', 'aria-label': `${item.text} ${isPinned ? '고정 해제' : '메뉴에 고정'}`,
                onClick: () => {
                    const current = cleanPins(settings.get('layout.wandPinned'));
                    settings.set('layout.wandPinned', isPinned
                        ? current.filter((entry) => entry.key !== item.key)
                        : [...current, { key: item.key, text: item.text, icon: item.icon }]);
                },
            }, icon('fa-thumbtack'));
            return h('div', { class: 'tk-list-row' },
                h('label', { class: 'tk-check' }, check,
                    h('span', { class: 'tk-check-text', text: item.text }),
                    item.missing && h('span', { class: 'tk-list-note', text: '찾을 수 없음' }),
                    // 체크해 두었는데도 메뉴에 안 나오는 항목: 실리태번이나 테마, 그 확장이 지금 감춰 둔 것이다.
                    !item.missing && !hidden.has(item.key) && item.shown === false && h('span', { class: 'tk-list-note tk-list-note-soft', text: '지금은 감춰져 있음' })),
                pin);
        })));
    }

    return { el, set: render, setDisabled() {} };
}

// ── 숨기기 ──
// id가 있는 항목은 CSS로, 없는 항목은 이름으로 찾아 클래스를 붙인다. 메뉴 내용이 바뀌면 다시 맞춘다.
{
    const sheet = styleSheet('tk-wand-hidden');
    let observer = null;
    let keys = [];

    const markByText = () => {
        const textKeys = new Set(keys.filter((key) => key.startsWith('text:')));
        for (const item of wandItems()) item.el.classList.toggle('tk-wand-hidden', textKeys.has(item.key));
    };

    const apply = (get) => {
        keys = cleanIds(get('layout.wandHidden'));
        sheet.set(keys.filter((key) => key.startsWith('id:'))
            .map((key) => `#extensionsMenu #${CSS.escape(key.slice(3))} { display: none !important; }`).join('\n'));
        markByText();
        const menu = wandMenu();
        if (menu && !observer) {
            observer = new MutationObserver(markByText);
            observer.observe(menu, { childList: true, subtree: true });
        }
    };

    registerFeature({
        id: 'layout.wandHidden',
        isActive: (get) => get('layout.wandHidden').length > 0,
        settings: [{
            type: 'custom', category: 'menu', group: '요술봉 메뉴',
            keys: ['layout.wandHidden', 'layout.wandPinned'],
            defaults: { 'layout.wandHidden': [], 'layout.wandPinned': [] },
            label: '요술봉 메뉴 항목', desc: '체크는 요술봉 메뉴에 보이기, 핀은 위 메뉴에 바로가기로 고정입니다.',
            build: buildWandList,
        }],
        enable: apply,
        update: apply,
        disable() {
            sheet.remove();
            observer?.disconnect();
            observer = null;
            keys = [];
            for (const el of document.querySelectorAll('.tk-wand-hidden')) el.classList.remove('tk-wand-hidden');
        },
    });
}

// ── 순서 ──
// 요술봉 메뉴는 이미 세로로 늘어놓는 상자다. 항목마다 차례 번호(order)를 주면 요소를 옮기지 않고 순서만 바뀐다.
// 확장마다 자기 항목을 담아 두는 칸은 그 안의 항목이 메뉴에 바로 놓인 것처럼 취급되게 풀어 준다(display: contents).
{
    const sheet = styleSheet('tk-wand-order');
    const FLAT = 'tk-wand-flat';
    let observer = null;
    let stored = [];

    const clear = () => {
        for (const item of wandItems()) item.el.style.order = '';
        for (const el of document.querySelectorAll(`#extensionsMenu .${FLAT}`)) el.classList.remove(FLAT);
    };

    const mark = () => {
        const menu = wandMenu();
        if (!menu) return;
        const all = wandItems();
        const sorted = sortByOrder(all, stored);
        const known = new Set(stored);
        sorted.forEach((item, at) => {
            // 저장된 항목은 앞쪽 번호(음수), 그 뒤에 생긴 항목은 0으로 두어 뒤에 원래 순서대로 오게 한다.
            const order = known.has(item.key) ? String(at - sorted.length) : '';
            if (item.el.style.order !== order) item.el.style.order = order;
            for (let box = item.el.parentElement; box && box !== menu; box = box.parentElement) box.classList.add(FLAT);
        });
    };

    const apply = (get) => {
        stored = cleanOrder(get('layout.wandOrder'));
        // 확장이 자기 칸을 통째로 감춰 둔 경우(끈 기능의 항목)는 풀지 않는다. 풀면 감춘 항목이 나타난다.
        sheet.set(`#extensionsMenu .${FLAT}:not([style*="display: none"]):not([style*="display:none"]):not(.displayNone):not([hidden]) { display: contents !important; }
#extensionsMenu > #tk-wand-settings { order: 1000; }`);
        mark();
        const menu = wandMenu();
        if (menu && !observer) {
            observer = new MutationObserver(mark);
            observer.observe(menu, { childList: true, subtree: true });
        }
    };

    registerFeature({
        id: 'layout.wandOrder',
        isActive: (get) => cleanOrder(get('layout.wandOrder')).length > 0,
        settings: [{
            type: 'custom', category: 'menu', group: '요술봉 메뉴',
            keys: ['layout.wandOrder'], defaults: { 'layout.wandOrder': [] },
            label: '항목 순서', desc: '줄을 끌어서 요술봉 메뉴의 순서를 바꿉니다. 지금 요술봉 메뉴에 실제로 나오는 항목만 보여 줍니다(체크를 끈 항목, 실리태번·테마·그 확장이 감춰 둔 항목은 빠집니다). 되돌리기를 누르면 원래 순서로 돌아갑니다.',
            build: (settings) => buildOrderList(settings, {
                // 메뉴에 실제로 나오는 항목만 보여 준다: 여기서 숨긴 것과, 테마나 그 확장이 감춰 둔 것은 뺀다.
                key: 'layout.wandOrder', items: wandItems,
                hidden: () => [...cleanIds(settings.get('layout.wandHidden')), ...wandItems().filter((item) => !item.shown).map((item) => item.key)],
                empty: '보이는 항목이 없습니다.',
            }),
        }],
        enable: apply,
        update: apply,
        disable() {
            sheet.remove();
            observer?.disconnect();
            observer = null;
            stored = [];
            clear();
        },
    });
}

// ── 메뉴에 고정 ──
// 상단바와 PC 사이드바에서는 확장 버튼 바로 뒤에 아이콘으로 놓는다.
// 햄버거와 모바일 사이드바에서는 ☰ 메뉴 목록에 들어간다(그쪽은 mode.js가 그린다).
// 고정 항목은 실리태번 메뉴 버튼과 같은 구조(.drawer > .drawer-toggle > .drawer-icon)로 만든다.
// 실리태번 기본 규칙이든 사용자 테마든 메뉴 버튼에 주는 모양이 고정 항목에도 그대로 걸린다.
// 실리태번은 처음 화면을 만들 때만 메뉴 버튼에 동작을 걸므로, 나중에 넣는 이 버튼에는 실리태번 동작이 붙지 않는다.
{
    let nodes = [];

    const render = (get) => {
        for (const node of nodes) node.remove();
        const root = holder();
        if (!root) return;
        nodes = cleanPins(get('layout.wandPinned')).map((pin) => {
            const run = () => runPinned(pin);
            const toggle = h('div', {
                class: 'drawer-toggle tk-pin-button', role: 'button', tabindex: '0', title: pin.text, 'aria-label': pin.text,
                onClick: run,
                onKeydown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); run(); } },
            }, h('div', { class: `drawer-icon fa-fw tk-pin-icon ${pin.icon}`, 'aria-hidden': 'true', 'data-tk-label': pin.text }));
            return h('div', { class: 'drawer tk-own tk-pin', 'data-tk-pin': pin.key }, toggle);
        });
        const anchor = document.getElementById('extensions-settings-button');
        if (anchor?.parentElement === root) anchor.after(...nodes);
        else root.append(...nodes);
        refreshMenu();
    };

    registerFeature({
        id: 'layout.wandPinned',
        watch: ['layout.wandPinned'],
        isActive: (get) => get('layout.wandPinned').length > 0,
        enable: render,
        update: render,
        disable() {
            for (const node of nodes) node.remove();
            nodes = [];
            refreshMenu();
        },
    });
}

// ── 포켓태번 설정 바로가기 ──
{
    let item = null;

    registerFeature({
        id: 'layout.wandShortcut',
        isActive: (get) => get('layout.wandShortcut'),
        settings: [{
            key: 'layout.wandShortcut', type: 'toggle', category: 'menu', group: '요술봉 메뉴', default: false,
            label: `요술봉 메뉴에 ${NAME} 설정 바로가기`, desc: `요술봉 메뉴 맨 아래에 "${NAME} 설정"을 추가합니다.`,
        }],
        enable() {
            const menu = wandMenu();
            if (!menu) return;
            // 요술봉 메뉴는 아무 곳이나 누르면 실리태번이 알아서 닫는다.
            item = h('div', { class: 'list-group-item flex-container flexGap5 interactable tk-own', id: 'tk-wand-settings', tabindex: '0', onClick: openSettings },
                h('div', { class: 'fa-solid fa-sliders extensionsMenuExtensionButton' }), h('span', { text: `${NAME} 설정` }));
            menu.append(item);
        },
        disable() {
            item?.remove();
            item = null;
        },
    });
}
