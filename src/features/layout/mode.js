// 메뉴 형태: 상단바(기본) / 사이드바 / 햄버거.
//
// - 상단바: 아무것도 하지 않는다.
// - PC 사이드바: 상단 메뉴 컨테이너를 CSS로 왼쪽 세로 기둥으로 다시 배치한다.
// - 햄버거, 모바일 사이드바: 상단바 자리에 ☰와 캐릭터 버튼만 남기고, ☰를 누르면 메뉴가 열린다.
//   메뉴의 각 항목은 원래 드로어 아이콘을 대신 눌러 줄 뿐이다.
//
// 어떤 형태에서도 실리태번의 요소를 옮기지 않고, 팝업·모달의 위치는 건드리지 않는다.

import { registerFeature } from '../../core/features.js';
import * as settings from '../../core/settings.js';
import { openSettings } from '../../ui/dialog.js';
import { h, icon } from '../../ui/controls.js';
import { cleanIds, cleanPins, closeOpenDrawers, drawerIcon, drawerLabel, drawers, findWandItem, holder, iconClasses, openDrawers, toggleDrawer } from './dom.js';
import { NAME } from '../../core/meta.js';
import { iconChoice } from './icon-data.js';
import { watchLook } from '../../core/mirror.js';

const MOBILE = matchMedia('(max-width: 1000px)');
const MODE_CLASSES = ['tk-layout-sidebar', 'tk-layout-hamburger', 'tk-layout-overlay', 'tk-rail-expanded'];

// 그림 카드에 쓰는 도식. 색은 포켓태번 색 변수에서 온다.
const ART = {
    pcTopbar: '<rect x="36" y="18" width="68" height="64" rx="2" class="a-chat"/><rect x="36" y="6" width="68" height="10" rx="2" class="a-bar"/><rect x="40" y="71" width="60" height="7" rx="2" class="a-input"/>',
    pcSidebar: '<rect x="36" y="6" width="68" height="76" rx="2" class="a-chat"/><rect x="6" y="6" width="12" height="76" rx="2" class="a-bar"/><rect x="40" y="71" width="60" height="7" rx="2" class="a-input"/>',
    pcHamburger: '<rect x="36" y="18" width="68" height="64" rx="2" class="a-chat"/><rect x="36" y="6" width="12" height="10" rx="2" class="a-bar"/><rect x="92" y="6" width="12" height="10" rx="2" class="a-bar"/><rect x="40" y="71" width="60" height="7" rx="2" class="a-input"/>',
    mTopbar: '<rect x="46" y="6" width="48" height="76" rx="3" class="a-chat"/><rect x="46" y="6" width="48" height="10" rx="3" class="a-bar"/><rect x="50" y="71" width="40" height="7" rx="2" class="a-input"/>',
    mSidebar: '<rect x="46" y="6" width="48" height="76" rx="3" class="a-chat"/><rect x="46" y="6" width="12" height="10" rx="2" class="a-bar"/><rect x="82" y="6" width="12" height="10" rx="2" class="a-bar"/><rect x="50" y="71" width="40" height="7" rx="2" class="a-input"/><rect x="46" y="18" width="13" height="64" rx="2" class="a-bar a-over"/>',
    mHamburger: '<rect x="46" y="6" width="48" height="76" rx="3" class="a-chat"/><rect x="46" y="6" width="12" height="10" rx="2" class="a-bar"/><rect x="82" y="6" width="12" height="10" rx="2" class="a-bar"/><rect x="50" y="71" width="40" height="7" rx="2" class="a-input"/>',
};
const art = (shapes) => `<svg viewBox="0 0 140 88" aria-hidden="true">${shapes}</svg>`;

// 사이드바 펼침. PC와 모바일을 따로 둔다.
//   펼쳐 두기(설정): 켜면 늘 펼쳐져 있고 접기 버튼이 없다.
//   꺼 두면 사이드바 맨 위의 버튼으로 펼쳤다 접는다. 그 상태는 기기 종류별로 기억한다(설정 내보내기·초기화 대상은 아니다).
const KEEP_OPEN = { pc: 'layout.sidebarExpanded', mobile: 'layout.sidebarExpandedMobile' };
const OPENED = { pc: '_layout.railOpen', mobile: '_layout.railOpenMobile' };
settings.registerDefaults({ [OPENED.pc]: false, [OPENED.mobile]: false });
const device = () => (MOBILE.matches ? 'mobile' : 'pc');
const keptOpen = () => !!settings.get(KEEP_OPEN[device()]);
const isExpanded = () => keptOpen() || !!settings.get(OPENED[device()]);

let getSetting = null;
let mode = 'topbar';
let menuRoot = null;
let menuPanel = null;
let menuButton = null;
let railHead = null;
let railFoot = null;
let holderObserver = null;
let pointerSawOpen = null;

function currentMode() {
    const value = MOBILE.matches ? getSetting('layout.mobile') : getSetting('layout.pc');
    if (value === 'sidebar') return MOBILE.matches ? 'overlay' : 'sidebar';
    return value === 'hamburger' ? 'hamburger' : 'topbar';
}

// ── PC 사이드바 ──

function labelDrawers() {
    for (const drawer of drawers()) {
        const el = drawerIcon(drawer);
        if (el) el.dataset.tkLabel = drawerLabel(drawer);
    }
}

function unlabelDrawers() {
    for (const el of document.querySelectorAll('#top-settings-holder [data-tk-label]')) {
        if (!el.closest('.tk-own')) delete el.dataset.tkLabel;
    }
}

function buildRailTools() {
    const expand = h('button', {
        type: 'button', class: 'tk-rail-btn', 'data-tk': 'expand',
        onClick: () => { settings.set(OPENED[device()], !isExpanded()); apply(); },
    }, icon('fa-angles-right'), h('span', { class: 'tk-rail-label' }));
    const gear = h('button', { type: 'button', class: 'tk-rail-btn', title: `${NAME} 설정`, 'aria-label': `${NAME} 설정`, onClick: openSettings },
        icon('fa-sliders'), h('span', { class: 'tk-rail-label', text: `${NAME} 설정` }));
    railHead = h('div', { class: 'tk-own tk-rail-tool tk-rail-head' }, expand);
    railFoot = h('div', { class: 'tk-own tk-rail-tool tk-rail-foot' }, gear);
}

function syncExpandButton() {
    const button = railHead?.querySelector('[data-tk="expand"]');
    if (!button) return;
    const expanded = isExpanded();
    const label = expanded ? '사이드바 접기' : '사이드바 펼치기';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', String(expanded));
    button.querySelector('.tk-rail-label').textContent = label;
}

// ── 햄버거 / 모바일 사이드바 ──

function menuEntries() {
    const hidden = new Set(cleanIds(getSetting('layout.hiddenButtons')));
    const entries = drawers()
        .filter((drawer) => drawer.id !== 'rightNavHolder' && !hidden.has(drawer.id))
        .map((drawer) => ({
            id: drawer.id,
            label: drawerLabel(drawer),
            // 아이콘 팩이나 따로 고른 아이콘·그림이 있으면 그것을 쓴다.
            icon: iconChoice(getSetting, drawer.id)?.fa ?? iconClasses(drawerIcon(drawer)),
            image: iconChoice(getSetting, drawer.id)?.image ?? null,
            current: !!drawer.querySelector(':scope > .drawer-content.openDrawer'),
            run: () => toggleDrawer(drawer),
        }));
    const pins = cleanPins(getSetting('layout.wandPinned')).map((pin) => ({
        pin: pin.key,
        label: pin.text,
        icon: pin.icon,
        run: () => runPinned(pin),
    }));
    const at = entries.findIndex((entry) => entry.id === 'extensions-settings-button');
    entries.splice(at === -1 ? entries.length : at + 1, 0, ...pins);
    return entries;
}

export function runPinned(pin) {
    const item = findWandItem(pin.key);
    if (item) item.el.click();
    else toastr.warning(`요술봉 메뉴에서 "${pin.text}" 항목을 찾지 못했습니다. 그 기능을 제공하는 확장이 꺼져 있거나 이름이 바뀌었을 수 있습니다.`, NAME);
}

function renderMenu() {
    const items = menuEntries().map((entry) => h('button', {
        type: 'button', class: 'tk-menu-item', role: 'menuitem',
        'data-tk-drawer': entry.id, 'aria-current': entry.current ? 'true' : null, title: entry.label,
        onClick: () => {
            setMenuOpen(false);
            // 메뉴를 고르는 클릭이 끝난 다음에 연다. 실리태번이 같은 클릭을 "바깥 클릭"으로 보지 않게.
            setTimeout(entry.run, 0);
        },
    }, entry.image
        ? h('i', { class: 'tk-menu-image', 'aria-hidden': 'true', style: `background-image: url("${entry.image}")` })
        : h('i', { class: entry.icon, 'aria-hidden': 'true' }),
    h('span', { class: 'tk-menu-label', text: entry.label })));

    const settingsItem = h('button', {
        type: 'button', class: 'tk-menu-item tk-menu-settings', role: 'menuitem', title: `${NAME} 설정`,
        onClick: () => { setMenuOpen(false); openSettings(); },
    }, icon('fa-sliders'), h('span', { class: 'tk-menu-label', text: `${NAME} 설정` }));

    // 모바일 사이드바: PC 사이드바처럼 맨 위에 펼치기/접기 버튼을 둔다. 눌러도 메뉴는 열린 채로 있다.
    // "펼쳐 두기"를 켰으면 늘 펼쳐져 있으므로 버튼을 두지 않는다.
    let head = null;
    if (mode === 'overlay' && !keptOpen()) {
        const expanded = isExpanded();
        const label = expanded ? '사이드바 접기' : '사이드바 펼치기';
        head = h('div', { class: 'tk-menu-head' }, h('button', {
            type: 'button', class: 'tk-menu-item tk-menu-expand', title: label, 'aria-label': label, 'aria-expanded': String(expanded),
            // 목록을 다시 그리지 않고 이 버튼만 고친다. 다시 그리면 이름표가 새로 만들어져 부드럽게 펼쳐지지 않는다.
            onClick: (event) => {
                const next = !isExpanded();
                settings.set(OPENED[device()], next);
                apply();
                const text = next ? '사이드바 접기' : '사이드바 펼치기';
                const button = event.currentTarget;
                button.title = text;
                button.setAttribute('aria-label', text);
                button.setAttribute('aria-expanded', String(next));
                button.querySelector('.tk-menu-label').textContent = text;
            },
        }, icon('fa-angles-right'), h('span', { class: 'tk-menu-label', text: label })));
    }

    menuPanel.replaceChildren(
        ...(head ? [head] : []),
        h('div', { class: 'tk-menu-items' }, ...items),
        h('div', { class: 'tk-menu-foot' }, settingsItem));
}

function setMenuOpen(open) {
    if (!menuRoot) return;
    if (open) {
        renderMenu();
        // 모바일 사이드바는 ☰ 버튼 바로 아래에서 시작한다. 테마마다 버튼 줄 높이가 달라도 겹치지 않게 버튼 위치를 잰다.
        // 왼쪽 끝도 버튼과 같은 세로줄에 맞춘다.
        if (mode === 'overlay') {
            const button = menuButton.getBoundingClientRect();
            menuPanel.style.setProperty('--tk-rail-top', `${Math.round(button.bottom + 6)}px`);
            menuPanel.style.setProperty('--tk-rail-left', `${Math.round(button.left)}px`);
        } else {
            menuPanel.style.removeProperty('--tk-rail-top');
            menuPanel.style.removeProperty('--tk-rail-left');
        }
    }
    menuRoot.classList.toggle('tk-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    syncMenuButton();
}

// PC 사이드바를 펼친 채 왼쪽 패널(프리셋)을 열면 패널이 기둥에 밀려 좁아진다.
// 그때만 채팅 칸을 기둥 폭만큼 옆으로 비켜 패널이 원래 폭을 쓰게 한다(CSS). 여기서는 열렸는지만 표시한다.
function syncLeftPanel() {
    document.body.classList.toggle('tk-left-open', mode === 'sidebar' && !!document.querySelector('#left-nav-panel.openDrawer'));
}

function syncMenuButton() {
    syncLeftPanel();
    if (!menuButton) return;
    const closing = openDrawers().length > 0 && !menuRoot.classList.contains('tk-open');
    const label = closing ? '열린 패널 닫기' : '메뉴';
    menuButton.dataset.state = closing ? 'close' : 'menu';
    menuButton.title = label;
    menuButton.setAttribute('aria-label', label);
    menuButton.querySelector('i').className = `fa-solid ${closing || menuRoot.classList.contains('tk-open') ? 'fa-xmark' : 'fa-bars'}`;
    syncBand();
}

let bandPanel = null; // 지금 띠를 맞춰 둔 패널
let bandTimer = 0;

// 햄버거·모바일 사이드바에서 패널이 열리면 그 위의 버튼 줄을 패널과 같은 색으로 채운다.
// 비워 두면 패널 위로 채팅 글이 한 줄 비쳐 보인다. PC에서 채팅 옆에 열리는 패널(프리셋, 캐릭터)은 채팅을 덮지 않으므로 해당하지 않는다.
function syncBand() {
    const root = holder();
    if (!root) return;
    const band = mode === 'hamburger' || mode === 'overlay';
    const panel = band
        ? openDrawers().map((drawer) => drawer.querySelector(':scope > .drawer-content'))
            .find((content) => content && (MOBILE.matches || !content.matches('.fillLeft, .fillRight')))
        : null;
    document.body.classList.toggle('tk-band-filled', !!panel);
    const put = (name, value) => {
        if (value === null) root.style.removeProperty(name);
        else if (root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value);
    };
    if (!panel) {
        bandPanel = null;
        clearTimeout(bandTimer);
        for (const name of ['--tk-band-bg', '--tk-band-left', '--tk-band-width', '--tk-band-height', '--tk-panel-top']) put(name, null);
        return;
    }
    // 띠는 화면 맨 위부터 패널 윗변까지, 패널과 같은 폭으로 채운다. 테마가 버튼 줄이나 패널을 조금씩 띄워 놓아도
    // 그 틈으로 뒤가 비치지 않게, 버튼 줄 상자가 아니라 패널의 실제 자리를 잰다.
    // 패널의 둥근 모서리 뒤도 채워지도록 모서리 반지름만큼 패널 뒤로 더 내려 그린다.
    const look = getComputedStyle(panel);
    const box = panel.getBoundingClientRect();
    const radius = Math.max(parseFloat(look.borderTopLeftRadius) || 0, parseFloat(look.borderTopRightRadius) || 0);
    put('--tk-band-bg', look.backgroundColor);
    put('--tk-band-left', `${Math.round(box.left)}px`);
    put('--tk-band-width', `${Math.round(box.width)}px`);
    put('--tk-band-height', `${Math.round(box.top + Math.min(radius, 24))}px`);
    put('--tk-panel-top', `${Math.round(box.top)}px`);
    // 테마에 따라 패널이 미끄러지듯 열리기도 한다. 그러면 방금 잰 자리는 움직이는 도중의 것이므로, 다 열린 뒤에 한 번 더 잰다.
    if (bandPanel !== panel) {
        bandPanel = panel;
        clearTimeout(bandTimer);
        bandTimer = setTimeout(() => { if (bandPanel === panel) syncBand(); }, 450);
    }
}

// 햄버거·모바일 사이드바의 버튼 두 개는 채팅 칸의 양쪽 끝(글이 놓이는 칸의 왼쪽·오른쪽 끝)에 딱 붙인다.
// 테마가 버튼 줄이나 채팅 칸에 준 여백이 서로 달라도 같은 세로줄에 오도록 채팅 칸을 재서 맞춘다.
let stopEdges = null;

function alignEdges() {
    const root = holder();
    const chat = document.getElementById('chat');
    if (!root || !chat) return;
    const bar = root.getBoundingClientRect();
    const box = chat.getBoundingClientRect();
    if (!bar.width || !box.width) return;
    const look = getComputedStyle(chat);
    const px = (value) => parseFloat(value) || 0;
    const left = Math.max(0, Math.round(box.left + px(look.borderLeftWidth) + px(look.paddingLeft) - bar.left));
    const right = Math.max(0, Math.round(bar.right - (box.right - px(look.borderRightWidth) - px(look.paddingRight))));
    if (root.style.getPropertyValue('--tk-edge-left') !== `${left}px`) root.style.setProperty('--tk-edge-left', `${left}px`);
    if (root.style.getPropertyValue('--tk-edge-right') !== `${right}px`) root.style.setProperty('--tk-edge-right', `${right}px`);
    // 창 크기나 테마가 바뀌면 열린 패널의 자리도 달라진다.
    syncBand();
}

function watchEdges(on) {
    if (on) {
        stopEdges ??= watchLook(alignEdges);
        return;
    }
    stopEdges?.();
    stopEdges = null;
    const root = holder();
    for (const name of ['--tk-edge-left', '--tk-edge-right', '--tk-band-bg', '--tk-band-left', '--tk-band-width', '--tk-band-height', '--tk-panel-top']) root?.style.removeProperty(name);
    document.body.classList.remove('tk-band-filled');
}

function buildMenu() {
    menuButton = h('button', {
        type: 'button', class: 'tk-menu-button', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
        // 실리태번은 누르는 순간(mousedown/touchstart) 열린 패널을 닫는다. 그 전에 상태를 기억해 둔다.
        onPointerdown: () => { pointerSawOpen = openDrawers().length > 0; },
        onClick: () => {
            const closing = pointerSawOpen ?? openDrawers().length > 0;
            pointerSawOpen = null;
            if (closing) {
                setMenuOpen(false);
                closeOpenDrawers();
                return;
            }
            setMenuOpen(!menuRoot.classList.contains('tk-open'));
        },
    }, icon('fa-bars'));
    menuPanel = h('div', { class: 'tk-menu-panel', role: 'menu', 'aria-label': '메뉴' });
    return h('div', { class: 'tk-own tk-ui tk-menu', id: 'tk-menu' }, menuButton, menuPanel);
}

function onDocumentPointer(event) {
    if (menuRoot?.classList.contains('tk-open') && !menuRoot.contains(event.target)) setMenuOpen(false);
}

function onDocumentKey(event) {
    if (event.key === 'Escape' && menuRoot?.classList.contains('tk-open')) {
        setMenuOpen(false);
        menuButton.focus();
    }
}

// ── 적용 ──

// 메뉴 형태를 바꾼 직후 화면을 다시 계산시킨다(페이지를 새로 여는 것이 아니다).
// 테마나 다른 확장은 페이지를 열 때나 창 크기가 바뀔 때만 자리를 계산하는 경우가 많아서,
// 형태만 바꾸면 일부는 예전 자리에 남는다. 그래서:
//   1) 바뀌는 동안 전환 효과를 꺼서 중간 상태로 멈춰 보이는 것을 막고,
//   2) 배치를 강제로 다시 계산시킨 뒤,
//   3) "창 크기가 바뀌었다"는 신호를 보내 실리태번·테마·다른 확장이 자리를 다시 잡게 한다.
// 채팅을 맨 아래까지 보고 있었다면 바뀐 뒤에도 맨 아래를 유지한다.
// 페이지를 여는 중에는 다시 계산시킬 필요가 없다(모두가 지금 형태로 처음 계산한다). 그 뒤의 전환에만 한다.
let ready = false;
setTimeout(() => { ready = true; }, 0);

function refreshScreen() {
    const body = document.body;
    const chat = document.getElementById('chat');
    const atBottom = !!chat && chat.scrollHeight - chat.scrollTop - chat.clientHeight < 30;
    const settle = () => {
        window.dispatchEvent(new Event('resize'));
        if (chat && atBottom) chat.scrollTop = chat.scrollHeight;
    };
    body.classList.add('tk-switching');
    void body.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => {
        body.classList.remove('tk-switching');
        void body.offsetHeight;
        settle();
        // 실리태번과 확장들이 창 크기 변화를 조금 늦게 처리하기도 하므로 한 번 더 보낸다.
        setTimeout(settle, 350);
    }));
}

// 햄버거·모바일 사이드바에서는 채팅 영역이 화면 맨 위부터 시작한다. 메뉴 버튼에 가려지지 않도록
// 그 안에서 맨 위에 보이는 것에 버튼 높이만큼 여백을 준다(표시만 해 두고 여백은 CSS가 준다).
// 채팅 위에 다른 확장의 줄(채팅 정보 줄 등)이 보이면 그 줄에, 없거나 숨어 있으면 채팅 칸에 준다.
// 그런 줄은 채팅을 열고 닫을 때 숨었다 나타나므로 줄의 크기 변화를 지켜본다 (주기적으로 훑지 않는다).
const TOP_MARK = 'data-tk-top';
let topWatch = null;

function markTop() {
    const sheld = document.getElementById('sheld');
    const chat = document.getElementById('chat');
    if (!sheld || !chat) return;
    let first = chat;
    for (const el of sheld.children) {
        if (el === chat) break;
        if (el.classList.contains('tk-own') || !el.offsetHeight) continue;
        const position = getComputedStyle(el).position;
        if (position === 'absolute' || position === 'fixed') continue; // 떠 있는 것은 자리를 차지하지 않는다
        first = el;
        break;
    }
    for (const el of sheld.querySelectorAll(`:scope > [${TOP_MARK}]`)) if (el !== first) el.removeAttribute(TOP_MARK);
    if (!first.hasAttribute(TOP_MARK)) first.setAttribute(TOP_MARK, '');
}

function watchTop(on) {
    if (!on) {
        topWatch?.resize.disconnect();
        topWatch?.mutation.disconnect();
        topWatch = null;
        for (const el of document.querySelectorAll(`#sheld > [${TOP_MARK}]`)) el.removeAttribute(TOP_MARK);
        return;
    }
    const sheld = document.getElementById('sheld');
    if (topWatch || !sheld) return;
    const resize = new ResizeObserver(markTop);
    const follow = () => {
        resize.disconnect();
        for (const el of sheld.children) {
            if (el.id === 'chat') break;
            resize.observe(el);
        }
        markTop();
    };
    const mutation = new MutationObserver(follow);
    mutation.observe(sheld, { childList: true });
    topWatch = { resize, mutation };
    follow();
}

function apply() {
    const next = currentMode();
    const body = document.body;
    const root = holder();
    if (!root) return;

    const switched = ready && next !== mode;
    if (next !== mode) {
        setMenuOpen(false);
        if (mode === 'sidebar') unlabelDrawers();
    }
    mode = next;
    if (switched) refreshScreen();

    for (const name of MODE_CLASSES) body.classList.remove(name);
    if (mode !== 'topbar') body.classList.add(`tk-layout-${mode}`);
    if ((mode === 'sidebar' || mode === 'overlay') && isExpanded()) body.classList.add('tk-rail-expanded');

    if (mode === 'sidebar') {
        labelDrawers();
        if (!railHead) buildRailTools();
        // "펼쳐 두기"를 켰으면 접기 버튼을 두지 않는다.
        if (keptOpen()) railHead.remove();
        else if (!railHead.isConnected) root.prepend(railHead);
        if (!railFoot.isConnected) root.append(railFoot);
        syncExpandButton();
    } else {
        railHead?.remove();
        railFoot?.remove();
    }

    if (mode === 'hamburger' || mode === 'overlay') {
        menuRoot ??= buildMenu();
        if (!menuRoot.isConnected) root.prepend(menuRoot);
        menuRoot.classList.toggle('tk-menu-rail', mode === 'overlay');
        syncMenuButton();
    } else {
        menuRoot?.remove();
    }

    watchTop(mode === 'hamburger' || mode === 'overlay');
    watchEdges(mode === 'hamburger' || mode === 'overlay');
    syncBand();
    syncLeftPanel();

    if (mode === 'topbar') holderObserver?.disconnect();
    else watchDrawers(root);
}

// 드로어 열림 상태(☰ ↔ ✕)와 늦게 추가되는 드로어(라벨)를 따라간다.
// 패널 안쪽 전체가 아니라 메뉴의 자식 목록과 각 패널의 class만 본다.
function watchDrawers(root) {
    holderObserver ??= new MutationObserver((records) => {
        if (records.some((record) => record.type === 'childList')) {
            if (mode === 'sidebar') labelDrawers();
            watchDrawers(root);
        }
        syncMenuButton();
    });
    holderObserver.observe(root, { childList: true });
    for (const drawer of drawers()) {
        const content = drawer.querySelector(':scope > .drawer-content');
        if (content) holderObserver.observe(content, { attributes: true, attributeFilter: ['class'] });
    }
}

function onViewportChange() {
    apply();
}

registerFeature({
    id: 'layout.mode',
    settings: [
        {
            key: 'layout.pc', type: 'cards', category: 'menu', group: '형태', default: 'topbar',
            groupDesc: '화면 폭이 1000px 이하이면 모바일 설정을 씁니다.',
            label: 'PC',
            options: [
                ['topbar', '상단바', '실리태번 기본', art(ART.pcTopbar)],
                ['sidebar', '사이드바', '왼쪽 세로 기둥', art(ART.pcSidebar)],
                ['hamburger', '햄버거', '☰를 누르면 목록이 펼쳐짐', art(ART.pcHamburger)],
            ],
        },
        {
            key: 'layout.sidebarExpanded', type: 'toggle', category: 'menu', group: '형태', default: false, sub: true,
            label: 'PC 사이드바 펼쳐 두기', desc: '아이콘 옆에 메뉴 이름을 늘 보여 줍니다. 켜면 사이드바의 접기 버튼이 없어집니다. 꺼 두면 사이드바 맨 위의 버튼으로 펼쳤다 접습니다.',
            when: (get) => get('layout.pc') === 'sidebar',
        },
        {
            key: 'layout.mobile', type: 'cards', category: 'menu', group: '형태', default: 'topbar',
            label: '모바일',
            options: [
                ['topbar', '상단바', '실리태번 기본', art(ART.mTopbar)],
                ['sidebar', '사이드바', '왼쪽에서 겹쳐 열림', art(ART.mSidebar)],
                ['hamburger', '햄버거', '☰를 누르면 목록이 펼쳐짐', art(ART.mHamburger)],
            ],
        },
        {
            key: 'layout.sidebarExpandedMobile', type: 'toggle', category: 'menu', group: '형태', default: false, sub: true,
            label: '모바일 사이드바 펼쳐 두기', desc: '아이콘 옆에 메뉴 이름을 늘 보여 줍니다. 켜면 사이드바의 접기 버튼이 없어집니다. 꺼 두면 사이드바 맨 위의 버튼으로 펼쳤다 접습니다.',
            when: (get) => get('layout.mobile') === 'sidebar',
        },
    ],
    enable(get) {
        getSetting = get;
        MOBILE.addEventListener('change', onViewportChange);
        document.addEventListener('pointerdown', onDocumentPointer, true);
        document.addEventListener('keydown', onDocumentKey, true);
        apply();
    },
    update(get) {
        getSetting = get;
        apply();
    },
    disable() {
        MOBILE.removeEventListener('change', onViewportChange);
        document.removeEventListener('pointerdown', onDocumentPointer, true);
        document.removeEventListener('keydown', onDocumentKey, true);
        holderObserver?.disconnect();
        holderObserver = null;
        watchTop(false);
        watchEdges(false);
        setMenuOpen(false);
        menuRoot?.remove();
        railHead?.remove();
        railFoot?.remove();
        unlabelDrawers();
        for (const name of MODE_CLASSES) document.body.classList.remove(name);
        document.body.classList.remove('tk-left-open');
        const switched = ready && mode !== 'topbar';
        mode = 'topbar';
        if (switched) refreshScreen();
    },
});

/** 메뉴 목록에 쓰는 설정(숨긴 버튼, 고정한 항목)이 바뀌면 열린 메뉴를 다시 그린다. */
export function refreshMenu() {
    if (menuRoot?.classList.contains('tk-open')) renderMenu();
}
