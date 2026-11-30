// 설정 창의 폰트 화면: 미리보기와 글자 모양 표, "내 폰트" 목록.

import { controls, h, keepFocus } from '../../ui/controls.js';
import { ALL_KEYS, BUILT_IN, cleanCustomFonts, faceFromUrl, familyIn, fontRulesOnly, keyOf, MOBILE_KEYS, MOBILE_QUERY, SPLIT_KEY, SPLIT_PROPS, SYSTEM, TARGETS, WEIGHTS } from './catalog.js';

const SAMPLE = '다람쥐 헌 쳇바퀴에 타고파 · The quick brown fox';

function familyOptions(settings, inheritLabel) {
    const custom = cleanCustomFonts(settings.get('fonts.custom'));
    return [
        ['', inheritLabel],
        ...custom.map((font) => [font.family, font.name]),
        ...BUILT_IN.map((font) => [font.family, font.name]),
        ...SYSTEM.map((family) => [family, family]),
    ];
}

// ── 미리보기와 글자 모양 표 ──

export function buildFontTable(settings) {
    // PC와 모바일을 따로 정할 때, 표가 지금 어느 쪽 값을 보여 주고 고치는지. 처음에는 지금 쓰는 기기 쪽이다.
    let device = settings.get(SPLIT_KEY) && window.matchMedia(MOBILE_QUERY).matches ? 'mobile' : 'pc';
    const key = (target, prop) => keyOf(target, prop, device);
    let refresh = () => {};

    const splitSwitch = controls.toggle({ label: '크기·행간·자간을 PC와 모바일에서 따로 정하기' }, (on) => {
        // 처음 켤 때 모바일 쪽이 비어 있으면 지금 값을 그대로 옮겨 둔다. 켜는 것만으로 모바일 화면이 바뀌지 않게.
        if (on && MOBILE_KEYS.every((name) => settings.get(name) === '' || settings.get(name) === undefined)) {
            for (const target of TARGETS) {
                for (const prop of SPLIT_PROPS) settings.set(keyOf(target.id, prop, 'mobile'), settings.get(keyOf(target.id, prop)));
            }
        }
        device = on && window.matchMedia(MOBILE_QUERY).matches ? 'mobile' : 'pc';
        settings.set(SPLIT_KEY, on);
        refresh();
    });
    const deviceSeg = controls.seg({ label: '고칠 기기', options: [['pc', 'PC'], ['mobile', '모바일']] }, (next) => {
        device = next;
        refresh();
    });
    const deviceBar = h('div', { class: 'tk-font-device' },
        h('span', { class: 'tk-font-device-label', text: '크기·행간·자간을 PC와 모바일에서 따로 정하기' }), splitSwitch.el, deviceSeg.el,
        h('span', { class: 'tk-font-device-hint', text: '폰트와 굵기는 함께 씁니다. 화면 폭 1000px 이하가 모바일입니다.' }));

    const previews = {};
    const preview = h('div', { class: 'tk-font-preview', 'aria-label': '미리보기' },
        ...TARGETS.flatMap((target) => {
            const text = target.id === 'quote' ? `"${SAMPLE.split(' · ')[0]}"` : SAMPLE;
            previews[target.id] = h('span', { class: 'tk-font-preview-text', text });
            return [h('span', { class: 'tk-font-preview-label', text: target.label }), previews[target.id]];
        }));

    const cells = {};
    const head = ['', '폰트', '크기 (px)', '굵기', '행간', '자간 (px)'].map((text) => h('span', { class: 'tk-font-head', text }));
    const rows = TARGETS.flatMap((target) => {
        const family = h('select', { class: 'tk-select', 'aria-label': `${target.label} 폰트`, onChange: () => settings.set(key(target.id, 'family'), family.value) });
        const size = h('input', {
            type: 'number', class: 'tk-input', 'aria-label': `${target.label} 크기`, min: '8', max: '48', step: '1', placeholder: target.inherit,
            onInput: () => settings.set(key(target.id, 'size'), size.value === '' ? '' : Number(size.value)),
        });
        const weight = h('select', { class: 'tk-select', 'aria-label': `${target.label} 굵기`, onChange: () => settings.set(key(target.id, 'weight'), weight.value) },
            h('option', { value: '', text: target.inherit }), ...WEIGHTS.map(([value, label]) => h('option', { value, text: label })));
        const lineHeight = h('input', {
            type: 'number', class: 'tk-input', 'aria-label': `${target.label} 행간`, min: '1', max: '3', step: '0.1', placeholder: target.inherit,
            onInput: () => settings.set(key(target.id, 'lineHeight'), lineHeight.value === '' ? '' : Number(lineHeight.value)),
        });
        const letterSpacing = h('input', {
            type: 'number', class: 'tk-input', 'aria-label': `${target.label} 자간`, min: '-5', max: '10', step: '0.1', placeholder: target.inherit,
            onInput: () => settings.set(key(target.id, 'letterSpacing'), letterSpacing.value === '' ? '' : Number(letterSpacing.value)),
        });
        cells[target.id] = { family, size, weight, lineHeight, letterSpacing };
        const field = (label, control, extra = '') => h('label', { class: `tk-font-cell${extra}` }, h('span', { class: 'tk-font-cell-label', text: label }), control);
        return [
            h('span', { class: 'tk-font-target', text: target.label }),
            field('폰트', family, ' tk-font-cell-family'), field('크기 (px)', size), field('굵기', weight), field('행간', lineHeight), field('자간 (px)', letterSpacing),
        ];
    });
    const table = h('div', { class: 'tk-font-table' }, ...head, ...rows);
    const status = h('div', { class: 'tk-font-status', role: 'status', hidden: true });
    const note = h('div', { class: 'tk-font-note', role: 'note', hidden: true });
    const el = h('div', { class: 'tk-fonts' }, deviceBar, preview, status, note, table);

    // 고른 웹폰트를 실제로 내려받았는지 확인한다. 못 받았으면 화면이 기본 폰트로 보이는 이유를 알린다.
    let checkTurn = 0;
    async function checkFonts(families) {
        const turn = ++checkTurn;
        const custom = cleanCustomFonts(settings.get('fonts.custom'));
        const named = (family) => custom.find((font) => font.family === family)?.name ?? BUILT_IN.find((font) => font.family === family)?.name ?? family;
        const web = [...new Set(families)].filter((family) => custom.some((font) => font.family === family) || BUILT_IN.some((font) => font.family === family && font.css));
        const failed = [];
        for (const family of web) {
            try {
                await document.fonts.load(`16px ${JSON.stringify(family)}`);
            } catch { /* 아래에서 상태로 판단한다 */ }
            const faces = [...document.fonts].filter((face) => face.family.replace(/^["']|["']$/g, '') === family);
            if (faces.length && faces.every((face) => face.status === 'error')) failed.push(named(family));
        }
        if (turn !== checkTurn) return;
        status.textContent = failed.length ? `${failed.join(', ')} 폰트 파일을 내려받지 못해 기본 폰트로 보입니다. 인터넷 연결이나 폰트 주소를 확인해 주세요.` : '';
        status.hidden = !failed.length;
    }

    const setIfDifferent = (input, value) => { const shown = value === '' || value === undefined ? '' : String(value); if (input.value !== shown) input.value = shown; };

    function updatePreview() {
        const chosen = [];
        const get = (target, prop) => settings.get(key(target, prop));
        const pick = (prop, ...targets) => targets.map((target) => get(target, prop)).find((value) => value !== '' && value !== undefined) ?? '';
        const chain = { ui: ['ui'], input: ['input', 'ui'], chat: ['chat', 'ui'], quote: ['quote', 'chat', 'ui'] };
        for (const target of TARGETS) {
            const family = pick('family', ...chain[target.id]);
            if (family) chosen.push(family);
            const size = pick('size', ...chain[target.id]);
            const weight = pick('weight', ...chain[target.id]);
            const lineHeight = pick('lineHeight', ...chain[target.id]);
            const letterSpacing = pick('letterSpacing', ...chain[target.id]);
            const style = previews[target.id].style;
            // 테마가 대화상자 글자의 폰트를 !important로 정해도 미리보기는 고른 값으로 보여야 하므로 같은 세기로 넣는다.
            const put = (prop, value) => (value ? style.setProperty(prop, value, 'important') : style.removeProperty(prop));
            // 비어 있으면 설정 창의 폰트가 아니라 실리태번의 폰트로 보여 준다.
            put('font-family', family ? `${JSON.stringify(family)}, var(--mainFontFamily)` : 'var(--mainFontFamily)');
            put('font-size', size ? `${Number(size)}px` : '15px');
            put('font-weight', weight ? String(weight) : '');
            put('line-height', lineHeight ? String(lineHeight) : '');
            put('letter-spacing', letterSpacing !== '' ? `${Number(letterSpacing)}px` : '');
        }
        // 대사는 문단 안에 섞인 글이라, 다른 글과 한 문단에 있으면 채팅 행간보다 좁힐 수 없다(대사만 있는 문단은 된다). 낮게 넣었으면 그렇다고 알린다.
        const chatLine = Number(pick('lineHeight', 'chat', 'ui'));
        const quoteLine = Number(get('quote', 'lineHeight'));
        const narrower = quoteLine > 0 && chatLine > 0 && quoteLine < chatLine;
        note.textContent = narrower ? `대사 행간(${quoteLine})이 채팅 행간(${chatLine})보다 낮습니다. 대사만 있는 문단에는 대사 행간이 그대로 적용되고, 다른 글과 한 문단에 섞인 대사는 줄 간격이 채팅 행간보다 좁아지지 않습니다.` : '';
        note.hidden = !narrower;
        // 폰트 규칙이 들어간 다음에 확인한다.
        setTimeout(() => checkFonts(chosen), 0);
    }

    const api = {
        el,
        set() {
            const split = !!settings.get(SPLIT_KEY);
            if (!split) device = 'pc';
            splitSwitch.set(split);
            deviceSeg.set(device);
            deviceSeg.el.hidden = !split;
            deviceBar.querySelector('.tk-font-device-hint').hidden = !split;
            for (const target of TARGETS) {
                const cell = cells[target.id];
                const current = settings.get(key(target.id, 'family'));
                const options = familyOptions(settings, target.inherit);
                // 지금 고른 폰트가 목록에서 사라졌어도(내 폰트 삭제 전 등) 값은 보여 준다.
                if (current && !options.some(([value]) => value === current)) options.push([current, current]);
                const signature = JSON.stringify(options);
                if (cell.family.dataset.options !== signature) {
                    cell.family.replaceChildren(...options.map(([value, label]) => h('option', { value, text: label })));
                    cell.family.dataset.options = signature;
                }
                cell.family.value = current ?? '';
                cell.weight.value = String(settings.get(key(target.id, 'weight')) ?? '');
                setIfDifferent(cell.size, settings.get(key(target.id, 'size')));
                setIfDifferent(cell.lineHeight, settings.get(key(target.id, 'lineHeight')));
                setIfDifferent(cell.letterSpacing, settings.get(key(target.id, 'letterSpacing')));
                for (const control of [cell.family, cell.weight]) control.classList.toggle('tk-inherit', control.value === '');
            }
            updatePreview();
        },
        setDisabled(flag) {
            table.classList.toggle('tk-dim', flag);
            for (const control of table.querySelectorAll('select, input')) control.disabled = flag;
            splitSwitch.setDisabled(flag);
            deviceSeg.setDisabled(flag);
        },
    };
    refresh = () => api.set();
    return api;
}

// ── 내 폰트 ──

export function buildFontList(settings) {
    const list = h('div', { class: 'tk-list' });
    const formHost = h('div');
    const addButton = h('button', { type: 'button', class: 'tk-btn', text: '폰트 추가', onClick: () => openForm(-1) });
    const el = h('div', { class: 'tk-font-list' }, list, formHost, h('div', { class: 'tk-font-list-foot' },
        addButton,
        h('span', { class: 'tk-font-builtin', text: `기본 제공: ${BUILT_IN.map((font) => font.name).join(', ')}` })));

    const fonts = () => cleanCustomFonts(settings.get('fonts.custom'));

    function remove(index) {
        const all = fonts();
        const [gone] = all.splice(index, 1);
        settings.set('fonts.custom', all);
        // 지운 폰트를 쓰던 칸은 비운다. 그대로 두면 없는 폰트를 가리키게 된다.
        if (!all.some((font) => font.family === gone.family)) {
            for (const key of ALL_KEYS.filter((key) => key.endsWith('.family'))) {
                if (settings.get(key) === gone.family) settings.set(key, '');
            }
        }
    }

    function openForm(index) {
        const editing = index >= 0 ? fonts()[index] : null;
        let mode = editing && !editing.url ? 'css' : 'url';
        const name = h('input', { type: 'text', class: 'tk-input', placeholder: '예: 마루부리', value: editing?.name ?? '' });
        const url = h('input', { type: 'url', class: 'tk-input', placeholder: 'https://…/font.woff2 또는 https://…/font.css', value: editing?.url ?? '' });
        const css = h('textarea', { class: 'tk-input tk-textarea', rows: '5', spellcheck: 'false', placeholder: '@font-face { font-family: "MaruBuri"; src: url(…); }' });
        css.value = editing && !editing.url ? editing.css : '';
        const error = h('div', { class: 'tk-form-error', role: 'alert', hidden: true });
        const urlField = h('label', { class: 'tk-form-field' }, h('span', { text: '폰트 주소' }), url,
            h('span', { class: 'tk-form-hint', text: '폰트 파일(.woff2, .woff, .ttf, .otf) 주소나 폰트를 불러오는 CSS 주소(구글 폰트 등)를 넣습니다. CSS 주소일 때는 이름을 그 CSS의 font-family와 똑같이 적어 주세요.' }));
        const cssField = h('label', { class: 'tk-form-field' }, h('span', { text: '@font-face CSS' }), css,
            h('span', { class: 'tk-form-hint', text: '@font-face와 @import만 쓰이고 다른 규칙은 버려집니다.' }));
        const modes = [['url', '주소로 추가'], ['css', '직접 입력']].map(([value, label]) => h('button', {
            type: 'button', role: 'radio', 'data-value': value, text: label, onClick: () => { mode = value; syncMode(); },
        }));
        const syncMode = () => {
            for (const button of modes) button.setAttribute('aria-checked', String(button.dataset.value === mode));
            urlField.hidden = mode !== 'url';
            cssField.hidden = mode !== 'css';
        };
        const fail = (message) => { error.textContent = message; error.hidden = false; };
        const close = () => { formHost.replaceChildren(); addButton.hidden = false; };

        const save = () => {
            const label = name.value.trim();
            if (!label) return fail('폰트 이름을 적어 주세요.');
            let entry;
            if (mode === 'url') {
                const address = url.value.trim();
                if (!/^https?:\/\/\S+$/i.test(address)) return fail('http:// 또는 https://로 시작하는 폰트 주소를 적어 주세요.');
                entry = { name: label, family: label, url: address, css: faceFromUrl(label, address) };
            } else {
                const rules = fontRulesOnly(css.value);
                if (!rules.faces.length && !rules.imports.length) return fail('@font-face 규칙을 찾지 못했습니다. @font-face { … } 형태로 적어 주세요.');
                entry = { name: label, family: familyIn(css.value) || label, url: '', css: [...rules.imports, ...rules.faces].join('\n') };
            }
            const all = fonts();
            const previous = editing?.family;
            if (index >= 0) all[index] = entry; else all.push(entry);
            settings.set('fonts.custom', all);
            // 이름을 바꿨으면 그 폰트를 쓰던 칸도 새 이름을 따라간다.
            if (previous && previous !== entry.family) {
                for (const key of ALL_KEYS.filter((key) => key.endsWith('.family'))) {
                    if (settings.get(key) === previous) settings.set(key, entry.family);
                }
            }
            close();
        };

        formHost.replaceChildren(h('div', { class: 'tk-form' },
            h('label', { class: 'tk-form-field' }, h('span', { text: '이름' }), name),
            h('div', { class: 'tk-seg', role: 'radiogroup', 'aria-label': '추가 방식' }, ...modes),
            urlField, cssField, error,
            h('div', { class: 'tk-form-actions' },
                h('button', { type: 'button', class: 'tk-btn', text: '취소', onClick: close }),
                h('button', { type: 'button', class: 'tk-btn tk-btn-primary', text: editing ? '저장' : '추가', onClick: save }))));
        syncMode();
        addButton.hidden = true;
        name.focus();
    }

    function render() {
        const all = fonts();
        if (!all.length) {
            list.hidden = true;
            return;
        }
        list.hidden = false;
        keepFocus(list, () => list.replaceChildren(...all.map((font, index) => h('div', { class: 'tk-list-row' },
            h('span', { class: 'tk-list-name', text: font.name }),
            h('span', { class: 'tk-list-kind', text: font.url ? '주소로 추가' : '@font-face' }),
            h('button', { type: 'button', class: 'tk-text-btn', 'data-focus': `edit:${index}`, text: '수정', 'aria-label': `${font.name} 수정`, onClick: () => openForm(index) }),
            h('button', { type: 'button', class: 'tk-text-btn tk-danger', 'data-focus': `del:${index}`, text: '삭제', 'aria-label': `${font.name} 삭제`, onClick: () => remove(index) })))));
    }

    return { el, set: render, setDisabled() {} };
}
