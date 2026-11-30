// 고를 수 있는 폰트 목록과, 저장된 "내 폰트"를 다듬는 함수.

// 기본 제공 웹폰트. 골랐을 때만 @font-face를 넣는다.
// 프리텐다드는 포켓태번 화면이 이미 불러오므로 따로 넣을 것이 없다.
export const BUILT_IN = [
    { family: 'Pretendard Variable', name: '프리텐다드' },
    {
        family: 'Ridibatang', name: '리디바탕',
        css: '@font-face { font-family: "Ridibatang"; src: url("https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_twelve@1.0/RIDIBatang.woff") format("woff"); font-display: swap; }',
    },
    {
        family: 'InkLiquid', name: '잉크립퀴드',
        css: '@font-face { font-family: "InkLiquid"; src: url("https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_one@1.0/InkLipquid.woff") format("woff"); font-display: swap; }',
    },
    {
        family: 'ChosunIlboMyungjo', name: '조선일보명조',
        css: '@font-face { font-family: "ChosunIlboMyungjo"; src: url("https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_one@1.0/Chosunilbo_myungjo.woff") format("woff"); font-display: swap; }',
    },
];

// 기기에 설치돼 있으면 쓰이는 폰트
export const SYSTEM = ['Noto Sans', 'Arial', 'Helvetica', 'Georgia', 'Times New Roman'];

export const WEIGHTS = [
    ['100', '100 Thin'], ['200', '200 ExtraLight'], ['300', '300 Light'], ['400', '400 Regular'], ['500', '500 Medium'],
    ['600', '600 SemiBold'], ['700', '700 Bold'], ['800', '800 ExtraBold'], ['900', '900 Black'],
];

export const TARGETS = [
    { id: 'ui', label: 'UI', inherit: '기본' },
    { id: 'input', label: '입력창', inherit: 'UI대로' },
    { id: 'chat', label: '채팅', inherit: '기본' },
    { id: 'quote', label: '대사', inherit: '채팅대로' },
];

export const PROPS = ['family', 'size', 'weight', 'lineHeight', 'letterSpacing'];

// PC와 모바일을 따로 정할 수 있는 것은 크기·행간·자간뿐이다. 폰트와 굵기는 어디서나 같은 값을 쓴다.
// 따로 정할 때 모바일 값은 따로 둔다(fonts.m.…). 따로 정하지 않으면 PC 쪽 값을 어디서나 쓴다.
export const SPLIT_KEY = 'fonts.perDevice';
export const SPLIT_PROPS = ['size', 'lineHeight', 'letterSpacing'];
export const MOBILE_QUERY = '(max-width: 1000px)'; // 메뉴 형태와 같은 기준
export const keyOf = (target, prop, device = 'pc') => (device === 'mobile' && SPLIT_PROPS.includes(prop) ? `fonts.m.${target}.${prop}` : `fonts.${target}.${prop}`);
export const PC_KEYS = TARGETS.flatMap((target) => PROPS.map((prop) => keyOf(target.id, prop)));
export const MOBILE_KEYS = TARGETS.flatMap((target) => SPLIT_PROPS.map((prop) => keyOf(target.id, prop, 'mobile')));
export const ALL_KEYS = [...PC_KEYS, ...MOBILE_KEYS];

/**
 * 붙여 넣은 CSS에서 폰트를 불러오는 규칙만 남긴다: @import 줄과 @font-face 블록.
 * 다른 규칙은 버린다. 폰트 칸에 넣은 CSS가 화면의 다른 곳을 건드리지 못하게 하기 위해서다.
 */
export function fontRulesOnly(css) {
    const text = String(css ?? '');
    const imports = text.match(/@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;{}]*;/gi) ?? [];
    const faces = text.match(/@font-face\s*\{[^{}]*\}/gi) ?? [];
    return { imports, faces };
}

/** @font-face에 적힌 첫 font-family 이름. 없으면 빈 문자열. */
export function familyIn(css) {
    const face = fontRulesOnly(css).faces[0] ?? '';
    const match = face.match(/font-family\s*:\s*(?:"([^"]+)"|'([^']+)'|([^;}]+))/i);
    return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
}

const FORMATS = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' };

/** 주소가 폰트 파일이 아니라 폰트를 불러오는 CSS인가 (구글 폰트, 눈누의 CSS 주소 등) */
export const isCssUrl = (url) => /\.css(\?|#|$)/i.test(url) || /fonts\.googleapis\.com\/css/i.test(url);

/**
 * 주소 하나로 폰트를 불러오는 CSS를 만든다.
 * 폰트 파일 주소면 @font-face를(확장자로 형식을 적는다), CSS 주소면 @import를 만든다.
 */
export function faceFromUrl(family, url) {
    if (isCssUrl(url)) return `@import url(${JSON.stringify(url)});`;
    const ext = (url.split(/[?#]/)[0].match(/\.(woff2|woff|ttf|otf)$/i)?.[1] ?? '').toLowerCase();
    const format = FORMATS[ext] ? ` format(${JSON.stringify(FORMATS[ext])})` : '';
    return `@font-face { font-family: ${JSON.stringify(family)}; src: url(${JSON.stringify(url)})${format}; font-display: swap; }`;
}

/** 저장된 "내 폰트" 목록에서 쓸 수 있는 항목만 남긴다. */
export function cleanCustomFonts(value) {
    return (Array.isArray(value) ? value : [])
        .filter((font) => font && typeof font.name === 'string' && font.name.trim() && typeof font.css === 'string')
        .map((font) => {
            const name = font.name.trim();
            const url = typeof font.url === 'string' ? font.url.trim() : '';
            const family = (typeof font.family === 'string' && font.family.trim()) || familyIn(font.css) || name;
            // 주소로 추가한 폰트는 저장된 CSS 대신 주소에서 다시 만든다. 만드는 방식이 고쳐지면 예전에 추가한 폰트에도 바로 반영된다.
            return { name, family, url, css: url ? faceFromUrl(family, url) : font.css };
        });
}
