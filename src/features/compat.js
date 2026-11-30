// 다른 확장의 모바일 화면 맞추기.
// 실리태번 기본 상태(포켓태번 레이아웃을 쓰지 않을 때)에서도 생기는 문제라 켰을 때만 고친다.
//   Char Switch: 최근 캐릭터 목록이 화면 오른쪽 밖으로 나가고, 바깥을 눌러도 닫히지 않는다
//     (실리태번이 <html>에 transform을 걸어 두어 목록 뒤의 화면 전체 덮개가 높이 0이 된다). → CSS로 고침
//   WorldInfo Info: 왼쪽 아래에 떠 있는 책 아이콘이 입력창 왼쪽 버튼을 덮는다.
//     → 입력창 왼쪽 버튼 묶음(☰, 요술봉) 끝으로 옮겨 다른 버튼과 나란히 둔다.
//       요소를 그대로 옮기므로 그 확장이 걸어 둔 클릭·오른쪽 클릭 동작은 그대로 남는다.
// 화면 폭이 1000px 이하일 때만 적용한다. 해당 확장이 없으면 아무것도 바뀌지 않는다.

import { registerFeature } from '../core/features.js';

const CLASS = 'tk-compat-mobile';
const mobile = window.matchMedia('(max-width: 1000px)');
let observer = null;

const book = () => document.querySelector('.stwii--trigger');
const row = () => document.getElementById('leftSendForm');

function place() {
    const el = book();
    const target = row();
    if (!el || !target) return;
    if (mobile.matches) {
        if (el.parentElement !== target) target.append(el);
    } else if (el.parentElement !== document.body) {
        document.body.append(el);
    }
}

function putBack() {
    const el = book();
    if (el && el.parentElement !== document.body) document.body.append(el);
}

registerFeature({
    id: 'compat.mobile',
    isActive: (get) => get('compat.mobile'),
    settings: [{
        key: 'compat.mobile', type: 'toggle', category: 'tools', group: '다른 확장', default: false,
        label: '모바일 화면 맞추기',
        desc: 'Char Switch의 최근 캐릭터 목록이 화면 밖으로 나가거나 닫히지 않는 것을 고치고, WorldInfo Info의 책 아이콘을 입력창 버튼 줄에 넣습니다. 화면 폭이 1000px 이하일 때만 적용되고, 해당 확장이 없으면 아무것도 바뀌지 않습니다.',
    }],
    enable() {
        document.body.classList.add(CLASS);
        // 책 아이콘은 그 확장이 body에 붙인다. 포켓태번보다 늦게 붙을 수 있어 body의 바로 아래만 지켜본다.
        observer = new MutationObserver(() => { if (book()?.parentElement === document.body && mobile.matches) place(); });
        observer.observe(document.body, { childList: true });
        mobile.addEventListener('change', place);
        place();
    },
    disable() {
        observer?.disconnect();
        observer = null;
        mobile.removeEventListener('change', place);
        putBack();
        document.body.classList.remove(CLASS);
    },
});
