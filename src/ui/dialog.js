// 설정 창. 기능들이 선언한 설정 항목으로 화면을 만든다.

import * as settings from '../core/settings.js';
import { schema } from '../core/features.js';
import { BLOCK_TYPES, controls, h, icon } from './controls.js';
import { FILE_NAME, ID, LOG, NAME } from '../core/meta.js';

const CATEGORIES = [
    { id: 'menu', label: '메뉴', icon: 'fa-bars' },
    { id: 'theme', label: '테마', icon: 'fa-palette' },
    { id: 'font', label: '폰트', icon: 'fa-font' },
    { id: 'chat', label: '채팅 화면', icon: 'fa-comment' },
    { id: 'window', label: '브라우저·앱', icon: 'fa-window-maximize' },
    { id: 'tools', label: '도구', icon: 'fa-toolbox' },
];

const LAST_CATEGORY = '_ui.category';
const LAST_GROUPS = '_ui.groups'; // 분류마다 마지막으로 본 묶음(탭)

let openPopup = null;

function buildRow(item) {
    if (item.type === 'note' && item.build) {
        // 내용을 스스로 만드는 안내 (지금 상태에 따라 달라지는 것)
        const built = item.build();
        return { el: built.el, item, refresh: () => { built.refresh?.(); return true; } };
    }
    if (item.type === 'note') {
        const note = h('div', { class: 'tk-note' }, ...item.lines.map((line) => h('div', { text: line })));
        return { el: note, item, refresh: () => true };
    }

    const keys = item.keys ?? [item.key];
    const control = item.type === 'custom'
        ? item.build(settings)
        : controls[item.type](item, (value) => settings.set(item.key, value));
    const desc = h('div', { class: 'tk-row-desc' });
    const reset = h('button', {
        type: 'button', class: 'tk-icon-btn tk-reset', title: '기본값으로 되돌리기', 'aria-label': `${item.label} 기본값으로 되돌리기`,
        onClick: () => keys.forEach(settings.reset),
    }, icon('fa-rotate-left'));
    const name = h('div', { class: 'tk-row-name' }, h('span', { text: item.label }), h('span', { class: 'tk-dot', 'aria-hidden': 'true' }));

    let row;
    if (item.bare) {
        // 이름과 설명 없이 조작 요소만 놓는다. 되돌리기는 그 아래에 글자 버튼으로 둔다.
        reset.className = 'tk-text-btn tk-reset tk-reset-text';
        reset.replaceChildren('기본값으로');
        row = h('div', { class: 'tk-row tk-row-block tk-row-bare' }, control.el, h('div', { class: 'tk-row-foot' }, reset));
    } else if (BLOCK_TYPES.has(item.type)) {
        // 폭이 넓은 조작 요소: 이름과 설명 아래에 놓는다.
        row = h('div', { class: `tk-row tk-row-block${item.sub ? ' tk-sub' : ''}` },
            h('div', { class: 'tk-row-head' }, h('div', { class: 'tk-row-text' }, name, desc), reset),
            control.el);
    } else {
        const wide = item.type !== 'toggle';
        row = h('div', { class: `tk-row${item.sub ? ' tk-sub' : ''}${wide ? ' tk-row-wide' : ''}` },
            h('div', { class: 'tk-row-text' }, name, desc),
            h('div', { class: 'tk-row-ctl' }, reset, control.el));
    }

    // 목록처럼 "기본값으로 되돌리기"가 곧 전부 지우기인 항목에는 되돌리기 버튼을 두지 않는다.
    if (item.noReset) reset.remove();

    function refresh() {
        const visible = item.when ? !!item.when(settings.get) : true;
        row.hidden = !visible;
        const reason = item.disabledWhen?.(settings.get) || '';
        control.setDisabled(!!reason);
        desc.textContent = reason || item.desc || '';
        desc.hidden = !desc.textContent;
        row.classList.toggle('tk-changed', !item.noReset && keys.some(settings.isChanged));
        control.set(item.key ? settings.get(item.key) : undefined);
        return visible;
    }
    return { el: row, item, refresh };
}

function buildGroups(items) {
    const groups = new Map();
    for (const item of items) {
        if (!groups.has(item.group)) groups.set(item.group, []);
        groups.get(item.group).push(item);
    }
    const rows = [];
    const sections = [...groups].map(([name, groupItems]) => {
        const groupRows = groupItems.map(buildRow);
        rows.push(...groupRows);
        const groupDesc = groupItems.find((item) => item.groupDesc)?.groupDesc;
        const section = h('section', { class: 'tk-group' },
            h('h3', { class: 'tk-group-title', text: name }),
            groupDesc && h('p', { class: 'tk-group-desc', text: groupDesc }),
            ...groupRows.map((row) => row.el));
        return { el: section, rows: groupRows, name };
    });
    const refresh = () => {
        for (const section of sections) {
            const anyVisible = section.rows.map((row) => row.refresh()).some(Boolean);
            section.el.hidden = !anyVisible;
        }
    };
    return { sections, refresh };
}

function download(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = h('a', { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function importFromFile(file) {
    try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || typeof parsed.settings !== 'object') throw new Error('not a taekku export');
        const count = settings.importData(parsed.settings);
        toastr.success(`설정 ${count}개를 불러왔습니다.`, NAME);
    } catch (error) {
        console.error(`${LOG} 설정 가져오기 실패`, error);
        toastr.error(`${NAME}에서 내보낸 설정 파일이 아니거나 내용이 깨져 있습니다.`, '설정을 불러오지 못했습니다');
    }
}

async function confirmResetAll() {
    const { Popup, POPUP_RESULT } = SillyTavern.getContext();
    const result = await Popup.show.confirm(`${NAME} 설정을 전부 초기화할까요?`, '바꾼 설정이 모두 기본값으로 돌아갑니다. 되돌릴 수 없습니다.');
    if (result === POPUP_RESULT.AFFIRMATIVE) settings.resetAll();
}

function build(close, version) {
    const items = schema();
    const categories = CATEGORIES.filter((category) => items.some((item) => item.category === category.id));
    let current = categories.find((category) => category.id === settings.get(LAST_CATEGORY)) ?? categories[0];
    let query = '';
    let active = { refresh() {} };

    const title = h('h2', { class: 'tk-title' });
    const body = h('div', { class: 'tk-body', tabindex: '-1', autofocus: true });
    const navButtons = categories.map((category) => h('button', {
        type: 'button', class: 'tk-nav-item', 'data-id': category.id,
        onClick: () => { current = category; query = ''; search.value = ''; settings.set(LAST_CATEGORY, category.id); render(); },
    }, icon(category.icon), h('span', { text: category.label })));

    const search = h('input', {
        type: 'search', class: 'tk-input tk-search', placeholder: '설정 검색', 'aria-label': '설정 검색',
        onInput: () => { query = search.value.trim().toLowerCase(); render(); },
    });

    const fileInput = h('input', {
        type: 'file', accept: 'application/json,.json', hidden: true,
        onChange: async () => { const file = fileInput.files?.[0]; fileInput.value = ''; if (file) await importFromFile(file); },
    });

    function render() {
        body.replaceChildren();
        body.scrollTop = 0;
        for (const button of navButtons) {
            const selected = !query && button.dataset.id === current?.id;
            if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
        }

        body.classList.remove('tk-tabbed');
        if (query) {
            title.textContent = '검색 결과';
            const matches = items.filter((item) => (item.key || item.keys) && `${item.label} ${item.desc ?? ''} ${item.group}`.toLowerCase().includes(query));
            if (!matches.length) {
                body.append(h('p', { class: 'tk-empty', text: `"${search.value.trim()}"에 맞는 설정이 없습니다.` }));
                active = { refresh() {} };
                return;
            }
            const labelled = matches.map((item) => ({ ...item, group: `${CATEGORIES.find((category) => category.id === item.category).label} › ${item.group}`, sub: false, when: undefined }));
            active = buildGroups(labelled);
        } else {
            title.textContent = current?.label ?? '';
            active = withTabs(buildGroups(items.filter((item) => item.category === current?.id)), current.id);
        }
        body.append(...(active.tabs ? [active.tabs] : []), ...active.sections.map((section) => section.el));
        active.refresh();
    }

    // 분류 안의 묶음을 탭으로 나눠 한 번에 하나씩 보여 준다. 한 화면에 모두 늘어놓으면 스크롤이 길다.
    // 묶음이 하나뿐이면(또는 조건에 따라 하나만 남으면) 탭을 두지 않는다. 검색 결과는 탭 없이 모두 보여 준다.
    function withTabs(groups, categoryId) {
        const pick = (name) => {
            settings.set(LAST_GROUPS, { ...settings.get(LAST_GROUPS), [categoryId]: name });
            body.scrollTop = 0;
            refresh();
        };
        for (const section of groups.sections) {
            section.tab = h('button', { type: 'button', class: 'tk-tab', role: 'tab', text: section.name, onClick: () => pick(section.name) });
        }
        const tabs = h('div', { class: 'tk-tabs', role: 'tablist', 'aria-label': '묶음' }, ...groups.sections.map((section) => section.tab));
        function refresh() {
            groups.refresh();
            const visible = groups.sections.filter((section) => !section.el.hidden);
            const chosen = visible.find((section) => section.name === settings.get(LAST_GROUPS)?.[categoryId]) ?? visible[0];
            const tabbed = visible.length > 1;
            tabs.hidden = !tabbed;
            body.classList.toggle('tk-tabbed', tabbed);
            for (const section of groups.sections) {
                section.tab.hidden = section.el.hidden;
                section.tab.setAttribute('aria-selected', String(section === chosen));
                if (tabbed && section !== chosen) section.el.hidden = true;
            }
        }
        return { sections: groups.sections, tabs, refresh };
    }

    const peek = h('button', { type: 'button', class: 'tk-icon-btn', title: '누르고 있는 동안 창 숨기기', 'aria-label': '누르고 있는 동안 창 숨기기' }, icon('fa-eye'));

    const root = h('div', { class: 'tk-settings' },
        h('div', { class: 'tk-side' },
            h('div', { class: 'tk-brand', text: NAME }),
            search,
            h('nav', { class: 'tk-nav', 'aria-label': '분류' }, ...navButtons),
            h('div', { class: 'tk-foot' },
                h('button', { type: 'button', class: 'tk-link', text: '설정 내보내기', onClick: () => download(`${FILE_NAME}-settings.json`, JSON.stringify({ taekku: 1, settings: settings.exportData() }, null, 2)) }),
                h('button', { type: 'button', class: 'tk-link', text: '설정 가져오기', onClick: () => fileInput.click() }),
                h('button', { type: 'button', class: 'tk-link tk-danger', text: '전체 초기화', onClick: confirmResetAll }),
                version && h('span', { class: 'tk-version', text: `v${version}` }),
                fileInput)),
        h('header', { class: 'tk-head' },
            title,
            h('span', { class: 'tk-title-mobile', text: `${NAME} 설정` }),
            h('div', { class: 'tk-head-actions' },
                peek,
                h('button', { type: 'button', class: 'tk-icon-btn', title: '닫기', 'aria-label': '닫기', onClick: close }, icon('fa-xmark')))),
        body);

    render();
    const stop = settings.onAny((key) => { if (key !== LAST_CATEGORY && key !== LAST_GROUPS) active.refresh(); });
    return { root, peek, stop };
}

function bindPeek(button, dialog) {
    const on = () => dialog.classList.add('tk-peek');
    const off = () => dialog.classList.remove('tk-peek');
    button.addEventListener('pointerdown', on);
    for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) button.addEventListener(type, off);
    button.addEventListener('keydown', (event) => { if (event.key === ' ' || event.key === 'Enter') on(); });
    button.addEventListener('keyup', off);
}

let versionPromise;
function getVersion() {
    versionPromise ??= fetch(new URL('../../manifest.json', import.meta.url))
        .then((response) => response.json())
        .then((manifest) => manifest.version)
        .catch(() => '');
    return versionPromise;
}

// 창 바깥(어두운 바탕)을 누르면 닫는다. 바깥을 누르면 눌린 것이 대화상자 자신이고 자리는 상자 밖이다.
// 창 안에서 글을 끌어 고르다가 바깥에서 손을 뗀 경우는 닫지 않도록, 누르기 시작한 곳도 바깥이어야 한다.
function closeOnOutside(popup) {
    const dlg = popup.dlg;
    const outside = (event) => {
        if (event.target !== dlg) return false;
        const box = dlg.getBoundingClientRect();
        return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    let startedOutside = false;
    dlg.addEventListener('pointerdown', (event) => { startedOutside = outside(event); });
    dlg.addEventListener('click', (event) => {
        if (startedOutside && outside(event)) popup.completeCancelled();
        startedOutside = false;
    });
}

export async function openSettings() {
    if (openPopup) return;
    const { Popup, POPUP_TYPE } = SillyTavern.getContext();
    const version = await getVersion();

    let popup;
    const view = build(() => popup.completeCancelled(), version);
    popup = new Popup(view.root, POPUP_TYPE.DISPLAY, '', { allowVerticalScrolling: false, animation: 'fast' });
    popup.dlg.classList.add('tk-ui', 'tk-dialog');
    popup.dlg.setAttribute('aria-label', `${NAME} 설정`);
    bindPeek(view.peek, popup.dlg);
    closeOnOutside(popup);

    openPopup = popup;
    try {
        await popup.show();
    } finally {
        view.stop();
        openPopup = null;
    }
}
