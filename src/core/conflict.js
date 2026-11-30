// 예전 확장(깡갤 Custom Tavern, ST-CustomTheme)이 함께 켜져 있으면 한 번 알린다.
// 두 확장이 같은 곳(상단바, 입력창, 알림, 페르소나 버튼)을 바꿔 화면이 꼬이기 때문이다.
// 예전 확장은 꺼도 설정 값이 남으므로, 실제로 돌고 있을 때만 생기는 흔적으로 판단한다.

import { NAME } from './meta.js';

const OLD_NAME = '깡갤 Custom Tavern';
const WAIT_MS = 2000; // 예전 확장은 일부 파일을 늦게 불러오므로 화면이 준비된 뒤 조금 기다렸다 본다

export function oldExtensionRunning() {
    return !!(globalThis.STToastEnhancer
        || globalThis.STPersonaExport
        || document.body.classList.contains('st-custom-theme-active')
        || document.getElementById('st-custom-sidebar'));
}

export function warnIfOldExtension() {
    const { eventSource, eventTypes } = SillyTavern.getContext();
    // APP_READY는 이미 지나갔어도 바로 불러 준다.
    eventSource.once(eventTypes.APP_READY, () => setTimeout(() => {
        if (!oldExtensionRunning()) return;
        globalThis.toastr?.warning(
            `예전 확장 "${OLD_NAME}"이 함께 켜져 있습니다. 두 확장이 같은 곳을 바꿔 화면이 꼬일 수 있으니, 확장 관리에서 "${OLD_NAME}"을 꺼 주세요.`,
            NAME,
            { timeOut: 0, extendedTimeOut: 0, closeButton: true },
        );
    }, WAIT_MS));
}
