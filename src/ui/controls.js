// 설정 항목 종류별 조작 요소.
// 각 함수는 { el, set(value), setDisabled(flag) }를 돌려준다.
// 값이 바뀌면 onInput(value)를 부른다.

import { pickSquareImage } from './image.js';
import { LOG } from '../core/meta.js';

export function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue;
        if (key === 'class') el.className = value;
        else if (key === 'text') el.textContent = value;
        else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
        else el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
    return el;
}

/**
 * 목록을 다시 그려도 키보드 포커스를 잃지 않게 한다.
 * 다시 그리기 전에 포커스가 있던 요소의 data-focus 값을 기억했다가, 같은 값을 가진 새 요소로 옮긴다.
 */
export function keepFocus(container, render) {
    const active = document.activeElement;
    const mark = active && container.contains(active) ? active.dataset.focus : null;
    render();
    if (mark) [...container.querySelectorAll('[data-focus]')].find((el) => el.dataset.focus === mark)?.focus({ preventScroll: true });
}

export const icon = (name) => h('i', { class: `fa-solid ${name}`, 'aria-hidden': 'true' });

function toggle(item, onInput) {
    let value = false;
    const el = h('button', {
        type: 'button', class: 'tk-switch', role: 'switch', 'aria-label': item.label,
        onClick: () => onInput(!value),
    }, h('span', { class: 'tk-switch-knob' }));
    return {
        el,
        set(next) { value = !!next; el.setAttribute('aria-checked', String(value)); },
        setDisabled(flag) { el.disabled = flag; },
    };
}

function seg(item, onInput) {
    const buttons = item.options.map(([value, label]) => h('button', {
        type: 'button', role: 'radio', 'data-value': value, text: label,
        onClick: () => onInput(value),
    }));
    const el = h('div', { class: 'tk-seg', role: 'radiogroup', 'aria-label': item.label }, ...buttons);
    return {
        el,
        set(next) { for (const button of buttons) button.setAttribute('aria-checked', String(button.dataset.value === next)); },
        setDisabled(flag) { for (const button of buttons) button.disabled = flag; },
    };
}

function text(item, onInput) {
    const el = h('input', {
        type: 'text', class: 'tk-input', 'aria-label': item.label, placeholder: item.placeholder,
        onInput: () => onInput(el.value),
    });
    return {
        el,
        set(next) { if (el.value !== (next ?? '')) el.value = next ?? ''; },
        setDisabled(flag) { el.disabled = flag; },
    };
}

// 비우면 기본값(상속)이다. 저장 값은 숫자 또는 ''.
function number(item, onInput) {
    const el = h('input', {
        type: 'number', class: 'tk-input tk-input-narrow', 'aria-label': item.label, placeholder: item.placeholder,
        min: item.min, max: item.max, step: item.step,
        onInput: () => {
            if (el.value === '') return onInput('');
            const parsed = Number(el.value);
            if (Number.isFinite(parsed)) onInput(parsed);
        },
    });
    return {
        el,
        set(next) { const shown = next === '' || next === undefined ? '' : String(next); if (el.value !== shown) el.value = shown; },
        setDisabled(flag) { el.disabled = flag; },
    };
}

function select(item, onInput) {
    const el = h('select', { class: 'tk-select', 'aria-label': item.label, onChange: () => onInput(el.value) },
        ...item.options.map(([value, label]) => h('option', { value, text: label })));
    return {
        el,
        set(next) { el.value = next ?? ''; },
        setDisabled(flag) { el.disabled = flag; },
    };
}

const HEX = /^#[0-9a-f]{6}$/i;

function color(item, onInput) {
    const picker = h('input', { type: 'color', class: 'tk-color-native', tabindex: '-1', 'aria-hidden': 'true', onInput: () => onInput(picker.value) });
    const swatch = h('button', { type: 'button', class: 'tk-color-swatch', 'aria-label': `${item.label} 고르기`, onClick: () => picker.click() }, picker);
    const hex = h('input', {
        type: 'text', class: 'tk-input tk-input-hex', 'aria-label': `${item.label} HEX`, maxlength: '7', spellcheck: 'false',
        onInput: () => {
            const typed = hex.value.trim().startsWith('#') ? hex.value.trim() : `#${hex.value.trim()}`;
            const valid = HEX.test(typed);
            hex.classList.toggle('tk-invalid', !valid);
            if (valid) onInput(typed.toLowerCase());
        },
        onBlur: () => { hex.value = picker.value; hex.classList.remove('tk-invalid'); },
    });
    return {
        el: h('div', { class: 'tk-color' }, swatch, hex),
        set(next) {
            picker.value = next;
            swatch.style.backgroundColor = next;
            if (document.activeElement !== hex) hex.value = next;
        },
        setDisabled(flag) { swatch.disabled = flag; hex.disabled = flag; },
    };
}

// 그림 카드: options = [값, 이름, 설명, 그림(HTML)]
function cards(item, onInput) {
    const buttons = item.options.map(([value, label, desc, art]) => {
        const picture = h('span', { class: 'tk-card-art' });
        picture.innerHTML = art ?? '';
        return h('button', { type: 'button', class: 'tk-card', role: 'radio', 'data-value': value, onClick: () => onInput(value) },
            picture,
            h('span', { class: 'tk-card-name', text: label }),
            desc && h('span', { class: 'tk-card-desc', text: desc }));
    });
    const el = h('div', { class: 'tk-cards', role: 'radiogroup', 'aria-label': item.label, style: `--tk-card-count: ${item.columns ?? buttons.length}` }, ...buttons);
    return {
        el,
        set(next) { for (const button of buttons) button.setAttribute('aria-checked', String(button.dataset.value === next)); },
        setDisabled(flag) { for (const button of buttons) button.disabled = flag; },
    };
}

// 체크 목록: 값은 고른 항목의 배열. invert이면 체크 = 배열에 없음.
// options = [키, 이름, 아이콘 클래스(선택)]. 함수일 수 있다(화면에 지금 있는 것을 읽어 올 때). 그릴 때마다 다시 읽는다.
function checklist(item, onInput) {
    const el = h('div', { class: 'tk-checklist' });
    let value = [];
    let disabled = false;
    let drawn = null;
    return {
        el,
        set(next) {
            value = next ?? [];
            const options = typeof item.options === 'function' ? item.options() : item.options;
            // 설정 창은 다른 설정이 바뀔 때도 이 목록을 다시 맞추러 온다. 보여 줄 것이 그대로면 손대지 않는다.
            const signature = JSON.stringify([options, value, disabled]);
            if (signature === drawn) return;
            drawn = signature;
            if (!options.length) {
                el.replaceChildren(h('div', { class: 'tk-list-empty', text: item.empty ?? '항목이 없습니다.' }));
                return;
            }
            keepFocus(el, () => el.replaceChildren(...options.map(([key, label, glyph]) => {
                const chosen = value.includes(key);
                const box = h('input', {
                    type: 'checkbox', 'data-focus': key, checked: item.invert ? !chosen : chosen, disabled,
                    onChange: () => {
                        const want = item.invert ? !box.checked : box.checked;
                        onInput(want ? [...new Set([...value, key])] : value.filter((entry) => entry !== key));
                    },
                });
                return h('label', { class: 'tk-check' }, box,
                    glyph && h('i', { class: `tk-check-icon ${glyph}`, 'aria-hidden': 'true' }),
                    h('span', { class: 'tk-check-text', text: label }));
            })));
        },
        setDisabled(flag) { if (disabled !== flag) drawn = null; disabled = flag; for (const box of el.querySelectorAll('input')) box.disabled = flag; },
    };
}

// 화면 그림에서 자리 고르기: options = [값, 이름]. 왼쪽 위부터 가로로 세 칸씩 놓는다.
function spots(item, onInput) {
    const buttons = item.options.map(([value, label]) => h('button', {
        type: 'button', class: 'tk-spot', role: 'radio', 'data-value': value, title: label, 'aria-label': label, onClick: () => onInput(value),
    }, h('span', { class: 'tk-spot-mark', 'aria-hidden': 'true' })));
    const el = h('div', { class: 'tk-spots', role: 'radiogroup', 'aria-label': item.label }, ...buttons);
    return {
        el,
        set(next) { for (const button of buttons) button.setAttribute('aria-checked', String(button.dataset.value === next)); },
        setDisabled(flag) { for (const button of buttons) button.disabled = flag; },
    };
}

// 이미지: 지금 모습과 "바꾸기". 값은 이미지 주소이고 ''이면 기본 이미지다.
//   item.fallback  기본 이미지 주소
//   item.save      (render) => 새 값. render(크기)는 그 크기의 PNG(data: 주소)를 만든다
function image(item, onInput) {
    const preview = h('img', { class: 'tk-image-preview', alt: '' });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const button = h('button', { type: 'button', class: 'tk-btn', text: '바꾸기', 'aria-label': `${item.label} 바꾸기`, onClick: () => file.click() });
    const status = h('div', { class: 'tk-image-status', role: 'status', hidden: true });
    const say = (message) => { status.textContent = message; status.hidden = !message; };
    let value = '';
    let disabled = false;
    let busy = false;
    const lock = () => { button.disabled = disabled || busy; };

    // 저장된 이미지를 못 불러오면 기본 이미지를 보여 주고 그렇다고 알린다.
    preview.addEventListener('error', () => {
        if (!value || preview.getAttribute('src') === item.fallback) return;
        preview.src = item.fallback;
        say('저장된 이미지를 찾지 못했습니다. 다시 골라 주세요.');
    });

    file.addEventListener('change', async () => {
        const [chosen] = file.files;
        file.value = '';
        if (!chosen) return;
        say('');
        let render;
        try {
            render = await pickSquareImage(chosen);
        } catch {
            return say('이미지 파일이 아닙니다.');
        }
        if (!render) return;
        busy = true;
        lock();
        say('올리는 중…');
        try {
            const next = await item.save(render);
            say('');
            onInput(next);
        } catch (error) {
            console.error(`${LOG} 이미지 올리기`, error);
            say('이미지를 올리지 못했습니다. 바뀐 것은 없습니다.');
        } finally {
            busy = false;
            lock();
        }
    });

    return {
        el: h('div', { class: 'tk-image' }, h('div', { class: 'tk-image-main' }, preview, button, file), status),
        set(next) {
            const changed = next !== value;
            value = next ?? '';
            if (changed) say('');
            const src = value || item.fallback;
            if (changed || !preview.getAttribute('src')) preview.src = src;
        },
        setDisabled(flag) { disabled = flag; lock(); },
    };
}

export const controls = { toggle, seg, text, number, select, color, cards, checklist, spots, image };
export const BLOCK_TYPES = new Set(['cards', 'checklist', 'custom']);
