// 테마 모드, 강조 색, 기본 테마 다듬기, 메뉴·팝업 색.

import { classFeature, registerFeature } from '../core/features.js';
import { insertBeforeUserCss } from '../core/st-theme.js';
import { LOG, NAME } from '../core/meta.js';

const MODES = ['auto', 'light', 'dark'];

// 강조 색 위에 올릴 글자색을 밝기로 고른다 (WCAG 상대 휘도).
function onAccent(hex) {
    const [r, g, b] = [1, 3, 5].map((index) => {
        const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    // 흰 글자와 어두운 글자 중 대비가 더 큰 쪽을 고른다.
    const dark = 0.0137; // #1f1f1e의 밝기
    return (luminance + 0.05) / (dark + 0.05) > 1.05 / (luminance + 0.05) ? '#1f1f1e' : '#ffffff';
}

function apply(get) {
    const mode = get('theme.mode');
    for (const name of MODES) document.body.classList.toggle(`tk-theme-${name}`, name === mode);
    const accent = get('theme.accent');
    document.documentElement.style.setProperty('--tk-accent', accent);
    document.documentElement.style.setProperty('--tk-on-accent', onAccent(accent));
}

registerFeature({
    id: 'theme',
    settings: [
        {
            key: 'theme.mode', type: 'seg', category: 'theme', group: '색', default: 'auto',
            label: '테마 모드', desc: '적응형은 실리태번 테마의 색을 그대로 따릅니다.',
            options: [['auto', '적응형'], ['light', '라이트'], ['dark', '다크']],
        },
        {
            key: 'theme.accent', type: 'color', category: 'theme', group: '색', default: '#96b191',
            label: '강조 색', desc: '켜진 토글, 선택된 항목, 포커스 테두리에 쓰입니다.',
        },
    ],
    enable: apply,
    update: apply,
    disable() {
        for (const name of MODES) document.body.classList.remove(`tk-theme-${name}`);
        document.documentElement.style.removeProperty('--tk-accent');
        document.documentElement.style.removeProperty('--tk-on-accent');
    },
});

// 기본 테마 다듬기: styles/polish.css를 사용자 Custom CSS보다 앞에 넣는다.
// 그 파일의 규칙은 실리태번의 기본값만 이기고 사용자 테마에는 진다.
{
    let remove = null;
    let wanted = false;
    let cssText = null;

    const load = async () => {
        cssText ??= await fetch(new URL('../../styles/polish.css', import.meta.url)).then((response) => {
            if (!response.ok) throw new Error(`polish.css ${response.status}`);
            return response.text();
        });
        return cssText;
    };

    registerFeature({
        id: 'theme.polish',
        isActive: (get) => get('theme.polish'),
        settings: [{
            key: 'theme.polish', type: 'toggle', category: 'theme', group: '실리태번 다듬기', default: false,
            label: '기본 테마 다듬기',
            desc: '실리태번 기본 화면의 거슬리는 부분을 한 번에 다듬습니다. 지금은 메뉴의 그림자·좁은 항목·흐린 글자, 어두운 테마에서 안 보이는 테두리를 고칩니다. 사용자 테마(Custom CSS)가 같은 곳을 정했으면 그쪽을 따릅니다.',
        }],
        enable() {
            wanted = true;
            load().then((text) => {
                if (!wanted || remove) return;
                const style = document.createElement('style');
                style.id = 'tk-polish';
                style.textContent = text;
                remove = insertBeforeUserCss(style);
            }).catch((error) => {
                cssText = null;
                console.error(`${LOG} 기본 테마 다듬기를 불러오지 못했습니다.`, error);
                toastr.error('다듬기 파일을 불러오지 못했습니다. 확장 파일이 온전한지 확인해 주세요.', NAME);
            });
        },
        disable() {
            wanted = false;
            remove?.();
            remove = null;
        },
        update() {},
    });
}

registerFeature(classFeature({
    id: 'theme.skin',
    className: 'tk-skin',
    isActive: (get) => get('theme.skin') && get('theme.mode') !== 'auto',
    watch: ['theme.mode'],
    settings: [{
        key: 'theme.skin', type: 'toggle', category: 'theme', group: '실리태번 다듬기', default: false,
        label: '메뉴·팝업에 테마 색 입히기', desc: '요술봉 메뉴, 옵션 메뉴, 대화상자를 위에서 고른 라이트·다크 색으로 바꿉니다.',
        disabledWhen: (get) => (get('theme.mode') === 'auto' ? '테마 모드가 적응형이면 실리태번 테마 색을 그대로 쓰므로 바꿀 것이 없습니다.' : ''),
    }],
}));

// 설정 창의 안내 글. 기능은 없다.
// Custom CSS에서 쓸 수 있는 body 클래스. 지금 붙어 있는 것에는 표시를 한다.
// 잠깐 붙었다 떨어지는 것(형태를 바꾸는 순간, 끌고 있는 동안)은 넣지 않는다.
const BODY_CLASSES = [
    ['tk-theme-auto', '테마 모드: 적응형'],
    ['tk-theme-light', '테마 모드: 라이트'],
    ['tk-theme-dark', '테마 모드: 다크'],
    ['tk-skin', '메뉴·팝업에 테마 색 입히기를 켬'],
    ['tk-layout-sidebar', '메뉴 형태: PC 사이드바'],
    ['tk-layout-hamburger', '메뉴 형태: 햄버거 (PC·모바일)'],
    ['tk-layout-overlay', '메뉴 형태: 모바일 사이드바'],
    ['tk-rail-expanded', '사이드바가 펼쳐져 있음'],
    ['tk-left-open', 'PC 사이드바에서 왼쪽 패널(프리셋)이 열려 있음'],
    ['tk-band-filled', '햄버거·모바일 사이드바에서 패널이 열려 위쪽 버튼 줄이 채워져 있음'],
    ['tk-input-rows', '입력창 버튼을 입력 칸 아래 줄로'],
    ['tk-input-tidy', '입력창 간격 다듬기 (Custom CSS가 비어 있을 때만 붙음)'],
    ['tk-qr-scroll', '빠른 답장 바: 좌우 스크롤'],
    ['tk-qr-rows', '빠른 답장 바: 상하'],
    ['tk-compat-mobile', '다른 확장 › 모바일 화면 맞추기를 켬'],
];

function buildClassNote() {
    const rows = BODY_CLASSES.map(([name, meaning]) => {
        const on = document.createElement('span');
        on.className = 'tk-class-on';
        on.textContent = '적용 중';
        const code = document.createElement('code');
        code.textContent = `body.${name}`;
        const text = document.createElement('span');
        text.className = 'tk-class-text';
        text.textContent = meaning;
        const row = document.createElement('div');
        row.className = 'tk-class-row';
        row.append(code, text, on);
        return { name, row, on };
    });
    const el = document.createElement('div');
    el.className = 'tk-note tk-class-list';
    el.append(...rows.map((entry) => entry.row));

    const refresh = () => {
        for (const entry of rows) {
            const active = document.body.classList.contains(entry.name);
            // 표시는 칸을 차지한 채로 감춘다(없애면 줄마다 칸 수가 달라져 표가 어긋난다).
            entry.row.classList.toggle('tk-on', active);
            entry.on.setAttribute('aria-hidden', String(!active));
        }
    };
    // 설정 창을 열어 둔 채로 상태가 바뀌어도(패널을 열거나 화면 폭이 바뀌는 등) 따라간다. 창을 닫으면 그만 본다.
    const observer = new MutationObserver(() => {
        if (el.isConnected) refresh(); else observer.disconnect();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    refresh();
    return { el, refresh };
}

registerFeature({
    id: 'theme.note',
    settings: [{
        type: 'note', category: 'theme', group: '직접 꾸미기',
        groupDesc: 'Custom CSS에서 아래 클래스로 지금 상태(테마 모드, 메뉴 형태, 켜 둔 기능)에 따라 다른 스타일을 줄 수 있습니다. 지금 화면에 붙어 있는 클래스에는 "적용 중"이 표시됩니다. 메뉴 형태가 상단바일 때는 tk-layout-… 클래스가 붙지 않습니다.',
        build: buildClassNote,
    }],
});
