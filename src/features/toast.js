// 알림(토스트) 개선: 남은 시간 막대, 복사·닫기 버튼, 눌러도 닫히지 않음.
//
// 막대와 닫기 버튼, 눌러도 닫히지 않는 동작은 알림 라이브러리(toastr)에 원래 있는 선택 사항을 켜는 것이다.
// 알림을 띄우는 쪽이 직접 정한 값이 있으면 그것을 따른다. 눌렀을 때 동작이 있는 알림은 그대로 동작한다.
// 복사 버튼만 직접 붙인다. 알림을 띄우는 함수 네 개를 감싸 방금 뜬 알림을 돌려받는다 (화면 전체를 감시하지 않는다).

import { registerFeature } from '../core/features.js';
import { LOG } from '../core/meta.js';
import { copyText } from '../core/clipboard.js';

const KINDS = ['success', 'info', 'warning', 'error'];
const lib = () => globalThis.toastr;

let active = false;
const originals = {};
const wrappers = {};
let held = null; // 터치로 멈춰 둔 알림

function addCopyButton(toast) {
    const icon = Object.assign(document.createElement('i'), { className: 'fa-solid fa-copy' });
    icon.setAttribute('aria-hidden', 'true');
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'tk-toast-copy', title: '내용 복사' });
    button.setAttribute('aria-label', '내용 복사');
    button.append(icon);
    button.addEventListener('click', async (event) => {
        event.stopPropagation(); // 알림 자체의 눌림 동작으로 넘어가지 않게
        const text = [...toast.querySelectorAll('.toast-title, .toast-message')].map((el) => el.textContent.trim()).filter(Boolean).join('\n');
        icon.className = `fa-solid ${(await copyText(text)) ? 'fa-check' : 'fa-xmark'}`;
        setTimeout(() => { icon.className = 'fa-solid fa-copy'; }, 1200);
    });
    const close = toast.querySelector(':scope > .toast-close-button');
    if (close) close.after(button); else toast.prepend(button);
}

function enhance(toast, options) {
    if (!(toast instanceof HTMLElement) || toast.querySelector(':scope > .tk-toast-copy')) return;
    addCopyButton(toast);
    // 복사·닫기 버튼은 알림 글자와 같은 색으로 그린다. 원래는 흰색으로 정해져 있어, 테마가 알림을 밝은 바탕으로 바꾸면 보이지 않는다.
    const text = toast.querySelector('.toast-message, .toast-title');
    const color = text ? getComputedStyle(text).color : '';
    if (color) {
        for (const button of toast.querySelectorAll(':scope > .tk-toast-copy, :scope > .toast-close-button')) {
            button.style.setProperty('color', color, 'important');
            button.style.setProperty('text-shadow', 'none', 'important');
            button.style.setProperty('opacity', '0.8', 'important');
        }
    }
    // 눌러도 아무 일이 없는 알림은 손가락 모양 커서를 보이지 않는다.
    const clickable = options?.onclick ?? lib().options.onclick;
    const dismiss = options?.tapToDismiss ?? false;
    toast.classList.toggle('tk-toast-still', !clickable && !dismiss);
}

// 터치 화면에는 "올려 두면 멈춤"이 없으므로, 알림을 누르면 멈추고 다른 곳을 누르면 다시 흐르게 한다.
function onPointerDown(event) {
    if (event.pointerType !== 'touch') return;
    const toast = event.target.closest?.('#toast-container > .toast');
    if (held && held !== toast) {
        globalThis.jQuery?.(held).trigger('mouseleave');
        held = null;
    }
    if (toast && toast.querySelector(':scope > .tk-toast-copy') && !event.target.closest('button')) {
        globalThis.jQuery?.(toast).trigger('mouseenter');
        held = toast;
    }
}

// 터치 뒤에 브라우저가 흉내 내는 마우스 이벤트가 "벗어남"으로 끝나 알림이 다시 흐르기도 한다.
// 멈춰 둔 알림에서 그런 일이 생기면 다시 멈춘다.
function onMouseOut(event) {
    if (!held || !held.contains(event.target) || held.contains(event.relatedTarget)) return;
    setTimeout(() => { if (held) globalThis.jQuery?.(held).trigger('mouseenter'); }, 0);
}

registerFeature({
    id: 'tools.toast',
    isActive: (get) => get('tools.toast'),
    settings: [{
        key: 'tools.toast', type: 'toggle', category: 'tools', group: '알림', default: false,
        label: '알림 개선',
        desc: '알림에 남은 시간 막대와 복사·닫기 버튼을 달고, 눌러도 닫히지 않게 합니다. 터치 화면에서는 알림을 누르면 멈추고 다른 곳을 누르면 다시 흐릅니다.',
    }],
    enable() {
        const toastr = lib();
        if (!toastr) return;
        active = true;
        for (const kind of KINDS) {
            // 껐다 켰을 때 이미 감싸 둔 것이 남아 있으면 다시 감싸지 않는다.
            if (toastr[kind] === wrappers[kind]) continue;
            const original = toastr[kind];
            originals[kind] = original;
            wrappers[kind] = function (message, title, options) {
                if (!active) return original.call(this, message, title, options);
                const merged = { progressBar: true, closeButton: true, tapToDismiss: false, ...options };
                const result = original.call(this, message, title, merged);
                try {
                    enhance(result?.[0], merged);
                } catch (error) {
                    console.error(`${LOG} 알림`, error);
                }
                return result;
            };
            toastr[kind] = wrappers[kind];
        }
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('mouseout', onMouseOut, true);
    },
    disable() {
        active = false;
        held = null;
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('mouseout', onMouseOut, true);
        const toastr = lib();
        // 그 사이 다른 곳에서 덧씌웠으면 건드리지 않는다 (우리 것은 꺼진 채로 원래 함수를 그대로 부른다).
        for (const kind of KINDS) if (toastr?.[kind] === wrappers[kind]) toastr[kind] = originals[kind];
        for (const el of document.querySelectorAll('.tk-toast-copy')) el.remove();
        for (const el of document.querySelectorAll('.tk-toast-still')) el.classList.remove('tk-toast-still');
    },
});
