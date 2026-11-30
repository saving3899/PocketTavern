// 설정 값으로 만든 CSS를 <style> 하나에 넣었다 뺀다.

export function styleSheet(id) {
    let el = null;
    return {
        set(css) {
            if (!css) return this.remove();
            if (!el) {
                el = document.createElement('style');
                el.id = id;
            }
            // 같은 내용을 다시 쓰면 브라우저가 화면 전체의 모양을 다시 계산한다. 바뀌었을 때만 쓴다.
            if (el.textContent !== css) el.textContent = css;
            if (!el.isConnected) document.head.append(el);
        },
        remove() {
            el?.remove();
            el = null;
        },
    };
}
