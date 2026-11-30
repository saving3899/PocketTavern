// 메시지 버튼 고르기: 메시지마다 붙는 작업 버튼(번역, 복사, 수정 등)을 골라서 뺀다.
//
// 목록은 설정 창을 열 때 화면에서 읽는다. 실리태번 버튼은 메시지 틀(#message_template)에서,
// 다른 확장이 붙인 버튼은 그 틀이나 지금 채팅의 메시지에서 찾는다.
// 버튼은 고유한 클래스(예: mes_copy)로 알아보고, 고유한 클래스가 없으면 이름(title)으로 알아본다.
// 빼는 것은 CSS 한 장으로 한다. 메시지가 새로 그려져도 따로 손댈 것이 없다.

import { registerFeature } from '../core/features.js';
import { styleSheet } from '../core/style.js';
import { buildOrderList, cleanOrder, sortByOrder } from '../ui/order-list.js';

const KEY = 'chat.hiddenMesButtons';
const ORDER = 'chat.mesButtonsOrder';
// 메시지 버튼은 두 줄기로 나뉜다: ⋯를 눌러야 나오는 묶음과 늘 보이는 것. 순서는 같은 줄기 안에서만 바꿀 수 있다.
const EXTRA = '⋯를 펼치면 나오는 버튼';
const MAIN = '늘 보이는 버튼';
// 모양이나 동작에 쓰는 흔한 클래스. 버튼을 알아보는 데 쓰지 않는다.
const COMMON = new Set(['mes_button', 'interactable', 'menu_button', 'right_menu_button', 'hoverglow', 'clickable', 'displayNone', 'fa', 'fa-fw']);
// 목록에 넣지 않는 것: ⋯(펼치기)와 펼친 버튼 묶음. 포켓태번의 삭제 버튼은 목록에 넣어 여기서 뺄 수 있게 한다.
const SKIP = '.extraMesButtonsHint, .extraMesButtons';
const BUTTONS = ':scope > div, :scope > .extraMesButtons > div';

const ownClass = (el) => [...el.classList].find((name) => !COMMON.has(name) && !name.startsWith('fa-') && (!name.startsWith('tk-') || name === 'tk-mes-delete'));
const keyOf = (el) => {
    const own = ownClass(el);
    if (own) return `class:${own}`;
    const title = (el.getAttribute('title') ?? el.dataset.tooltip ?? '').trim();
    return title ? `title:${title}` : null;
};
const labelOf = (el, key) => ((el.getAttribute('title') || el.dataset.tooltip || '').split('\n')[0].trim() || key.replace(/^\w+:/, ''));
const iconOf = (el) => {
    const icon = el.matches('[class*="fa-"]') ? el : el.querySelector('[class*="fa-"]');
    return icon ? [...icon.classList].filter((name) => name.startsWith('fa')).join(' ') : '';
};

/**
 * 지금 화면에서 찾은 메시지 버튼: { key, text, icon, group, shown }
 *
 * 순서는 실제 메시지에 놓인 차례를 따른다. 다른 확장은 버튼을 메시지가 그려진 뒤에 끼워 넣으므로(앞쪽에 넣기도 한다)
 * 실리태번의 틀(#message_template)만 보면 실제와 다른 순서가 나온다. 메시지마다 붙은 버튼이 조금씩 다르므로
 * 버튼이 가장 많은 줄을 바탕으로 삼고, 다른 줄에만 있는 버튼은 그 줄에서 바로 앞에 있던 버튼 뒤에 끼워 넣는다.
 * shown은 지금 채팅의 메시지 가운데 그 버튼이 실제로 나오는 것이 하나라도 있는가이다
 * (상황에 따라 감춰지는 버튼, 테마나 확장이 감춘 버튼은 false). 채팅에 메시지가 없으면 모두 true로 본다.
 */
// 설정 창은 설정이 하나 바뀔 때마다 목록들을 다시 맞추는데, 그때 이 함수가 연달아 여러 번 불린다(체크 목록, 순서 목록).
// 같은 순간에는 한 번만 훑도록 결과를 잠깐 기억해 둔다. 긴 채팅에서도 느려지지 않게 최근 메시지만 본다.
const RECENT = 40;
let remembered = null;

function buttons() {
    if (remembered) return remembered;
    remembered = readButtons();
    Promise.resolve().then(() => { remembered = null; });
    return remembered;
}

function readButtons() {
    const read = (row) => [...row.querySelectorAll(BUTTONS)].filter((el) => !el.matches(SKIP))
        .map((el) => ({ el, key: keyOf(el) })).filter((entry) => entry.key);
    const chatRows = [...document.querySelectorAll('#chat .mes .mes_buttons')].slice(-RECENT).map(read);
    const templateRows = [...document.querySelectorAll('#message_template .mes_buttons')].map(read);
    // 실제 메시지(버튼이 많은 줄부터) 다음에 틀
    const rows = [...chatRows.sort((a, b) => b.length - a.length), ...templateRows];

    const order = [];
    const found = new Map();
    for (const row of rows) {
        let after = -1;
        for (const { el, key } of row) {
            const at = order.indexOf(key);
            if (at !== -1) {
                after = at;
                continue;
            }
            order.splice(after + 1, 0, key);
            after += 1;
            found.set(key, { key, text: labelOf(el, key), icon: iconOf(el), group: el.parentElement.classList.contains('extraMesButtons') ? EXTRA : MAIN, shown: !chatRows.length });
        }
    }
    for (const row of chatRows) {
        for (const { el, key } of row) {
            if (!found.get(key).shown && getComputedStyle(el).display !== 'none') found.get(key).shown = true;
        }
    }
    return order.map((key) => found.get(key));
}

/** 체크 목록용: [키, 이름, 아이콘] */
const options = () => buttons().map((button) => [button.key, button.text, button.icon]);

const selectorOf = (key) => (key.startsWith('class:')
    ? `.${CSS.escape(key.slice(6))}`
    : `[title="${CSS.escape(key.slice(6))}"]`);

{
    const sheet = styleSheet('tk-hidden-mes-buttons');
    const clean = (value) => (Array.isArray(value) ? value : []).filter((key) => typeof key === 'string' && /^(class|title):./.test(key));
    const apply = (get) => sheet.set(clean(get(KEY)).map((key) => `#chat .mes_buttons ${selectorOf(key)} { display: none !important; }`).join('\n'));

    registerFeature({
        id: KEY,
        isActive: (get) => clean(get(KEY)).length > 0,
        settings: [{
            key: KEY, type: 'checklist', category: 'chat', group: '메시지', default: [], invert: true,
            label: '메시지 버튼', desc: '체크를 끄면 그 버튼이 모든 메시지에서 빠집니다. 다른 확장이 붙인 버튼도 여기에 나타납니다.',
            options,
            empty: '메시지 버튼을 찾지 못했습니다.',
        }],
        enable: apply,
        update: apply,
        disable: () => sheet.remove(),
    });
}

// ── 순서 ──
// 버튼 줄은 원래 옆으로 늘어놓는 상자라서 버튼마다 차례 번호(order)만 주면 된다. CSS 한 장이라 메시지가 새로 그려져도 따로 손댈 것이 없다.
{
    const sheet = styleSheet('tk-mes-buttons-order');
    const validOrder = (value) => cleanOrder(value).filter((key) => /^(class|title):./.test(key));
    // 저장된 버튼은 앞쪽 번호(음수), 그 뒤에 생긴 버튼은 0으로 두어 뒤에 원래 순서대로 오게 한다.
    // ⋯ 버튼과 펼친 묶음은 늘 맨 앞 자리를 지킨다.
    const apply = (get) => {
        const stored = validOrder(get(ORDER));
        sheet.set([
            '#chat .mes_buttons > .extraMesButtonsHint, #chat .mes_buttons > .extraMesButtons { order: -10000; }',
            ...stored.map((key, at) => `#chat .mes_buttons ${selectorOf(key)} { order: ${at - stored.length}; }`),
        ].join('\n'));
    };

    registerFeature({
        id: ORDER,
        isActive: (get) => validOrder(get(ORDER)).length > 0,
        settings: [{
            type: 'custom', category: 'chat', group: '메시지',
            keys: [ORDER], defaults: { [ORDER]: [] },
            label: '메시지 버튼 순서', desc: '줄을 끌어서 메시지 버튼이 놓이는 순서를 바꿉니다(위에 있을수록 왼쪽). 지금 채팅의 메시지에 실제로 나오는 버튼만 보여 줍니다(체크를 끈 버튼, 상황에 따라 감춰진 버튼은 빠집니다). ⋯를 펼치면 나오는 버튼과 늘 보이는 버튼은 서로 다른 줄기라 그 안에서만 옮길 수 있습니다. 되돌리기를 누르면 원래 순서로 돌아갑니다.',
            // 지금 메시지에 실제로 나오는 버튼만 보여 준다: 여기서 뺀 것과, 지금 어느 메시지에도 나오지 않는 것은 뺀다.
            build: (settings) => buildOrderList(settings, {
                key: ORDER, items: buttons,
                hidden: () => [...(Array.isArray(settings.get(KEY)) ? settings.get(KEY) : []), ...buttons().filter((button) => !button.shown).map((button) => button.key)],
                empty: '보이는 버튼이 없습니다.',
            }),
        }],
        enable: apply,
        update: apply,
        disable: () => sheet.remove(),
    });
}
