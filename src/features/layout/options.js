// 입력창 왼쪽 메뉴(☰): 쓰지 않는 항목을 골라서 뺀다.
//
// 목록은 설정 창을 열 때 메뉴(#options)에서 읽는다. 실리태번은 상황에 따라 항목을 감췄다 보였다 하므로
// (채팅을 열지 않았을 때 등) 지금 보이는지와 상관없이 메뉴에 들어 있는 항목을 모두 보여 준다.
// id가 있는 항목은 CSS로, 다른 확장이 id 없이 넣은 항목은 이름으로 찾아 클래스를 붙여 뺀다.

import { registerFeature } from '../../core/features.js';
import { styleSheet } from '../../core/style.js';
import { buildOrderList, cleanOrder, sortByOrder } from '../../ui/order-list.js';

const KEY = 'layout.optionsHidden';
const ORDER = 'layout.optionsOrder';
const HIDDEN = 'tk-options-hidden';
const content = () => document.querySelector('#options .options-content');
const normalize = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** 메뉴에 들어 있는 항목: { el, key, text, icon } */
function items() {
    const found = new Map();
    for (const el of content()?.querySelectorAll(':scope > a') ?? []) {
        // 실리태번이 쓰지 않고 늘 감춰 두는 예전 항목(displayNone: "Toggle Panels" 등)은 메뉴에 나올 일이 없으므로 목록에도 넣지 않는다.
        if (el.classList.contains('displayNone')) continue;
        const text = normalize(el.textContent);
        if (!text) continue;
        const key = el.id ? `id:${el.id}` : `text:${text}`;
        const icon = el.querySelector('[class*="fa-"]');
        const glyph = icon ? [...icon.classList].filter((name) => name.startsWith('fa') && name !== 'fa-lg').join(' ') : '';
        // 같은 id의 항목이 둘이면 하나로 본다.
        if (!found.has(key)) found.set(key, { key, text, icon: glyph, els: [] });
        found.get(key).els.push(el);
    }
    return [...found.values()];
}

const clean = (value) => (Array.isArray(value) ? value : []).filter((key) => typeof key === 'string' && /^(id|text):./.test(key));

{
    const sheet = styleSheet('tk-options-hidden');
    let observer = null;
    let keys = [];

    const markByText = () => {
        const textKeys = new Set(keys.filter((key) => key.startsWith('text:')));
        for (const item of items()) for (const el of item.els) el.classList.toggle(HIDDEN, textKeys.has(item.key));
    };

    const apply = (get) => {
        keys = clean(get(KEY));
        sheet.set([
            ...keys.filter((key) => key.startsWith('id:')).map((key) => `#options .options-content > #${CSS.escape(key.slice(3))} { display: none !important; }`),
            `#options .options-content > .${HIDDEN} { display: none !important; }`,
        ].join('\n'));
        markByText();
        const menu = content();
        if (menu && !observer) {
            // 다른 확장이 항목을 나중에 넣어도 따라간다. 메뉴의 자식 목록만 본다.
            observer = new MutationObserver(markByText);
            observer.observe(menu, { childList: true });
        }
    };

    registerFeature({
        id: KEY,
        isActive: (get) => clean(get(KEY)).length > 0,
        settings: [{
            key: KEY, type: 'checklist', category: 'menu', group: '입력창 메뉴', default: [], invert: true,
            label: '입력창 왼쪽 메뉴(☰) 항목', desc: '체크를 끄면 그 항목이 입력창 왼쪽 ☰ 메뉴에서 빠집니다. 다른 확장이 넣은 항목도 여기에 나타납니다. 실리태번이 상황에 따라 감추는 항목(채팅을 열지 않았을 때 등)은 체크해 두어도 그때는 보이지 않습니다.',
            options: () => items().map((item) => [item.key, item.text, item.icon]),
            empty: '메뉴 항목을 찾지 못했습니다.',
        }],
        enable: apply,
        update: apply,
        disable() {
            sheet.remove();
            observer?.disconnect();
            observer = null;
            keys = [];
            for (const el of document.querySelectorAll(`#options .${HIDDEN}`)) el.classList.remove(HIDDEN);
        },
    });
}

// ── 순서 ──
// 메뉴 칸을 세로로 늘어놓는 상자로 바꾸고 항목마다 차례 번호(order)를 준다. 요소를 옮기지 않으므로 끄면 그대로 돌아간다.
// 실리태번이 묶음 사이에 넣어 둔 구분선은 순서를 바꾸면 뜻이 없어지므로 감춘다.
{
    const sheet = styleSheet('tk-options-order');
    let observer = null;
    let stored = [];

    const mark = () => {
        const all = items();
        const sorted = sortByOrder(all, stored);
        const known = new Set(stored);
        // 저장된 항목은 앞쪽 번호(음수), 그 뒤에 생긴 항목은 0으로 두어 뒤에 원래 순서대로 오게 한다.
        sorted.forEach((item, at) => { for (const el of item.els) el.style.order = known.has(item.key) ? String(at - sorted.length) : ''; });
    };

    const apply = (get) => {
        stored = cleanOrder(get(ORDER));
        sheet.set(`#options .options-content { display: flex !important; flex-direction: column !important; }
#options .options-content > hr { display: none !important; }`);
        mark();
        const menu = content();
        if (menu && !observer) {
            observer = new MutationObserver(mark);
            observer.observe(menu, { childList: true });
        }
    };

    registerFeature({
        id: ORDER,
        isActive: (get) => cleanOrder(get(ORDER)).length > 0,
        settings: [{
            type: 'custom', category: 'menu', group: '입력창 메뉴',
            keys: [ORDER], defaults: { [ORDER]: [] },
            label: '항목 순서', desc: '줄을 끌어서 입력창 왼쪽 ☰ 메뉴의 순서를 바꿉니다. 위에서 체크한 항목만 나옵니다. 순서를 바꾸면 메뉴의 구분선은 보이지 않습니다. 되돌리기를 누르면 원래 순서로 돌아갑니다.',
            build: (settings) => buildOrderList(settings, { key: ORDER, items, hidden: () => clean(settings.get(KEY)), empty: '보이는 항목이 없습니다.' }),
        }],
        enable: apply,
        update: apply,
        disable() {
            sheet.remove();
            observer?.disconnect();
            observer = null;
            stored = [];
            for (const item of items()) for (const el of item.els) el.style.order = '';
        },
    });
}
