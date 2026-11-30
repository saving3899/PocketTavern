// 메뉴 버튼 숨기기. (아이콘 바꾸기는 icons.js)

import { registerFeature } from '../../core/features.js';
import { styleSheet } from '../../core/style.js';
import { cleanIds, drawerLabel, drawers } from './dom.js';
import { refreshMenu } from './mode.js';

// 숨긴 버튼: 메뉴에서 버튼 자리째 뺀다.
// 버튼 칸(.drawer)은 display: contents로 상자만 없애고, 패널(.drawer-content)은 남겨 다른 경로로는 열 수 있게 한다.
// 패널은 원래 메뉴 전체를 기준으로 놓이므로 칸의 상자가 없어져도 자리가 바뀌지 않는다.
{
    const sheet = styleSheet('tk-hidden-buttons');
    const apply = (get) => {
        const ids = cleanIds(get('layout.hiddenButtons'));
        sheet.set(ids.map((id) => {
            const drawer = `#top-settings-holder > #${CSS.escape(id)}`;
            return `${drawer} { display: contents !important; }\n${drawer} > .drawer-toggle { display: none !important; }`;
        }).join('\n'));
        refreshMenu();
    };

    registerFeature({
        id: 'layout.hiddenButtons',
        isActive: (get) => get('layout.hiddenButtons').length > 0,
        settings: [{
            key: 'layout.hiddenButtons', type: 'checklist', category: 'menu', group: '표시할 버튼', default: [], invert: true,
            label: '메뉴 버튼', desc: '체크를 끄면 그 버튼이 메뉴에서 빠지고, 남은 버튼이 빈자리 없이 붙습니다.',
            options: () => drawers().map((drawer) => [drawer.id, drawerLabel(drawer)]),
            empty: '상단 메뉴를 찾지 못했습니다.',
        }],
        enable: apply,
        update: apply,
        disable() {
            sheet.remove();
            refreshMenu();
        },
    });
}
