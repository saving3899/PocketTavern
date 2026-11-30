// 브라우저 탭과 홈 화면 앱: 탭 제목, 탭 아이콘(파비콘), 앱 이름, 앱 아이콘.
//
// 실리태번이 <head>에 둔 것(<title>, 파비콘·앱 아이콘·매니페스트 링크)의 값만 바꾸고, 끄면 원래 값으로 되돌린다.
// 이미지는 설정에 넣지 않고 서버의 사용자 파일 폴더에 올린다. 설정에는 그 주소만 남는다.
// 홈 화면 앱 정보(매니페스트)도 파일이어야 브라우저가 앱으로 설치할 수 있으므로,
// 실리태번의 매니페스트를 바탕으로 이름과 아이콘만 바꾼 것을 올려 두고 링크가 그것을 가리키게 한다.

import { registerFeature } from '../core/features.js';
import { uploadFile, uploadText } from '../core/files.js';
import * as settings from '../core/settings.js';
import { ID, LOG } from '../core/meta.js';

const FILES = {
    favicon: `${ID}-favicon.png`,
    appLarge: `${ID}-app-512.png`,
    appSmall: `${ID}-app-192.png`,
    manifest: `${ID}-manifest.json`,
};
const MANIFEST_STATE = '_window.manifest'; // 마지막으로 올린 매니페스트: { path, version }

const stamp = () => Date.now().toString(36);
/** 같은 폴더에 있는 다른 파일의 주소 (?v=… 는 그대로 둔다) */
const sibling = (url, name) => url.replace(/[^/?]+(\?.*)?$/, (_, query = '') => name + query);
const canLoad = (src) => new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => resolve(true);
    probe.onerror = () => resolve(false);
    probe.src = src;
});

// ── 탭 제목 ──
// 다른 곳에서 제목을 바꾸면 그때만 다시 맞춘다. 끌 때는 그쪽이 마지막으로 정한 제목으로 돌아간다.
{
    let observer = null;
    let custom = '';
    let original = '';

    registerFeature({
        id: 'window.tabTitle',
        isActive: (get) => get('window.tabTitle').trim() !== '',
        settings: [{
            key: 'window.tabTitle', type: 'text', category: 'window', group: '브라우저 탭', default: '',
            label: '탭 제목', desc: '비우면 실리태번 기본 제목을 씁니다.', placeholder: 'SillyTavern',
        }],
        enable(get) {
            const title = document.querySelector('title');
            if (!title) return;
            custom = get('window.tabTitle').trim();
            original = document.title;
            observer = new MutationObserver(() => {
                if (document.title === custom) return;
                original = document.title;
                document.title = custom;
            });
            observer.observe(title, { childList: true, characterData: true, subtree: true });
            document.title = custom;
        },
        disable() {
            observer?.disconnect();
            observer = null;
            if (document.title === custom) document.title = original;
        },
        update(get) {
            custom = get('window.tabTitle').trim();
            document.title = custom;
        },
    });
}

// ── 탭 아이콘(파비콘) ──
{
    let saved = null;
    let turn = 0;
    const link = () => document.querySelector('link[rel="icon"]');

    async function apply(get) {
        const mine = ++turn;
        const src = get('window.favicon');
        // 파일이 사라졌으면(다른 서버에서 설정만 가져온 경우 등) 기본 아이콘을 그대로 둔다.
        if (!(await canLoad(src)) || mine !== turn) return;
        const el = link();
        el.setAttribute('type', 'image/png');
        el.setAttribute('href', src);
    }

    registerFeature({
        id: 'window.favicon',
        isActive: (get) => get('window.favicon') !== '',
        settings: [{
            key: 'window.favicon', type: 'image', category: 'window', group: '브라우저 탭', default: '',
            label: '탭 아이콘', desc: '브라우저 탭에 보이는 작은 그림(파비콘)입니다. 정사각형으로 잘라 씁니다.',
            fallback: 'favicon.ico',
            save: async (render) => `${await uploadFile(FILES.favicon, render(128))}?v=${stamp()}`,
        }],
        enable(get) {
            const el = link();
            if (!el) return;
            saved = { href: el.getAttribute('href'), type: el.getAttribute('type') };
            apply(get);
        },
        disable() {
            turn++;
            const el = link();
            if (!el || !saved) return;
            el.setAttribute('href', saved.href);
            if (saved.type === null) el.removeAttribute('type'); else el.setAttribute('type', saved.type);
            saved = null;
        },
        update: apply,
    });
}

// ── 홈 화면 앱: 이름과 아이콘 ──
{
    let saved = null; // 원래 값: { manifest, touch: [[요소, 주소], …] }
    let titleMeta = null;
    let timer = 0;
    let turn = 0;

    const manifestLink = () => document.querySelector('link[rel="manifest"]');
    const touchLinks = () => [...document.querySelectorAll('link[rel="apple-touch-icon"]')];
    const appName = (get) => (get('window.appNameSame') ? get('window.tabTitle') : get('window.appName')).trim();
    const isActive = (get) => appName(get) !== '' || get('window.appIcon') !== '';

    /** 실리태번의 매니페스트에서 이름과 아이콘만 바꾼 것. 다른 폴더에 두므로 상대 주소는 모두 풀어 쓴다. */
    async function buildManifest(name, icon) {
        const base = new URL(saved.manifest, document.baseURI);
        const response = await fetch(base);
        if (!response.ok) throw new Error(`manifest: ${response.status}`);
        const original = await response.json();
        const local = (src) => { const url = new URL(src, base); return url.pathname + url.search; };
        const manifest = {
            ...original,
            start_url: local(original.start_url ?? '.'),
            icons: (original.icons ?? []).map((entry) => ({ ...entry, src: local(entry.src) })),
        };
        if (original.scope) manifest.scope = local(original.scope);
        if (name) manifest.name = manifest.short_name = name;
        if (icon) {
            manifest.icons = [
                { src: sibling(icon, FILES.appSmall), sizes: '192x192', type: 'image/png' },
                { src: icon, sizes: '512x512', type: 'image/png' },
            ];
        }
        return JSON.stringify(manifest, null, 4);
    }

    const readText = (url) => fetch(url, { cache: 'no-store' }).then((response) => (response.ok ? response.text() : null), () => null);

    async function sync(name, icon) {
        const mine = ++turn;
        try {
            // 아이콘 파일이 사라졌으면(다른 서버에서 설정만 가져온 경우 등) 기본 아이콘을 그대로 둔다.
            if (icon && !(await canLoad(icon))) icon = '';
            if (mine !== turn) return;
            for (const [el, href] of saved.touch) el.setAttribute('href', icon ? sibling(icon, FILES.appSmall) : href);
            if (!name && !icon) {
                manifestLink()?.setAttribute('href', saved.manifest);
                return;
            }

            // 매니페스트는 올려 둔 것과 내용이 다를 때만 다시 올린다.
            const text = await buildManifest(name, icon);
            if (mine !== turn) return;
            let state = settings.get(MANIFEST_STATE);
            if (!state?.path || (await readText(state.path)) !== text) {
                state = { path: await uploadText(FILES.manifest, text), version: stamp() };
                settings.set(MANIFEST_STATE, state);
            }
            if (mine !== turn) return;
            manifestLink()?.setAttribute('href', `${state.path}?v=${state.version}`);
        } catch (error) {
            console.error(`${LOG} 앱 정보(매니페스트)`, error);
        }
    }

    function apply(get, key) {
        const name = appName(get);

        // iOS는 매니페스트의 이름 대신 이 값을 본다.
        if (name) {
            titleMeta ??= Object.assign(document.createElement('meta'), { name: 'apple-mobile-web-app-title' });
            titleMeta.content = name;
            if (!titleMeta.isConnected) document.head.append(titleMeta);
        } else {
            titleMeta?.remove();
        }

        // 이름을 치는 동안에는 기다렸다가 한 번만 올린다.
        clearTimeout(timer);
        const typing = key === 'window.appName' || key === 'window.tabTitle';
        timer = setTimeout(() => sync(name, get('window.appIcon')), typing ? 700 : 0);
    }

    registerFeature({
        id: 'window.app',
        isActive,
        watch: ['window.tabTitle'],
        settings: [
            {
                key: 'window.appName', type: 'text', category: 'window', group: '홈 화면 앱', default: '',
                groupDesc: '홈 화면에 추가(앱으로 설치)할 때 쓰입니다. 이미 설치한 앱은 다시 설치해야 바뀐 내용이 반영됩니다.',
                label: '앱 이름', desc: '비우면 실리태번 기본 이름을 씁니다.', placeholder: 'SillyTavern',
                disabledWhen: (get) => (get('window.appNameSame') ? '탭 제목을 그대로 쓰고 있어 따로 적을 수 없습니다.' : ''),
            },
            {
                key: 'window.appNameSame', type: 'toggle', category: 'window', group: '홈 화면 앱', default: false, sub: true,
                label: '탭 제목과 같게',
            },
            {
                key: 'window.appIcon', type: 'image', category: 'window', group: '홈 화면 앱', default: '',
                label: '앱 아이콘', desc: '홈 화면에 놓이는 아이콘입니다. 정사각형으로 잘라 씁니다.',
                fallback: 'img/apple-icon-144x144.png',
                save: async (render) => {
                    const large = await uploadFile(FILES.appLarge, render(512));
                    await uploadFile(FILES.appSmall, render(192));
                    return `${large}?v=${stamp()}`;
                },
            },
        ],
        enable(get) {
            saved = {
                manifest: manifestLink()?.getAttribute('href') ?? 'manifest.json',
                touch: touchLinks().map((el) => [el, el.getAttribute('href')]),
            };
            apply(get);
        },
        disable() {
            clearTimeout(timer);
            turn++;
            titleMeta?.remove();
            for (const [el, href] of saved.touch) el.setAttribute('href', href);
            manifestLink()?.setAttribute('href', saved.manifest);
            saved = null;
        },
        update: apply,
    });
}
