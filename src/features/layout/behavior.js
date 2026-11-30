// 패널 닫힘 동작.
// 실리태번의 이벤트를 막지 않는다. 대신 실리태번이 확인하는 그 순간에만
// 열린 패널에 실리태번 자신의 고정 표시(pinnedOpen)를 붙였다가 바로 뗀다.

import { registerFeature } from '../../core/features.js';

function pinOpenPanels(except = null) {
    const pinned = [];
    for (const content of document.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen)')) {
        if (except && except.contains(content)) continue;
        content.classList.add('pinnedOpen');
        pinned.push([content, 'pinnedOpen']);
        const iconEl = content.parentElement?.querySelector(':scope > .drawer-toggle .drawer-icon.openIcon:not(.drawerPinnedOpen)');
        if (iconEl) {
            iconEl.classList.add('drawerPinnedOpen');
            pinned.push([iconEl, 'drawerPinnedOpen']);
        }
    }
    if (pinned.length) setTimeout(() => { for (const [el, name] of pinned) el.classList.remove(name); }, 0);
}

// 바깥을 눌러도 닫지 않기: 실리태번은 누르는 순간(mousedown, touchstart) 바깥이면 닫는다.
{
    const onPress = (event) => {
        if (event.target.closest?.('.drawer-toggle, .drawer-icon')) return;
        pinOpenPanels();
    };

    registerFeature({
        id: 'layout.keepOpen',
        isActive: (get) => get('layout.keepOpen'),
        settings: [{
            key: 'layout.keepOpen', type: 'toggle', category: 'menu', group: '동작', default: false,
            label: '바깥을 눌러도 메뉴를 닫지 않기', desc: '열린 패널은 아이콘이나 닫기 버튼으로만 닫힙니다.',
        }],
        enable() {
            window.addEventListener('mousedown', onPress, true);
            window.addEventListener('touchstart', onPress, { capture: true, passive: true });
        },
        disable() {
            window.removeEventListener('mousedown', onPress, true);
            window.removeEventListener('touchstart', onPress, { capture: true });
        },
    });
}

// 옆 패널을 열 때 다른 패널 유지: 실리태번은 아이콘을 누르면 다른 패널을 닫고 연다.
{
    const SIDE = '#ai-config-button > .drawer-toggle, #rightNavHolder > .drawer-toggle';
    const onClick = (event) => {
        const toggle = event.target.closest?.(SIDE);
        if (toggle) pinOpenPanels(toggle.parentElement);
    };

    registerFeature({
        id: 'layout.keepSide',
        isActive: (get) => get('layout.keepSide'),
        settings: [{
            key: 'layout.keepSide', type: 'toggle', category: 'menu', group: '동작', default: false,
            label: '옆 패널을 열 때 다른 패널 유지', desc: '프리셋이나 캐릭터 패널을 열어도 이미 열린 패널이 닫히지 않습니다.',
        }],
        enable() { window.addEventListener('click', onClick, true); },
        disable() { window.removeEventListener('click', onClick, true); },
    });
}
