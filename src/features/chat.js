// 채팅 화면: 입력창 배치와 안내 문구, 맞춤법 밑줄, 메시지 삭제 버튼.
// 배치와 동작만 바꾼다. 색·테두리·버튼 모양은 실리태번 테마 그대로 둔다.

import { registerFeature } from '../core/features.js';
import { watchBuiltInTheme } from '../core/st-theme.js';
import { LOG } from '../core/meta.js';
import { styleSheet } from '../core/style.js';
import { copyLook, watchLook } from '../core/mirror.js';

const textarea = () => document.getElementById('send_textarea');

/**
 * 요소의 속성 하나를 원하는 값으로 유지한다.
 * 실리태번이 값을 바꾸면 다시 맞춘다. 돌려주는 함수는 감시를 멈춘다.
 */
function holdAttribute(el, name, decide) {
    const applyNow = () => {
        const wanted = decide(el.getAttribute(name));
        if (wanted !== null && el.getAttribute(name) !== wanted) el.setAttribute(name, wanted);
    };
    const observer = new MutationObserver(applyNow);
    observer.observe(el, { attributes: true, attributeFilter: [name] });
    applyNow();
    return () => observer.disconnect();
}

// 버튼을 입력 칸 아래 줄로.
// 실리태번에 들어 있는 테마를 쓰는 동안에는 간격과 버튼 크기도 함께 다듬는다.
// 사용자 테마(Custom CSS)가 있으면 배치만 바꾸고 나머지는 그 테마에 맡긴다.
{
    let stop = null;

    registerFeature({
        id: 'chat.inputRows',
        isActive: (get) => get('chat.inputRows'),
        settings: [{
            key: 'chat.inputRows', type: 'toggle', category: 'chat', group: '입력창', default: false,
            label: '버튼을 입력 칸 아래 줄로',
            desc: '글 쓰는 칸을 위에, 버튼을 그 아래 한 줄에 둡니다. 색과 버튼 모양은 테마 그대로입니다. Custom CSS가 비어 있을 때(실리태번 기본 테마)는 간격과 버튼 크기도 함께 다듬습니다.',
        }],
        enable() {
            document.body.classList.add('tk-input-rows');
            stop = watchBuiltInTheme((builtIn) => document.body.classList.toggle('tk-input-tidy', builtIn));
        },
        disable() {
            stop?.();
            stop = null;
            document.body.classList.remove('tk-input-rows', 'tk-input-tidy');
        },
        update() {},
    });
}

// 안내 문구: 연결된 상태의 기본 문구만 바꾼다. "연결 안 됨" 안내는 그대로 둔다.
{
    let stop = null;
    let custom = '';

    registerFeature({
        id: 'chat.placeholder',
        isActive: (get) => get('chat.placeholder').trim() !== '',
        settings: [{
            key: 'chat.placeholder', type: 'text', category: 'chat', group: '입력창', default: '',
            label: '안내 문구', desc: '비우면 실리태번 기본 문구를 씁니다. API에 연결되지 않았을 때의 안내는 바뀌지 않습니다.',
            placeholder: '메시지를 입력하세요',
        }],
        enable(get) {
            const el = textarea();
            if (!el) return;
            custom = get('chat.placeholder');
            stop = holdAttribute(el, 'placeholder', (current) => {
                const connected = el.getAttribute('connected_text');
                return current === connected || current === custom ? custom : null;
            });
        },
        disable() {
            stop?.();
            stop = null;
            const el = textarea();
            if (el && el.getAttribute('placeholder') === custom) el.setAttribute('placeholder', el.getAttribute('connected_text') ?? '');
        },
        update(get) {
            const el = textarea();
            if (!el) return;
            const previous = custom;
            custom = get('chat.placeholder');
            if (el.getAttribute('placeholder') === previous) el.setAttribute('placeholder', custom);
        },
    });
}

// 맞춤법 밑줄 숨기기
{
    let stop = null;
    let original = null;

    registerFeature({
        id: 'chat.spellcheck',
        isActive: (get) => get('chat.hideSpellcheck'),
        settings: [{
            key: 'chat.hideSpellcheck', type: 'toggle', category: 'chat', group: '입력창', default: false,
            label: '맞춤법 밑줄 숨기기', desc: '입력창에서 브라우저의 맞춤법 검사를 끕니다.',
        }],
        enable() {
            const el = textarea();
            if (!el) return;
            original = el.getAttribute('spellcheck');
            stop = holdAttribute(el, 'spellcheck', () => 'false');
        },
        disable() {
            stop?.();
            stop = null;
            const el = textarea();
            if (!el) return;
            if (original === null) el.removeAttribute('spellcheck'); else el.setAttribute('spellcheck', original);
        },
    });
}

// 삭제 버튼: 작업 버튼(⋯)을 펼치지 않아도 메시지마다 수정(연필) 옆에 휴지통이 있다. 따로 켜는 설정은 없고,
// 빼고 싶으면 "메시지 버튼" 목록에서 체크를 끄면 된다.
// 실리태번이 새 메시지를 만들 때 베끼는 틀(#message_template)에 넣어 두므로
// 메시지가 새로 그려질 때마다 따라다니며 붙일 필요가 없다.
// 삭제 자체와 확인 창은 실리태번의 것을 그대로 쓴다 (수정 화면의 삭제 버튼과 같은 동작).
// 모양은 바로 옆 연필 버튼의 상자를 그대로 따라 한다. 테마나 다른 확장이 연필(.mes_edit)에만 준
// 크기·여백·위치가 있어도 줄이 맞도록, 화면에서 연필 버튼의 계산된 값을 읽어 휴지통에 똑같이 준다.
{
    const SLOTS = '#message_template .mes_buttons, #chat .mes_buttons';
    const LOOK = ['font-size', 'line-height', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right', 'margin-top', 'margin-bottom',
        'height', 'vertical-align', 'align-self', 'position', 'top', 'bottom', 'transform', 'opacity', 'filter'];
    const sheet = styleSheet('tk-mes-delete-look');
    let stopWatching = null;

    let matched = false; // 연필 모양을 한 번이라도 옮겨 왔는가

    function matchPencil() {
        let pencil = null;
        for (const el of document.querySelectorAll('#chat .mes .mes_buttons > .mes_edit')) {
            if (el.getClientRects().length) { pencil = el; break; }
        }
        if (!pencil) return;
        matched = true;
        const lines = copyLook(pencil, LOOK);
        // 올렸을 때 밝아지는 것은 실리태번 규칙(.mes_button:hover)을 따른다.
        sheet.set(`#chat .mes_buttons > .tk-mes-delete:not(:hover), #message_template .mes_buttons > .tk-mes-delete:not(:hover) { ${lines} }
#chat .mes_buttons > .tk-mes-delete:hover { ${lines.replace(/opacity: [^;]*;/, '').replace(/filter: [^;]*;/, '')} }`);
    }

    async function onClick(event) {
        const button = event.target.closest?.('.tk-mes-delete');
        const id = Number(button?.closest('.mes')?.getAttribute('mesid'));
        if (!button || !Number.isInteger(id)) return;
        event.stopPropagation();

        const { chat, powerUserSettings, deleteMessage } = SillyTavern.getContext();
        const message = chat[id];
        if (!message) return;
        const confirm = !!powerUserSettings.confirm_message_delete;
        // 마지막 답변에 스와이프가 여럿이면 확인 창에서 "스와이프만 삭제"도 고를 수 있다.
        const swipes = Array.isArray(message.swipes) ? message.swipes : [];
        const offerSwipe = confirm && !message.is_user && swipes.length > 1 && id === chat.length - 1 && message.swipe_id !== undefined;
        try {
            await deleteMessage(id, offerSwipe ? message.swipe_id : undefined, confirm);
        } catch (error) {
            console.error(`${LOG} 메시지 삭제`, error);
        }
    }

    registerFeature({
        id: 'chat.deleteButton',
        enable() {
            for (const slot of document.querySelectorAll(SLOTS)) {
                if (slot.querySelector(':scope > .tk-mes-delete')) continue;
                const button = document.createElement('div');
                button.className = 'mes_button tk-mes-delete fa-solid fa-trash-can';
                button.title = '메시지 삭제';
                slot.append(button);
            }
            document.getElementById('chat')?.addEventListener('click', onClick);
            // 테마(Custom CSS)나 글자 크기 배율이 바뀌면 다시 맞춘다.
            const stopLook = watchLook(matchPencil);
            // 처음에 메시지가 하나도 없었으면 첫 메시지가 그려질 때 한 번 잰다. 그 뒤로는 메시지가 늘어도 다시 재지 않는다
            // (모양은 메시지마다 같다. 답변이 올 때마다 재면 그만큼 일이 는다).
            const chat = document.getElementById('chat');
            const firstMessage = new MutationObserver(() => {
                if (!matched) matchPencil();
                if (matched) firstMessage.disconnect();
            });
            if (!matched && chat) firstMessage.observe(chat, { childList: true });
            stopWatching = () => { stopLook(); firstMessage.disconnect(); };
        },
        disable() {
            stopWatching?.();
            stopWatching = null;
            matched = false;
            sheet.remove();
            document.getElementById('chat')?.removeEventListener('click', onClick);
            for (const button of document.querySelectorAll('#message_template .tk-mes-delete, #chat .tk-mes-delete')) button.remove();
        },
    });
}
