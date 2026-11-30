// 실리태번 확장 설정 패널에 들어가는 포켓태번 항목.
// 어떤 메뉴 형태에서도 설정 창으로 들어갈 수 있는 고정 진입점이다.

import * as settings from '../core/settings.js';
import { openSettings } from './dialog.js';
import { ID, NAME } from '../core/meta.js';

const PANEL_ID = `${ID}-panel`;

export function mountPanel() {
    if (document.getElementById(PANEL_ID)) return;
    // 확장 패널의 맨 아래(외부 API 줄 다음)에 둔다. 다른 확장 항목들 사이에 끼면 불러온 순서에 따라 자리가 달라진다.
    // 그 자리를 찾지 못하면 확장 항목 목록의 끝에 둔다.
    const host = document.querySelector('#rm_extensions_block > .extensions_block') ?? document.getElementById('extensions_settings2');
    if (!host) return;

    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    // 접었다 펴는 틀 없이 버튼과 스위치만 한 줄에 바로 둔다.
    panel.className = 'tk-panel';
    panel.innerHTML = `
        <div class="menu_button menu_button_icon" data-tk="open">
            <i class="fa-solid fa-sliders"></i>
            <span data-tk="open-label"></span>
        </div>
        <label class="checkbox_label">
            <input type="checkbox" data-tk="paused">
            <span>모든 기능 잠시 끄기</span>
        </label>`;
    panel.querySelector('[data-tk="open-label"]').textContent = `${NAME} 설정 열기`;
    host.append(panel);

    panel.querySelector('[data-tk="open"]').addEventListener('click', openSettings);

    const paused = panel.querySelector('[data-tk="paused"]');
    paused.checked = settings.get('paused');
    paused.addEventListener('change', () => settings.set('paused', paused.checked));
    settings.onChange('paused', (value) => { paused.checked = value; });
}
