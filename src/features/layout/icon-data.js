// 메뉴 버튼 아이콘: 아이콘 팩과, 버튼마다 따로 정한 아이콘(Font Awesome 아이콘 또는 올린 그림).
// 팩은 아이콘 이름으로 적는다. 화면에 쓸 글리프는 그 이름의 아이콘을 잠깐 만들어 브라우저에게 물어본다
// (코드표를 따로 들고 있지 않으므로 팩을 늘릴 때 이름만 적으면 된다).

// 실리태번 기본 메뉴 버튼. 팩의 아이콘은 이 순서대로 대응한다.
export const SLOTS = [
    'ai-config-button', 'sys-settings-button', 'advanced-formatting-button', 'WI-SP-button', 'user-settings-button',
    'backgrounds-button', 'extensions-settings-button', 'persona-management-button', 'rightNavHolder',
];

export const PACKS = {
    dessert: {
        name: '디저트',
        icons: ['fa-cookie-bite', 'fa-ice-cream', 'fa-cake-candles', 'fa-candy-cane', 'fa-cookie', 'fa-mug-hot', 'fa-gift', 'fa-lemon', 'fa-apple-whole'],
        extra: { table_database_settings_drawer: 'fa-cheese' },
    },
    space: {
        name: '우주',
        icons: ['fa-rocket', 'fa-satellite-dish', 'fa-meteor', 'fa-earth-asia', 'fa-sun', 'fa-moon', 'fa-star', 'fa-user-astronaut', 'fa-shuttle-space'],
    },
    forest: {
        name: '숲',
        icons: ['fa-seedling', 'fa-droplet', 'fa-feather', 'fa-tree', 'fa-paw', 'fa-mountain-sun', 'fa-leaf', 'fa-dove', 'fa-frog'],
    },
    quest: {
        name: '모험',
        icons: ['fa-gamepad', 'fa-bolt', 'fa-scroll', 'fa-dungeon', 'fa-shield-halved', 'fa-map', 'fa-puzzle-piece', 'fa-hat-wizard', 'fa-dragon'],
    },
    ocean: {
        name: '바다',
        icons: ['fa-compass', 'fa-anchor', 'fa-water', 'fa-ship', 'fa-life-ring', 'fa-umbrella-beach', 'fa-fish', 'fa-otter', 'fa-sailboat'],
    },
};

const FA_CLASS = /^fa-[a-z0-9-]+$/;

/** 저장된 "메뉴별 아이콘"에서 쓸 수 있는 것만 남긴다: { 버튼 id: { fa: 'fa-solid fa-…' } | { image: 주소 } } */
export function cleanIcons(value) {
    const out = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
    for (const [id, entry] of Object.entries(value)) {
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.image === 'string' && /^[^"'()\\\s]+$/.test(entry.image)) out[id] = { image: entry.image };
        else if (typeof entry.fa === 'string' && entry.fa.split(' ').every((name) => FA_CLASS.test(name))) out[id] = { fa: entry.fa };
    }
    return out;
}

/** 팩이 이 버튼에 주는 아이콘 클래스. 없으면 null. */
export function packIcon(packId, drawerId) {
    const pack = PACKS[packId];
    if (!pack) return null;
    const name = pack.icons[SLOTS.indexOf(drawerId)] ?? pack.extra?.[drawerId];
    return name ? `fa-solid ${name}` : null;
}

/** 이 버튼에 지금 적용되는 것: { image } | { fa } | null(원래 아이콘). 따로 정한 것이 팩보다 앞선다. */
export function iconChoice(get, drawerId) {
    const own = cleanIcons(get('layout.icons'))[drawerId];
    if (own) return own;
    const fa = packIcon(get('layout.iconPack'), drawerId);
    return fa ? { fa } : null;
}

// ── 글리프 알아내기 ──

const glyphs = new Map();

/** 아이콘 클래스의 글리프: { content, family, weight }. 그런 아이콘이 없으면 null. */
export function glyphOf(classes) {
    if (glyphs.has(classes)) return glyphs.get(classes);
    const probe = document.createElement('i');
    probe.className = classes;
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;';
    document.body.append(probe);
    const before = getComputedStyle(probe, '::before');
    const content = before.content;
    const found = content && content !== 'none' && content !== 'normal' && content !== '""';
    const glyph = found ? { content, family: getComputedStyle(probe).fontFamily, weight: getComputedStyle(probe).fontWeight } : null;
    probe.remove();
    glyphs.set(classes, glyph);
    return glyph;
}
