// 실리태번 상단 메뉴(드로어)와 요술봉 메뉴를 읽고 조작하는 도우미.
// 실리태번의 요소를 옮기거나 핸들러를 바꾸지 않는다. 여는 것도 닫는 것도 실리태번이 한다.

export const holder = () => document.getElementById('top-settings-holder');

/** 상단 메뉴의 드로어들. 화면에 놓인 순서대로. 포켓태번이 만든 요소는 뺀다. */
export function drawers() {
    return [...(holder()?.children ?? [])].filter((el) => el.classList.contains('drawer') && el.id && !el.classList.contains('tk-own'));
}

export function drawerToggle(drawer) {
    return drawer.querySelector(':scope > .drawer-toggle');
}

export function drawerIcon(drawer) {
    return drawer.querySelector(':scope > .drawer-toggle .drawer-icon');
}

/** 실리태번이 붙인 제목(언어 설정에 따라 번역됨). */
export function drawerLabel(drawer) {
    return drawerIcon(drawer)?.title || drawerToggle(drawer)?.title || drawer.id;
}

/** 아이콘 요소에서 Font Awesome 클래스만 골라낸다. */
export function iconClasses(el, fallback = 'fa-solid fa-circle') {
    const classes = [...(el?.classList ?? [])].filter((name) => name.startsWith('fa-') && name !== 'fa-fw');
    if (!classes.some((name) => name.startsWith('fa-') && !['fa-solid', 'fa-regular', 'fa-brands'].includes(name))) return fallback;
    if (!classes.some((name) => ['fa-solid', 'fa-regular', 'fa-brands'].includes(name))) classes.unshift('fa-solid');
    return classes.join(' ');
}

/**
 * 드로어를 연다(열려 있으면 닫는다). 사용자가 아이콘을 누른 것과 같다.
 * 아이콘을 누르는 이유: 실리태번은 아이콘을 누른 경우에만 "바깥 클릭"으로 보지 않는다.
 */
export function toggleDrawer(drawer) {
    (drawerIcon(drawer) ?? drawerToggle(drawer))?.click();
}

/** 고정(핀)하지 않은 채 열려 있는 드로어들. */
export function openDrawers() {
    return drawers().filter((drawer) => drawer.querySelector(':scope > .drawer-content.openDrawer:not(.pinnedOpen)'));
}

export function closeOpenDrawers() {
    for (const drawer of openDrawers()) toggleDrawer(drawer);
}

// ── 저장된 값 다듬기 ──
// 설정 파일을 가져오면 모양이 다른 값이 들어올 수 있다. 쓸 수 있는 것만 남긴다.

export function cleanIds(value) {
    return (Array.isArray(value) ? value : []).filter((entry) => typeof entry === 'string' && entry);
}

export function cleanPins(value) {
    return (Array.isArray(value) ? value : [])
        .filter((pin) => pin && typeof pin.key === 'string' && typeof pin.text === 'string')
        .map((pin) => ({ key: pin.key, text: pin.text, icon: /^[\w -]+$/.test(pin.icon ?? '') ? pin.icon : 'fa-solid fa-puzzle-piece' }));
}

// ── 요술봉 메뉴 ──

const normalize = (text) => text.replace(/\s+/g, ' ').trim();

/**
 * 메뉴를 열었을 때 그 항목이 실제로 나오는가. 메뉴는 평소 닫혀 있으므로 자리를 재지 않고,
 * 항목과 그 바깥 칸들(메뉴 자신은 빼고) 가운데 감춰 둔 것(display: none)이 있는지를 본다.
 * 테마나 그 확장이 감춰 둔 항목, 포켓태번이 숨긴 항목이 여기에 걸린다.
 */
export function shownInMenu(el, menu) {
    for (let node = el; node && node !== menu; node = node.parentElement) {
        if (getComputedStyle(node).display === 'none') return false;
    }
    return true;
}

export function wandItems() {
    const menu = document.getElementById('extensionsMenu');
    if (!menu) return [];
    return [...menu.querySelectorAll('.list-group-item')]
        .filter((el) => !el.closest('.tk-own'))
        .map((el) => {
            const text = normalize(el.textContent);
            return {
                el, text, key: el.id ? `id:${el.id}` : `text:${text}`, icon: iconClasses(el.querySelector('[class*="fa-"]'), 'fa-solid fa-puzzle-piece'),
                // 필요할 때만 잰다 (메뉴가 바뀔 때마다 불리는 곳에서는 쓰지 않는다)
                get shown() { return shownInMenu(el, menu); },
            };
        })
        .filter((item) => item.text);
}

export function findWandItem(key) {
    return wandItems().find((item) => item.key === key) ?? null;
}
