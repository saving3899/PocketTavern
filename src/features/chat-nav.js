// 채팅 이동 버튼: 맨 위, 이전 메시지, 다음 메시지, 맨 아래.
//
// 버튼은 채팅창(#chat) 바로 뒤, 입력창 앞에 넣은 높이 0짜리 기준선에 매단다.
// 채팅창과 같은 층(z-index 30)이고 순서상 채팅창 다음, 입력창 앞이라 채팅 글 위에는 보이고
// 입력창 쪽에서 다른 확장이 띄우는 창(전개지시 등)에는 덮인다.
// 위쪽 자리는 채팅창 높이만큼 위로 올려 놓는다(높이는 채팅창 크기가 바뀔 때마다 다시 잰다).
// 더 갈 곳이 없는 방향의 버튼은 숨긴다.

import { registerFeature } from '../core/features.js';
import { h, icon } from '../ui/controls.js';

const POSITIONS = [
    ['top-left', '왼쪽 위'], ['top-center', '가운데 위'], ['top-right', '오른쪽 위'],
    ['bottom-left', '왼쪽 아래'], ['bottom-center', '가운데 아래'], ['bottom-right', '오른쪽 아래'],
];
const EDGE = 10; // 끝에서 이만큼 안쪽이면 끝에 닿은 것으로 본다

const chat = () => document.getElementById('chat');

let anchor = null;
let buttons = null;
let stop = null;
// 마지막으로 써 넣은 값. 스크롤할 때마다 불리므로 같은 값은 다시 쓰지 않는다(쓰면 모양을 다시 계산하게 된다).
let last = {};

function setVar(name, value) {
    if (last[name] === value) return;
    last[name] = value;
    if (value === null) anchor.style.removeProperty(name);
    else anchor.style.setProperty(name, value);
}

function messageTops(el) {
    const base = el.getBoundingClientRect().top - el.scrollTop;
    return [...el.querySelectorAll(':scope > .mes')]
        .filter((mes) => mes.offsetParent !== null)
        .map((mes) => mes.getBoundingClientRect().top - base);
}

function scrollTo(el, top) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
}

const actions = {
    top: (el) => scrollTo(el, 0),
    bottom: (el) => scrollTo(el, el.scrollHeight),
    // 지금 보는 메시지의 중간이면 그 메시지의 처음으로, 처음이면 앞 메시지로 간다.
    prev: (el) => scrollTo(el, messageTops(el).filter((top) => top < el.scrollTop - 5).pop() ?? 0),
    next: (el) => scrollTo(el, messageTops(el).find((top) => top > el.scrollTop + 5) ?? el.scrollHeight),
};

// 햄버거·모바일 사이드바에서는 위쪽 자리의 버튼 줄을 바로 위의 ☰(왼쪽)·캐릭터(오른쪽) 버튼과 같은 세로줄에 맞춘다.
function alignWithTopButtons(el) {
    // 이 값은 햄버거·모바일 사이드바에서만 쓴다. 다른 형태에서는 남겨 두지 않는다.
    if (!document.body.matches('.tk-layout-hamburger, .tk-layout-overlay')) {
        setVar('--tk-nav-left', null);
        setVar('--tk-nav-right', null);
        return;
    }
    const box = el.getBoundingClientRect();
    const menu = document.querySelector('#tk-menu .tk-menu-button');
    const character = document.querySelector('#rightNavHolder > .drawer-toggle');
    const visible = (node) => node && node.getClientRects().length && getComputedStyle(node).display !== 'none';
    setVar('--tk-nav-left', visible(menu) ? `${Math.round(menu.getBoundingClientRect().left - box.left)}px` : null);
    setVar('--tk-nav-right', visible(character) ? `${Math.round(box.right - character.getBoundingClientRect().right)}px` : null);
}

// 스크롤하거나 메시지가 늘 때: 끝에 닿았는지만 본다. 답변이 흘러나오는 동안 프레임마다 불리므로 가볍게 둔다.
function refreshEdges() {
    const el = chat();
    if (!el || !buttons) return;
    const top = el.scrollTop;
    const atTop = top <= EDGE;
    const atBottom = top >= el.scrollHeight - el.clientHeight - EDGE;
    if (atTop !== last.atTop) {
        last.atTop = atTop;
        buttons.top.classList.toggle('tk-gone', atTop);
        buttons.prev.classList.toggle('tk-gone', atTop);
    }
    if (atBottom !== last.atBottom) {
        last.atBottom = atBottom;
        buttons.next.classList.toggle('tk-gone', atBottom);
        buttons.bottom.classList.toggle('tk-gone', atBottom);
    }
}

// 버튼 줄을 화면의 온 픽셀 자리에 놓는다. 채팅창 높이가 소수로 떨어지면 버튼 줄이 반 픽셀 자리에 놓여
// 테두리와 아이콘이 서로 어긋나 보인다(아이콘이 위로 치우쳐 보인다).
let snap = { x: 0, y: 0 };

function snapToPixels() {
    const set = anchor.firstElementChild;
    const rect = set.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = window.devicePixelRatio || 1;
    const fix = (value) => Math.round(value * ratio) / ratio - value;
    // 지금 옮겨 둔 만큼을 빼고 원래 자리에서 다시 계산한다.
    snap = { x: fix(rect.left - snap.x), y: fix(rect.top - snap.y) };
    setVar('--tk-nav-snap-x', `${snap.x.toFixed(3)}px`);
    setVar('--tk-nav-snap-y', `${snap.y.toFixed(3)}px`);
}

// 채팅창 크기나 메뉴 형태가 바뀔 때: 높이와 줄맞춤을 다시 잰다.
function refreshPlace() {
    const el = chat();
    if (!el || !buttons) return;
    setVar('--tk-chat-h', `${el.clientHeight}px`);
    alignWithTopButtons(el);
    snapToPixels();
    refreshEdges();
}

function place(position) {
    const el = chat();
    anchor.dataset.position = position;
    if (anchor.previousElementSibling !== el) el.after(anchor);
    setVar('--tk-chat-h', `${el.clientHeight}px`);
}

function enable(get) {
    const el = chat();
    if (!el) return;

    const button = (name, label, glyph) => h('button', {
        type: 'button', class: 'tk-nav-button', title: label, 'aria-label': label, onClick: () => actions[name](el),
    }, icon(glyph));
    buttons = {
        top: button('top', '맨 위로', 'fa-angles-up'),
        prev: button('prev', '이전 메시지', 'fa-angle-up'),
        next: button('next', '다음 메시지', 'fa-angle-down'),
        bottom: button('bottom', '맨 아래로', 'fa-angles-down'),
    };
    anchor = h('div', { id: 'tk-chat-nav', class: 'tk-ui tk-own' },
        h('div', { class: 'tk-nav-set', role: 'group', 'aria-label': '채팅 이동' }, buttons.top, buttons.prev, buttons.next, buttons.bottom));
    place(get('chat.navPosition'));

    // 한 프레임에 한 번만 다시 계산한다. 자리까지 다시 잴 일이 있으면 그것 하나로 끝낸다(끝 확인을 포함한다).
    let queued = 0;
    let wholePlace = false;
    const run = () => {
        queued = 0;
        if (wholePlace) refreshPlace(); else refreshEdges();
        wholePlace = false;
    };
    const queueEdges = () => { queued ||= requestAnimationFrame(run); };
    const queuePlace = () => { wholePlace = true; queueEdges(); };
    // 스크롤과 메시지 추가·삭제는 끝 확인만, 채팅창 크기와 메뉴 형태(body 클래스)는 자리까지.
    const resize = new ResizeObserver(queuePlace);
    const messages = new MutationObserver(queueEdges);
    const shape = new MutationObserver(queuePlace);
    el.addEventListener('scroll', queueEdges, { passive: true });
    resize.observe(el);
    messages.observe(el, { childList: true });
    shape.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    // 위쪽 버튼(☰·캐릭터)의 자리는 메뉴 쪽에서 버튼 줄의 여백으로 정한다. 그 값이 바뀌면 다시 맞춘다.
    const bar = document.getElementById('top-settings-holder');
    if (bar) shape.observe(bar, { attributes: true, attributeFilter: ['style'] });
    refreshPlace();

    stop = () => {
        el.removeEventListener('scroll', queueEdges);
        resize.disconnect();
        messages.disconnect();
        shape.disconnect();
        cancelAnimationFrame(queued);
    };
}

function disable() {
    stop?.();
    stop = null;
    anchor?.remove();
    anchor = null;
    buttons = null;
    last = {};
    snap = { x: 0, y: 0 };
}

registerFeature({
    id: 'chat.nav',
    isActive: (get) => get('chat.nav'),
    settings: [
        {
            key: 'chat.nav', type: 'toggle', category: 'chat', group: '이동 버튼', default: false,
            label: '이동 버튼 표시', desc: '맨 위, 이전 메시지, 다음 메시지, 맨 아래로 가는 버튼입니다. 더 갈 곳이 없는 방향의 버튼은 숨겨집니다.',
        },
        {
            key: 'chat.navPosition', type: 'spots', category: 'chat', group: '이동 버튼', default: 'bottom-center', sub: true,
            label: '위치', desc: '채팅창 안에서 버튼이 놓일 자리입니다.',
            options: POSITIONS, when: (get) => get('chat.nav'),
        },
    ],
    enable,
    disable,
    update: (get) => { if (anchor) { place(get('chat.navPosition')); refreshPlace(); } },
});
