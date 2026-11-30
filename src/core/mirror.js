// 실리태번 버튼 옆에 포켓태번이 끼워 넣는 버튼(고정 항목, 삭제 버튼)이 이웃 버튼과 똑같이 보이게 한다.
// 테마나 다른 확장이 이웃 버튼에만 준 크기·여백·투명도가 있어도 맞도록, 화면에서 계산된 값을 그대로 옮긴다.

/** 요소의 계산된 스타일 중 props만 CSS 선언 문자열로 */
export function copyLook(from, props, important = false) {
    const look = getComputedStyle(from);
    return props.map((prop) => `${prop}: ${look.getPropertyValue(prop)}${important ? ' !important' : ''};`).join(' ');
}

/**
 * 모양이 바뀔 만한 때(사용자 테마, 글자 크기 배율, 포켓태번·실리태번의 body 클래스, 그 밖에 넘겨준 요소)마다
 * fn을 한 프레임에 한 번 부른다. 돌려주는 함수는 지켜보기를 멈춘다.
 */
// body 클래스 가운데 모양과 상관없이 잠깐 붙었다 떨어지는 상태 표시. 이것만 바뀐 것이면 다시 맞추지 않는다
// (패널을 열고 닫을 때마다, 끌 때마다 모양을 다시 재는 일을 줄인다).
const STATE_ONLY = new Set(['tk-band-filled', 'tk-left-open', 'tk-switching', 'tk-qr-dragging']);
const lookClasses = (value) => String(value ?? '').split(/\s+/).filter((name) => name && !STATE_ONLY.has(name)).sort().join(' ');

export function watchLook(fn, extra = []) {
    let queued = 0;
    const queue = () => { queued ||= requestAnimationFrame(() => { queued = 0; fn(); }); };
    const observer = new MutationObserver((records) => {
        const relevant = records.some((record) => record.target !== document.body || record.attributeName !== 'class'
            || lookClasses(record.oldValue) !== lookClasses(document.body.className));
        if (relevant) queue();
    });
    const custom = document.getElementById('custom-style');
    if (custom) observer.observe(custom, { childList: true, characterData: true, subtree: true });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    for (const [el, options] of extra) if (el) observer.observe(el, options);
    window.addEventListener('resize', queue);
    fn();
    return () => {
        observer.disconnect();
        window.removeEventListener('resize', queue);
        cancelAnimationFrame(queued);
    };
}
