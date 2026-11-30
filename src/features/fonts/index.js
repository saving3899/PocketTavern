// 폰트: UI, 입력창, 채팅, 대사의 폰트·크기·굵기·행간과 "내 폰트".
//
// - UI는 실리태번의 기본 폰트 변수(--mainFontFamily, --mainFontSize)를 바꾼다.
//   실리태번이 그 변수로 계산하는 것들(아이콘 크기 등)이 함께 맞춰진다.
// - 입력창·채팅·대사는 비워 두면 위 단계를 따른다. 대부분은 CSS 상속으로 저절로 따라가고,
//   상속되지 않는 것(입력 칸의 굵기와 행간)만 직접 넘겨준다.
// - 표에서 고르면 바로 적용된다. 사용자가 직접 고른 값이므로 테마(Custom CSS)가 정한 폰트보다 앞선다(!important).

import { registerFeature } from '../../core/features.js';
import { styleSheet } from '../../core/style.js';
import { ALL_KEYS, BUILT_IN, cleanCustomFonts, fontRulesOnly, keyOf, MOBILE_QUERY, PC_KEYS, SPLIT_KEY } from './catalog.js';
import { buildFontList, buildFontTable } from './ui.js';
import { watchQuoteLines } from './quote-lines.js';

const sheet = styleSheet('tk-fonts');
const quote = (family) => JSON.stringify(family);

const read = (get, target, device) => ({
    family: get(keyOf(target, 'family', device)),
    size: get(keyOf(target, 'size', device)),
    weight: get(keyOf(target, 'weight', device)),
    lineHeight: get(keyOf(target, 'lineHeight', device)),
    letterSpacing: get(keyOf(target, 'letterSpacing', device)),
});

function declarations(values, fallback) {
    const lines = [];
    if (values.family) lines.push(`font-family: ${quote(values.family)}, ${fallback} !important;`);
    if (values.size) lines.push(`font-size: ${Number(values.size)}px !important;`);
    if (values.weight) lines.push(`font-weight: ${Number(values.weight)} !important;`);
    if (values.lineHeight) lines.push(`line-height: ${Number(values.lineHeight)} !important;`);
    if (values.letterSpacing !== '' && values.letterSpacing !== undefined) lines.push(`letter-spacing: ${Number(values.letterSpacing)}px !important;`);
    return lines;
}

// 안쪽 글(문단, 굵게 등)은 메시지 칸에서 폰트·행간·자간을 물려받게 한다. 테마가 안쪽 요소에 폰트를 직접 정해도
// 고른 값이 보이도록 같은 세기로 "물려받기"를 정한다. 크기와 굵기는 제목·굵은 글을 살리기 위해 건드리지 않는다.
function inheritLines(values) {
    const lines = [];
    if (values.family) lines.push('font-family: inherit !important;');
    if (values.lineHeight) lines.push('line-height: inherit !important;');
    if (values.letterSpacing !== '' && values.letterSpacing !== undefined) lines.push('letter-spacing: inherit !important;');
    return lines;
}

// 코드와 아이콘은 제 폰트를 써야 한다.
const KEEP_OWN = 'code, pre, pre *, kbd, samp, [class*="fa-"]';

const rule = (selector, lines) => (lines.length ? `${selector} {\n    ${lines.join('\n    ')}\n}` : '');

// 한 기기(PC 또는 모바일)의 글자 모양 규칙과 거기서 쓰는 폰트 이름
function rulesFor(get, device) {
    const ui = read(get, 'ui', device);
    const input = read(get, 'input', device);
    const chat = read(get, 'chat', device);
    const quoted = read(get, 'quote', device);
    const quotedHasAny = Object.values(quoted).some((value) => value !== '' && value !== undefined);
    const used = [ui.family, input.family, chat.family, quoted.family].filter(Boolean);

    const rootLines = [];
    if (ui.family) rootLines.push(`--mainFontFamily: ${quote(ui.family)}, "Noto Sans", sans-serif !important;`);
    if (ui.size) rootLines.push(`--mainFontSize: ${Number(ui.size)}px !important;`);

    const bodyLines = [];
    if (ui.weight) bodyLines.push(`font-weight: ${Number(ui.weight)} !important;`);
    if (ui.lineHeight) bodyLines.push(`line-height: ${Number(ui.lineHeight)} !important;`);
    if (ui.letterSpacing !== '' && ui.letterSpacing !== undefined) bodyLines.push(`letter-spacing: ${Number(ui.letterSpacing)}px !important;`);

    // 입력 칸은 굵기·행간·자간을 물려받지 않으므로, 비어 있으면 UI 값을 직접 넣는다.
    const pickSpacing = (own, parent) => (own !== '' && own !== undefined ? own : parent);
    const inputLines = declarations({ ...input, weight: input.weight || ui.weight, lineHeight: input.lineHeight || ui.lineHeight, letterSpacing: pickSpacing(input.letterSpacing, ui.letterSpacing) }, 'var(--mainFontFamily)');

    // 실리태번은 채팅 행간을 UI 글자 크기로 계산한다. 채팅 크기만 바꾸면 줄이 겹치므로 같은 식으로 다시 맞춘다.
    const chatLines = declarations(chat, 'var(--mainFontFamily)');
    if (chat.size && !chat.lineHeight) chatLines.push(`line-height: calc(${Number(chat.size)}px + 0.5rem) !important;`);

    const rules = [
        rule(':root', rootLines),
        rule('body', bodyLines),
        rule('#send_textarea', inputLines),
        rule('#chat .mes_text', chatLines),
        // 대사를 따로 정했으면 대사 안쪽은 대사 규칙이 맡는다.
        rule(`#chat .mes_text *:not(${KEEP_OWN}${quotedHasAny ? ', q, q *' : ''})`, inheritLines(chat)),
        rule('#chat .mes_text q', declarations(quoted, 'var(--mainFontFamily)')),
        // 대사만 있는 문단(quote-lines.js가 표시한다)은 문단의 줄 높이도 대사 행간으로. 그래야 채팅 행간보다 좁게도 된다.
        rule('#chat .mes_text :is(p, li).tk-quote-only', quoted.lineHeight ? [`line-height: ${Number(quoted.lineHeight)} !important;`] : []),
        rule(`#chat .mes_text q *:not(${KEEP_OWN})`, inheritLines(quoted)),
    ].filter(Boolean);
    return { rules, used };
}

export function buildCss(get) {
    const split = !!get(SPLIT_KEY);
    const pc = rulesFor(get, 'pc');
    const mobile = split ? rulesFor(get, 'mobile') : null;
    const custom = cleanCustomFonts(get('fonts.custom'));

    const used = new Set([...pc.used, ...(mobile?.used ?? [])]);
    const imports = [];
    const faces = BUILT_IN.filter((font) => font.css && used.has(font.family)).map((font) => font.css);
    for (const font of custom) {
        const rules = fontRulesOnly(font.css);
        imports.push(...rules.imports);
        faces.push(...rules.faces);
    }

    // 따로 정했으면 화면 폭에 따라 한쪽만 적용되게 묶는다.
    const wrap = (query, rules) => (rules.length ? `@media ${query} {\n${rules.join('\n\n')}\n}` : '');
    const body = split
        ? [wrap('not all and (max-width: 1000px)', pc.rules), wrap(MOBILE_QUERY, mobile.rules)]
        : pc.rules;
    return [...imports, ...faces, ...body].filter(Boolean).join('\n\n');
}

// 대사 행간을 정했을 때만(PC든 모바일이든) 대사만 있는 문단을 찾아 표시한다.
const quoteLineSet = (get) => [keyOf('quote', 'lineHeight'), ...(get(SPLIT_KEY) ? [keyOf('quote', 'lineHeight', 'mobile')] : [])]
    .some((key) => get(key) !== '' && get(key) !== undefined);

const apply = (get) => {
    sheet.set(buildCss(get));
    watchQuoteLines(quoteLineSet(get));
};

// 표의 칸을 하나라도 채웠거나 내 폰트가 있으면 켜진다. 전부 비우면(기본값으로) 원래 폰트로 돌아간다.
const hasAny = (get) => (get(SPLIT_KEY) ? ALL_KEYS : PC_KEYS).some((key) => get(key) !== '' && get(key) !== undefined) || cleanCustomFonts(get('fonts.custom')).length > 0;

registerFeature({
    id: 'fonts',
    isActive: hasAny,
    watch: [...ALL_KEYS, SPLIT_KEY, 'fonts.custom'],
    settings: [
        {
            type: 'custom', category: 'font', group: '폰트',
            keys: [SPLIT_KEY, ...ALL_KEYS], defaults: { [SPLIT_KEY]: false, ...Object.fromEntries(ALL_KEYS.map((key) => [key, ''])) },
            label: '글자 모양', bare: true,
            build: buildFontTable,
        },
        {
            type: 'custom', category: 'font', group: '내 폰트',
            keys: ['fonts.custom'], defaults: { 'fonts.custom': [] }, noReset: true,
            label: '추가한 폰트', desc: '여기에 추가한 폰트는 위 표의 폰트 목록에 나타납니다.',
            build: buildFontList,
        },
    ],
    enable: apply,
    update: apply,
    disable() {
        sheet.remove();
        watchQuoteLines(false);
    },
});
