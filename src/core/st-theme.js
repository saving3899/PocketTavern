// 실리태번에 들어 있는 테마를 그대로 쓰는 중인지 알아낸다.
// 기준은 Custom CSS다. 실리태번에 들어 있는 테마는 모두 Custom CSS가 비어 있고,
// 사용자 테마는 Custom CSS(직접 붙여 넣었든 테마 파일에 담겼든)로 들어온다.
// 실리태번은 Custom CSS를 <style id="custom-style">에 넣는다.

const USER_CSS_ID = 'custom-style';

/**
 * <style>을 사용자의 Custom CSS보다 앞에 둔다. 같은 우선순위라면 뒤에 오는 사용자 테마가 이긴다.
 * 실리태번이 Custom CSS 요소를 나중에 만들어도 자리를 다시 잡는다. 돌려주는 함수는 요소를 빼고 감시를 멈춘다.
 */
export function insertBeforeUserCss(style) {
    const place = () => {
        const userCss = document.getElementById(USER_CSS_ID);
        if (userCss) {
            if (userCss.previousElementSibling !== style) userCss.before(style);
        } else if (!style.isConnected) {
            document.head.append(style);
        }
    };
    const observer = new MutationObserver(place);
    observer.observe(document.head, { childList: true });
    place();
    return () => {
        observer.disconnect();
        style.remove();
    };
}

export function usesBuiltInTheme() {
    return !(document.getElementById(USER_CSS_ID)?.textContent ?? '').trim();
}

/** 상태가 바뀔 때마다 fn(지금 값)을 부른다. 처음 한 번은 바로 부른다. 돌려주는 함수는 감시를 멈춘다. */
export function watchBuiltInTheme(fn) {
    let last = null;
    const check = () => {
        const now = usesBuiltInTheme();
        if (now !== last) {
            last = now;
            fn(now);
        }
    };
    // <head> 전체가 아니라 Custom CSS 요소 하나의 내용만 지켜본다. 다른 확장이 자기 <style>을 자주 고쳐 써도 불리지 않는다.
    // 그 요소가 나중에 생기거나 바뀔 수 있으므로 <head>의 자식 목록(안쪽은 아님)도 본다.
    const content = new MutationObserver(check);
    let watched = null;
    const follow = () => {
        const userCss = document.getElementById(USER_CSS_ID);
        if (userCss === watched) return;
        content.disconnect();
        watched = userCss;
        if (userCss) content.observe(userCss, { childList: true, characterData: true, subtree: true });
        check();
    };
    const list = new MutationObserver(follow);
    list.observe(document.head, { childList: true });
    follow();
    check();
    return () => {
        content.disconnect();
        list.disconnect();
    };
}
