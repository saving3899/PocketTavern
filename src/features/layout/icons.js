// 메뉴 버튼 아이콘 바꾸기: 아이콘 팩, 버튼마다 따로 고른 아이콘, 올린 그림.
//
// 실리태번의 아이콘 요소는 건드리지 않고(상태에 따라 실리태번이 클래스를 바꾼다), 그 요소의 그림(::before)만 CSS로 바꾼다.
// 햄버거·모바일 사이드바의 목록은 포켓태번이 그리므로 거기서는 고른 아이콘을 그대로 쓴다(mode.js).
// 그림은 서버의 사용자 파일 폴더에 올리고 설정에는 주소만 둔다. 파일이 없어졌으면 그 버튼은 원래 아이콘으로 보인다.

import { registerFeature } from '../../core/features.js';
import { uploadFile } from '../../core/files.js';
import { ID, LOG } from '../../core/meta.js';
import { styleSheet } from '../../core/style.js';
import { h } from '../../ui/controls.js';
import { pickSquareImage } from '../../ui/image.js';
import { drawerIcon, drawerLabel, drawers, iconClasses } from './dom.js';
import { cleanIcons, glyphOf, iconChoice, PACKS, SLOTS } from './icon-data.js';
import { refreshMenu } from './mode.js';

const sheet = styleSheet('tk-icons');
const fa = (names) => names.map((name) => `<i class="fa-solid ${name}" aria-hidden="true"></i>`).join('');
const preview = (names) => `<div class="tk-icon-preview">${fa(names)}</div>`;

// 올린 그림이 실제로 불러와지는지: 주소 → true | false. 아직 모르면 확인한 뒤 다시 적용한다.
const imageOk = new Map();
function checkImage(url, then) {
    if (imageOk.has(url)) return;
    imageOk.set(url, false);
    const probe = new Image();
    probe.onload = () => { imageOk.set(url, true); then(); };
    probe.src = url;
}

let currentGet = null;

function buildCss(get) {
    const ids = new Set([...SLOTS, ...drawers().map((drawer) => drawer.id), ...Object.keys(cleanIcons(get('layout.icons')))]);
    const rules = [];
    for (const id of ids) {
        const choice = iconChoice(get, id);
        if (!choice) continue;
        const target = `#top-settings-holder > #${CSS.escape(id)} > .drawer-toggle .drawer-icon::before`;
        if (choice.image) {
            checkImage(choice.image, () => { if (currentGet) apply(currentGet); });
            if (!imageOk.get(choice.image)) continue;
            rules.push(`${target} { content: "" !important; display: inline-block !important; height: 1.15em !important; min-width: 1.15em; background: url("${choice.image}") center / contain no-repeat !important; vertical-align: -0.2em; }`);
        } else {
            const glyph = glyphOf(choice.fa);
            if (glyph) rules.push(`${target} { content: ${glyph.content} !important; font-family: ${glyph.family} !important; font-weight: ${glyph.weight} !important; }`);
        }
    }
    return rules.join('\n');
}

function apply(get) {
    currentGet = get;
    sheet.set(buildCss(get));
    refreshMenu();
}

// ── 설정 창: 메뉴별 아이콘 목록 ──

const fileNameFor = (id) => `${ID}-icon-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;

async function pickFontAwesome() {
    try {
        const { showFontAwesomePicker } = await import('/scripts/utils.js');
        if (typeof showFontAwesomePicker === 'function') {
            const picked = await showFontAwesomePicker();
            return picked ? `fa-solid ${picked}` : null;
        }
    } catch (error) {
        console.error(`${LOG} 아이콘 고르기 창`, error);
    }
    // 실리태번의 고르기 창을 쓸 수 없으면 이름을 직접 받는다.
    const typed = await SillyTavern.getContext().Popup.show.input('아이콘 이름', 'Font Awesome 아이콘 이름을 적어 주세요. 예: fa-heart', '');
    const name = String(typed ?? '').trim().replace(/^(fa-solid|fas)\s+/, '');
    return /^fa-[a-z0-9-]+$/.test(name) ? `fa-solid ${name}` : null;
}

function buildIconList(settings) {
    const list = h('div', { class: 'tk-list' });
    const status = h('div', { class: 'tk-image-status', role: 'status', hidden: true });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const el = h('div', { class: 'tk-icon-list' }, list, status, file);
    let uploadFor = null;
    let disabled = false;

    const say = (message) => { status.textContent = message; status.hidden = !message; };
    const save = (id, entry) => {
        const all = cleanIcons(settings.get('layout.icons'));
        if (entry) all[id] = entry; else delete all[id];
        settings.set('layout.icons', all);
    };

    file.addEventListener('change', async () => {
        const [chosen] = file.files;
        file.value = '';
        const id = uploadFor;
        if (!chosen || !id) return;
        say('');
        let render;
        try {
            render = await pickSquareImage(chosen);
        } catch {
            return say('이미지 파일이 아닙니다.');
        }
        if (!render) return;
        say('올리는 중…');
        try {
            const path = await uploadFile(fileNameFor(id), render(96));
            say('');
            save(id, { image: `${path}?v=${Date.now().toString(36)}` });
        } catch (error) {
            console.error(`${LOG} 아이콘 그림 올리기`, error);
            say('그림을 올리지 못했습니다. 바뀐 것은 없습니다.');
        }
    });

    function render() {
        const own = cleanIcons(settings.get('layout.icons'));
        const rows = drawers().map((drawer) => {
            const id = drawer.id;
            const label = drawerLabel(drawer);
            const choice = iconChoice(settings.get, id);
            const picture = choice?.image
                ? h('img', { class: 'tk-icon-now tk-icon-now-image', src: choice.image, alt: '' })
                : h('i', { class: `tk-icon-now ${choice?.fa ?? iconClasses(drawerIcon(drawer))}`, 'aria-hidden': 'true' });
            return h('div', { class: 'tk-list-row' },
                picture,
                h('span', { class: 'tk-list-name', text: label }),
                h('button', {
                    type: 'button', class: 'tk-text-btn', text: '아이콘', disabled, 'aria-label': `${label} 아이콘 고르기`,
                    onClick: async () => { const picked = await pickFontAwesome(); if (picked) save(id, { fa: picked }); },
                }),
                h('button', {
                    type: 'button', class: 'tk-text-btn', text: '그림', disabled, 'aria-label': `${label} 그림 올리기`,
                    onClick: () => { uploadFor = id; file.click(); },
                }),
                h('button', {
                    type: 'button', class: 'tk-text-btn tk-icon-reset', text: '되돌리기', disabled: disabled || !own[id], 'aria-label': `${label} 아이콘 되돌리기`,
                    onClick: () => save(id, null),
                }));
        });
        list.replaceChildren(...rows);
    }

    return { el, set: render, setDisabled(flag) { disabled = flag; } };
}

registerFeature({
    id: 'layout.icons',
    isActive: (get) => get('layout.iconPack') !== 'default' || Object.keys(cleanIcons(get('layout.icons'))).length > 0,
    settings: [
        {
            key: 'layout.iconPack', type: 'cards', category: 'menu', group: '아이콘', default: 'default', columns: 3,
            label: '아이콘 팩', desc: '메뉴 버튼의 아이콘을 한 묶음으로 바꿉니다.',
            options: [
                ['default', '기본', '', preview(['fa-sliders', 'fa-plug', 'fa-font', 'fa-book-atlas', 'fa-cubes'])],
                ...Object.entries(PACKS).map(([id, pack]) => [id, pack.name, '', preview(pack.icons.slice(0, 5))]),
            ],
        },
        {
            type: 'custom', category: 'menu', group: '아이콘',
            keys: ['layout.icons'], defaults: { 'layout.icons': {} },
            label: '메뉴별 아이콘', desc: '버튼마다 아이콘을 따로 고르거나 그림을 올립니다. 여기서 정한 것은 아이콘 팩보다 앞섭니다. 그림은 정사각형으로 잘라 씁니다.',
            build: buildIconList,
        },
    ],
    enable: apply,
    update: apply,
    disable() {
        currentGet = null;
        sheet.remove();
        refreshMenu();
    },
});
