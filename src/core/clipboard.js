// 복사와 클립보드 읽기.
//
// 브라우저의 클립보드 기능(navigator.clipboard)은 https나 localhost에서만 쓸 수 있다.
// 휴대폰에서 집 안 주소(http://192.168.…)로 접속하면 없으므로, 복사는 보이지 않는 글 상자를 골라 복사하는 방법으로 대신한다.
// 읽기는 대신할 방법이 없다. 못 읽으면 null을 돌려주고, 부르는 쪽이 알아서 처리한다.

// 이 방법은 iOS Safari에서도 동작하도록 읽기 전용 + 범위 지정으로 고른다 (읽기 전용이라 키보드가 올라오지 않는다).
function copyBySelection(text) {
    const before = document.activeElement;
    const range = before instanceof HTMLTextAreaElement || before instanceof HTMLInputElement
        ? [before.selectionStart, before.selectionEnd]
        : null;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;';
    // 대화상자가 열려 있으면 그 바깥은 고를 수 없으므로 맨 위 대화상자 안에 둔다.
    ([...document.querySelectorAll('dialog[open]')].pop() ?? document.body).append(area);
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, text.length);
    let done = false;
    try {
        done = document.execCommand('copy');
    } catch {
        done = false;
    }
    area.remove();
    if (before instanceof HTMLElement) {
        before.focus({ preventScroll: true });
        // 글을 쓰던 칸이었으면 커서 자리도 되돌린다 (다시 초점을 받을 때 전체가 골라지는 칸이 있다).
        if (range && range[0] !== null) {
            try { before.setSelectionRange(range[0], range[1]); } catch { /* 범위를 정할 수 없는 입력 칸 */ }
        }
    }
    return done;
}

// 이 화면에서 마지막으로 복사한 글. 클립보드를 읽지 못하는 환경(http 접속)에서 붙여넣기 버튼이 대신 쓴다.
// 이 브라우저에만 남는다.
const KEPT = 'taekku-popup-clip';

export function keepCopied(text) {
    if (!text) return;
    try { localStorage.setItem(KEPT, text); } catch { /* 저장소를 쓸 수 없는 창 */ }
}

export function lastCopied() {
    try { return localStorage.getItem(KEPT) || ''; } catch { return ''; }
}

/** 글을 클립보드에 복사한다. 성공 여부를 돌려준다. */
export async function copyText(text) {
    keepCopied(text);
    // 누른 그 순간에 해야 브라우저가 허락하므로, 쓸 수 없는 것이 분명하면 기다리지 않고 바로 다른 방법을 쓴다.
    if (!window.isSecureContext || !navigator.clipboard?.writeText) return copyBySelection(text);
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return copyBySelection(text);
    }
}

/** 클립보드를 읽을 수 있는 환경인가 (읽어도 된다는 허락은 별개다). */
export const canReadClipboard = () => !!(window.isSecureContext && navigator.clipboard?.readText);

/** 클립보드의 글. 읽을 수 없거나 허락받지 못하면 null. */
export async function readClipboard() {
    if (!canReadClipboard()) return null;
    try {
        return await navigator.clipboard.readText();
    } catch {
        return null;
    }
}
