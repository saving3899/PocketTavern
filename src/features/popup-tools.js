// 입력 팝업 도구: 글을 받는 팝업(대필·지시 입력 등)에 복사, 붙여넣기, 입력 기록 버튼을 단다.
//
// 실리태번은 팝업을 <dialog class="popup">으로 만들어 body 바로 아래에 붙인다. 그래서 body의 바로 아래만 지켜본다
// (화면 전체를 감시하거나 주기적으로 훑지 않는다).
// 버튼 세 개는 입력 칸 바로 아래 가운데에 한 줄, 같은 너비로 놓는다. 확인·취소 버튼은 실리태번이 둔 자리 그대로 둔다.
// 기기에 따라 화면을 달리 만들지 않는다. 기기마다 다른 것은 브라우저가 클립보드 읽기를 허락하느냐뿐이고,
// 읽지 못하면 이 화면에서 마지막으로 복사한 글을 대신 넣는다.

import { registerFeature } from '../core/features.js';
import * as settings from '../core/settings.js';
import { canReadClipboard, copyText, keepCopied, lastCopied, readClipboard } from '../core/clipboard.js';
import { LOG } from '../core/meta.js';

const HISTORY = '_popup.history'; // 종류별 입력 기록. 설정 내보내기·초기화 대상이 아니다.
// 팝업에 적힌 글로 종류를 나눈다. 종류마다 기록을 따로 둔다.
const KINDS = { daepil: '대필', jisi: '지시', other: '입력' };

settings.registerDefaults({ [HISTORY]: { daepil: [], jisi: [], other: [] } });

let observer = null;
const attached = new Map(); // 팝업 → 뒷정리 함수
let told = false; // 클립보드를 읽지 못한다는 안내는 한 번만 한다 (누를 때마다 알림이 쌓이지 않게)

const limit = () => Number(settings.get('tools.popupHistoryLimit')) || 5;
const notify = (kind, message) => globalThis.toastr?.[kind]?.(message);

function kindOf(dlg) {
    const text = dlg.querySelector('.popup-body')?.textContent ?? '';
    if (text.includes('대필')) return 'daepil'; // 둘 다 적혀 있으면 대필이 먼저다
    if (text.includes('지시')) return 'jisi';
    return 'other';
}

function history(kind) {
    const list = settings.get(HISTORY)?.[kind];
    return (Array.isArray(list) ? list : []).filter((item) => typeof item === 'string' && item).slice(0, limit());
}

function saveHistory(kind, list) {
    settings.set(HISTORY, { daepil: [], jisi: [], other: [], ...settings.get(HISTORY), [kind]: list });
}

function remember(kind, text) {
    const clean = typeof text === 'string' ? text.trim() : '';
    if (!clean) return;
    // 같은 글은 한 번만, 새것이 위로.
    saveHistory(kind, [clean, ...history(kind).filter((item) => item !== clean)].slice(0, limit()));
}

// 이 화면에서 글을 복사하거나 잘라낼 때(Ctrl+C, 길게 눌러 복사) 그 글을 기억해 둔다.
// 클립보드를 읽지 못하는 환경에서도 채팅에서 복사한 글을 붙여넣기 버튼으로 넣을 수 있다.
function onCopy() {
    const field = document.activeElement;
    let text = '';
    if ((field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) && typeof field.selectionStart === 'number') {
        text = field.value.slice(field.selectionStart, field.selectionEnd);
    }
    keepCopied(text || String(window.getSelection() ?? ''));
}

// 커서 자리에 넣는다. 고른 글이 있으면 그 자리를 바꾼다.
function insert(input, text) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    input.setRangeText(text, start, end, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (document.activeElement !== input) input.focus({ preventScroll: true });
    // 초점을 받으면 전체를 고르는 설정이 있으므로, 커서는 초점 뒤에 놓는다.
    input.setSelectionRange(start + text.length, start + text.length);
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

// 모양은 실리태번 버튼(.menu_button)을 그대로 받는다. 엔터로 누르는 것도 실리태번이 처리한다.
function tool(iconName, label, title) {
    const button = el('div', 'menu_button tk-popup-tool');
    button.setAttribute('role', 'button');
    button.tabIndex = 0;
    button.title = title;
    const icon = el('i', `fa-solid ${iconName}`);
    icon.setAttribute('aria-hidden', 'true');
    const text = el('span', '', label);
    button.append(icon, text);
    let timer = 0;
    // 잠깐 결과를 보여 주고 원래대로 돌아온다.
    button.flash = (flashIcon, flashLabel) => {
        clearTimeout(timer);
        icon.className = `fa-solid ${flashIcon}`;
        text.textContent = flashLabel;
        timer = setTimeout(() => { icon.className = `fa-solid ${iconName}`; text.textContent = label; }, 1200);
    };
    button.stop = () => clearTimeout(timer);
    return button;
}

function attach(dlg) {
    if (attached.has(dlg) || !(dlg instanceof HTMLDialogElement) || !dlg.classList.contains('popup') || dlg.classList.contains('tk-dialog')) return;
    const input = dlg.querySelector(':scope > .popup-body > textarea.popup-input');
    if (!input || getComputedStyle(input).display === 'none') return; // 글을 받는 팝업이 아니다

    const kind = kindOf(dlg);
    const name = `${KINDS[kind]} 기록`;

    const copy = tool('fa-copy', '복사', '입력 칸의 글을 복사');
    const paste = tool('fa-paste', '붙여넣기', '복사한 글을 커서 자리에 넣기');
    const recent = tool('fa-clock-rotate-left', '기록', `${name} 보기`);
    recent.setAttribute('aria-expanded', 'false');
    const bar = el('div', 'tk-popup-tools');
    bar.append(copy, paste, recent);

    const title = el('span', 'tk-popup-history-title', name);
    const clear = el('div', 'tk-popup-history-clear', '모두 지우기');
    clear.setAttribute('role', 'button');
    clear.tabIndex = 0;
    const head = el('div', 'tk-popup-history-head');
    head.append(title, clear);
    const list = el('div', 'tk-popup-history-list');
    const panel = el('div', 'tk-popup-history');
    panel.hidden = true;
    panel.append(head, list);

    function renderHistory() {
        const items = history(kind);
        clear.hidden = !items.length;
        list.replaceChildren(...(items.length
            ? items.map((text) => {
                const item = el('div', 'tk-popup-history-item');
                item.append(el('span', 'tk-popup-history-text', text)); // 글 그대로 넣는다 (HTML로 풀지 않는다)
                item.setAttribute('role', 'button');
                item.tabIndex = 0;
                item.addEventListener('click', () => { if (settled()) { insert(input, text); setOpen(false); } });
                return item;
            })
            : [el('div', 'tk-popup-history-empty', '아직 기록이 없습니다. 확인을 누른 글이 여기에 쌓입니다.')]));
    }

    let openedAt = 0;
    // 목록이 펼쳐진 직후의 누름은 받지 않는다 (기록 버튼을 두 번 눌렀을 때 그 자리에 온 항목이 눌리지 않게).
    const settled = () => performance.now() - openedAt > 350;

    // 팝업은 화면 가운데에 놓이므로, 목록이 펼쳐져 키가 커지면 통째로 위로 움직인다.
    // 쓰던 입력 칸과 방금 누른 버튼이 제자리에 있도록, 펼쳐 둔 동안은 윗변을 붙잡아 둔다. 아래로 넘치면 그대로 둔다.
    function pinTop(top) {
        const view = window.visualViewport;
        const bottom = view ? view.offsetTop + view.height : window.innerHeight;
        if (dlg.hasAttribute('opening') || top < 0 || top + dlg.offsetHeight > bottom - 8) return;
        dlg.style.setProperty('margin-top', `${top}px`, 'important');
        dlg.style.setProperty('margin-bottom', 'auto', 'important');
        // 테마가 팝업을 다른 방법으로 놓아 자리가 어긋나면 손대지 않는다.
        if (Math.abs(dlg.getBoundingClientRect().top - top) > 1) unpin();
    }

    function unpin() {
        dlg.style.removeProperty('margin-top');
        dlg.style.removeProperty('margin-bottom');
    }

    function setOpen(open) {
        if (open === !panel.hidden) return;
        if (open) {
            renderHistory();
            const top = dlg.getBoundingClientRect().top;
            panel.hidden = false;
            pinTop(top);
            openedAt = performance.now();
        } else {
            panel.hidden = true;
            unpin();
        }
        recent.setAttribute('aria-expanded', String(open));
        recent.classList.toggle('tk-open', open);
    }

    copy.addEventListener('click', async () => {
        const text = input.value;
        if (!text) return notify('warning', '복사할 내용이 없습니다.');
        const done = await copyText(text);
        if (done) copy.flash('fa-check', '복사됨');
        else notify('error', '복사하지 못했습니다. 브라우저가 클립보드 쓰기를 막았습니다.');
    });

    const put = (text) => { insert(input, text); paste.flash('fa-check', '넣음'); };

    // 브라우저가 클립보드를 넘겨주지 않을 때.
    function pasteWithoutClipboard() {
        // 1) 브라우저의 붙여넣기를 직접 시킨다. Safari(iOS 포함)는 "붙여넣기" 말풍선을 띄우고, 누르면 진짜 클립보드가 들어간다.
        //    다른 브라우저는 페이지가 시키는 붙여넣기를 받아 주지 않는다(false).
        if (document.activeElement !== input) {
            const at = [input.selectionStart, input.selectionEnd];
            input.focus({ preventScroll: true });
            input.setSelectionRange(at[0], at[1]);
        }
        let native = false;
        try { native = document.execCommand('paste'); } catch { native = false; }
        if (native) return paste.flash('fa-check', '넣음');
        // 2) 이 화면에서 마지막으로 복사한 글(복사 버튼, 채팅에서 복사한 글)을 넣는다.
        const text = lastCopied();
        if (!told) {
            told = true;
            notify('info', window.isSecureContext
                ? '브라우저가 클립보드 읽기를 허락하지 않았습니다. 붙여넣기 버튼은 이 화면에서 복사한 글을 넣습니다. 다른 곳에서 복사한 글은 입력 칸에서 Ctrl+V(휴대폰은 길게 눌러 붙여넣기)로 넣어 주세요.'
                : 'http 주소로 접속하면 브라우저가 페이지에 클립보드를 넘겨주지 않습니다(https나 localhost에서는 됩니다). 붙여넣기 버튼은 이 화면에서 복사한 글을 넣습니다. 다른 곳에서 복사한 글은 입력 칸에서 Ctrl+V(휴대폰은 길게 눌러 붙여넣기)로 넣어 주세요.');
        }
        if (text) return put(text);
        // 3) 넣을 것이 없다. 입력 칸에 커서를 둔 채로, 직접 붙여 넣는 방법을 버튼에 잠깐 보여 준다.
        paste.flash('fa-keyboard', window.matchMedia('(pointer: coarse)').matches ? '길게 누르기' : 'Ctrl+V');
    }

    paste.addEventListener('click', () => {
        // 누른 그 순간에 해야 브라우저가 받아 주는 방법이 있으므로, 읽을 수 없는 것이 분명하면 기다리지 않는다.
        if (!canReadClipboard()) return pasteWithoutClipboard();
        readClipboard().then((text) => {
            if (text === null) pasteWithoutClipboard();
            else if (text) put(text);
            else paste.flash('fa-xmark', '없음');
        });
    });

    recent.addEventListener('click', () => setOpen(panel.hidden));
    clear.addEventListener('click', () => { if (settled()) { saveHistory(kind, []); renderHistory(); } });

    // 버튼을 눌러도 입력 칸의 초점과 커서가 그대로 있게 한다 (휴대폰에서는 키보드가 내려가지 않는다).
    const holdFocus = (event) => event.preventDefault();
    bar.addEventListener('mousedown', holdFocus);
    panel.addEventListener('mousedown', holdFocus);

    input.after(bar, panel);

    // 확인으로 닫힌 글만 기록한다. 취소는 남기지 않는다.
    const popups = SillyTavern.getContext().Popup?.util;
    const instance = popups?.popups?.find((popup) => popup.dlg === dlg);
    const onClose = () => {
        const done = instance ?? popups?.lastResult;
        if (done && Number(done.result) >= 1) remember(kind, done.value);
    };
    dlg.addEventListener('close', onClose);

    attached.set(dlg, () => {
        dlg.removeEventListener('close', onClose);
        copy.stop();
        paste.stop();
        unpin();
        bar.remove();
        panel.remove();
    });
}

function onBodyChange(records) {
    for (const record of records) {
        for (const node of record.addedNodes) {
            try {
                attach(node);
            } catch (error) {
                console.error(`${LOG} 입력 팝업`, error);
            }
        }
        for (const node of record.removedNodes) attached.delete(node);
    }
}

registerFeature({
    id: 'tools.popup',
    isActive: (get) => get('tools.popupTools'),
    settings: [
        {
            key: 'tools.popupTools', type: 'toggle', category: 'tools', group: '입력 팝업', default: false,
            label: '복사·붙여넣기·기록 버튼',
            desc: '글을 입력하는 팝업의 입력 칸 아래에 복사, 붙여넣기, 기록 버튼을 답니다. 확인을 누른 글은 대필·지시·그 밖의 입력으로 나뉘어 기록에 남고, 기록에서 고르면 커서 자리에 들어갑니다. http 주소로 접속하면 브라우저가 클립보드 읽기를 막으므로, 붙여넣기는 이 화면에서 마지막으로 복사한 글(채팅에서 복사한 글 포함)을 넣습니다.',
        },
        {
            key: 'tools.popupHistoryLimit', type: 'seg', category: 'tools', group: '입력 팝업', default: '5', sub: true,
            label: '기록 개수', desc: '종류마다 남겨 둘 기록의 수입니다.',
            options: [['5', '5개'], ['10', '10개'], ['15', '15개']],
            when: (get) => get('tools.popupTools'),
        },
    ],
    enable() {
        observer = new MutationObserver(onBodyChange);
        observer.observe(document.body, { childList: true });
        for (const dlg of document.querySelectorAll('body > dialog.popup')) attach(dlg);
        document.addEventListener('copy', onCopy, true);
        document.addEventListener('cut', onCopy, true);
    },
    // 개수만 바뀌면 다시 달 것이 없다. 다음에 기록을 열거나 남길 때 반영된다.
    update() {},
    disable() {
        observer?.disconnect();
        observer = null;
        document.removeEventListener('copy', onCopy, true);
        document.removeEventListener('cut', onCopy, true);
        for (const undo of attached.values()) undo();
        attached.clear();
    },
});
