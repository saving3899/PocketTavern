// 대사만 있는 문단 찾기.
//
// 대사(따옴표 안, <q>)는 문단 안에 섞여 있는 글이라, 줄 간격을 문단보다 넓힐 수는 있어도 좁힐 수는 없다
// (한 줄의 높이는 그 줄에 든 것 가운데 가장 큰 것을 따르고, 문단 자신의 줄 높이가 늘 포함된다).
// 그래서 대사만으로 이루어진 문단에는 표시(tk-quote-only)를 해 두고, 그 문단의 줄 높이를 대사 행간으로 정한다.
// 다른 글과 한 문단에 섞인 대사는 어쩔 수 없이 채팅 행간보다 좁아지지 않는다.
//
// 글만 있는지(요소 밖의 글자가 있는지)는 CSS로 알 수 없어서 스크립트로 본다. 대사 행간을 정했을 때만 켠다.
// 메시지가 바뀌면 그 메시지만 다시 보고, 한 프레임에 한 번만 한다(답변이 흘러나오는 동안 계속 바뀌므로).

const MARK = 'tk-quote-only';
const BLOCKS = 'p, li';

// 이 요소 안이 대사(와 줄바꿈, 공백)뿐인가. 대사를 하나라도 만나면 seen.quote를 켠다.
function onlyQuotes(node, seen) {
    for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
            if (child.nodeValue.trim()) return false;
        } else if (child.nodeType === Node.ELEMENT_NODE) {
            if (child.localName === 'q') seen.quote = true;
            else if (child.localName !== 'br' && !onlyQuotes(child, seen)) return false;
        }
    }
    return true;
}

function markIn(root) {
    for (const block of root.querySelectorAll(BLOCKS)) {
        const seen = { quote: false };
        const only = onlyQuotes(block, seen) && seen.quote;
        if (block.classList.contains(MARK) !== only) block.classList.toggle(MARK, only);
    }
}

let observer = null;
let queued = 0;
const pending = new Set();

function flush() {
    queued = 0;
    for (const text of pending) if (text.isConnected) markIn(text);
    pending.clear();
}

function onChange(records) {
    for (const record of records) {
        const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
        const text = target?.closest?.('.mes_text');
        if (text) {
            pending.add(text);
            continue;
        }
        // 메시지가 통째로 들어온 경우
        for (const node of record.addedNodes) {
            if (node.nodeType !== Node.ELEMENT_NODE) continue;
            if (node.matches('.mes_text')) pending.add(node);
            for (const inner of node.querySelectorAll('.mes_text')) pending.add(inner);
        }
    }
    if (pending.size) queued ||= requestAnimationFrame(flush);
}

/** 켜면 지금 채팅을 훑어 표시하고 바뀌는 것을 따라간다. 끄면 표시를 모두 지운다. */
export function watchQuoteLines(on) {
    const chat = document.getElementById('chat');
    if (on) {
        if (observer || !chat) return;
        for (const text of chat.querySelectorAll('.mes_text')) markIn(text);
        observer = new MutationObserver(onChange);
        observer.observe(chat, { childList: true, subtree: true, characterData: true });
        return;
    }
    observer?.disconnect();
    observer = null;
    cancelAnimationFrame(queued);
    queued = 0;
    pending.clear();
    for (const block of document.querySelectorAll(`#chat .${MARK}`)) block.classList.remove(MARK);
}
