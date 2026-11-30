// 페르소나를 PNG 한 장으로 내보내고 불러온다.
//
// 아바타 PNG 안의 글 조각(tEXt, 이름 "stpersona")에 페르소나 정보를 base64로 넣는다.
// 예전 확장(깡갤 Custom Tavern)과 같은 자리·같은 형식이라 서로 내보낸 파일을 읽을 수 있다.
// 예전 파일에는 이름·칭호·설명만 있고, 지금은 설명 위치·깊이·역할·연결된 로어북 이름도 넣는다.
// 메뉴 항목은 페르소나 관리 창의 "More..." 드롭다운에 넣는다. 버튼 줄은 실리태번 그대로 둔다.

import { registerFeature } from '../core/features.js';
import { isPng, readTextChunk, writeTextChunk } from '../core/png.js';
import { LOG, NAME } from '../core/meta.js';

const KEYWORD = 'stpersona';
const panel = () => document.getElementById('PersonaManagement');
const personaModule = () => import('/scripts/personas.js');
const say = (kind, message) => globalThis.toastr?.[kind](message);

const toBase64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const fromBase64 = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)));

/** 실리태번은 아바타를 PNG로 저장하지만, 아닐 때를 대비해 PNG로 바꾼다. */
async function asPng(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (isPng(bytes)) return bytes;
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const converted = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return new Uint8Array(await converted.arrayBuffer());
}

function download(name, bytes) {
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function exportPersona() {
    try {
        const { user_avatar: avatar } = await personaModule();
        const { powerUserSettings } = SillyTavern.getContext();
        const name = powerUserSettings.personas?.[avatar];
        if (!avatar || !name) return say('warning', '내보낼 페르소나를 먼저 골라 주세요.');

        const response = await fetch(`User Avatars/${encodeURIComponent(avatar)}`, { cache: 'no-store' });
        if (!response.ok) return say('error', '페르소나의 아바타 그림을 가져오지 못했습니다.');
        const info = powerUserSettings.persona_descriptions?.[avatar] ?? {};
        const data = {
            name,
            additionalInfo: info.title ?? '', // 칭호. 예전 확장이 쓰던 이름을 그대로 둔다
            description: info.description ?? '',
            position: info.position,
            depth: info.depth,
            role: info.role,
            lorebook: info.lorebook ?? '',
            exportDate: new Date().toISOString(),
            version: '2.0',
        };
        const png = writeTextChunk(await asPng(await response.blob()), KEYWORD, toBase64(JSON.stringify(data)));
        download(`${name.replace(/[\\/:*?"<>|]/g, '_')}.png`, png);
        say('success', `"${name}" 페르소나를 내보냈습니다.`);
    } catch (error) {
        console.error(`${LOG} 페르소나 내보내기`, error);
        say('error', '페르소나를 내보내지 못했습니다.');
    }
}

function readPersona(bytes) {
    const text = readTextChunk(bytes, KEYWORD);
    if (text === null) return null;
    const data = JSON.parse(fromBase64(text));
    if (!data || typeof data.name !== 'string' || !data.name.trim()) throw new Error('no name');
    return data;
}

async function importPersona(file) {
    try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!isPng(bytes)) return say('error', `"${file.name}"은 PNG 파일이 아닙니다.`);
        let data;
        try {
            data = readPersona(bytes);
        } catch {
            return say('error', `"${file.name}"의 페르소나 정보를 읽지 못했습니다.`);
        }
        if (!data) return say('error', `"${file.name}"에는 페르소나 정보가 들어 있지 않습니다. ${NAME}에서 내보낸 PNG만 불러올 수 있습니다.`);

        const context = SillyTavern.getContext();
        const { initPersona, getUserAvatars, setUserAvatar, persona_description_positions: positions } = await personaModule();
        if (![initPersona, getUserAvatars, setUserAvatar].every((fn) => typeof fn === 'function')) throw new Error('persona functions not found');

        const name = data.name.trim();
        const form = new FormData();
        const avatar = `${Date.now()}-${name.replace(/[^a-zA-Z0-9]/g, '')}.png`;
        form.append('avatar', new File([bytes], avatar, { type: 'image/png' }));
        form.append('overwrite_name', avatar);
        const response = await fetch('/api/avatars/upload', {
            method: 'POST', headers: context.getRequestHeaders({ omitContentType: true }), cache: 'no-cache', body: form,
        });
        if (!response.ok) return say('error', '아바타 그림을 올리지 못했습니다. 페르소나는 만들어지지 않았습니다.');
        const id = (await response.json())?.path || avatar;

        // 파일에 없는 값(예전 파일)이나 맞지 않는 값은 넘기지 않아 실리태번 기본값이 쓰이게 한다.
        const options = {};
        if (Object.values(positions ?? {}).includes(data.position)) options.position = data.position;
        if (Number.isInteger(data.depth) && data.depth >= 0) options.depth = data.depth;
        if ([0, 1, 2].includes(data.role)) options.role = data.role;
        const lorebook = typeof data.lorebook === 'string' ? data.lorebook : '';
        const hasLorebook = lorebook !== '' && context.getWorldInfoNames().includes(lorebook);
        if (hasLorebook) options.lorebook = lorebook;

        await initPersona(id, name, String(data.description ?? ''), String(data.additionalInfo ?? data.title ?? ''), options);
        await getUserAvatars(true, id);
        await setUserAvatar(id);
        say('success', `"${name}" 페르소나를 불러왔습니다.`);
        if (lorebook && !hasLorebook) say('info', `연결돼 있던 로어북 "${lorebook}"은 이 실리태번에 없어서 연결하지 않았습니다.`);
    } catch (error) {
        console.error(`${LOG} 페르소나 불러오기`, error);
        say('error', '페르소나를 불러오지 못했습니다.');
    }
}

async function importAll(files) {
    for (const file of files) await importPersona(file);
}

// ── 메뉴 항목과 끌어다 놓기 ──

let nodes = [];
let dropTimer = 0;
let input = null;
const dropdown = () => document.getElementById('persona-management-dropdown');

// 실리태번은 드롭다운이 바뀌면 고른 항목의 id를 보고 일한 뒤 선택을 처음으로 되돌린다 (모르는 id는 무시).
// 그보다 먼저 고른 항목을 읽어야 하므로 감싼 요소에서 먼저(capture) 받는다.
// 파일 고르기 창은 사용자가 고른 그 순간에 열어야 브라우저가 허락하므로 기다리지 않고 바로 연다.
function onDropdownChange(event) {
    if (event.target !== dropdown()) return;
    const chosen = dropdown().selectedOptions[0]?.id;
    if (chosen === 'tk-persona-export') exportPersona();
    if (chosen === 'tk-persona-import') input.click();
}

const hasFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files');

// 끌고 있는 동안: 여기에 놓을 수 있다고 알리고, 실리태번의 캐릭터 불러오기로 넘어가지 않게 막는다.
function onDragOver(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    panel().classList.add('tk-persona-drop');
    clearTimeout(dropTimer);
    dropTimer = setTimeout(() => panel()?.classList.remove('tk-persona-drop'), 150);
}

function onDrop(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    clearTimeout(dropTimer);
    panel().classList.remove('tk-persona-drop');
    importAll([...event.dataTransfer.files]);
}

registerFeature({
    id: 'tools.persona',
    isActive: (get) => get('tools.personaPng'),
    settings: [{
        key: 'tools.personaPng', type: 'toggle', category: 'tools', group: '페르소나', default: false,
        label: 'PNG로 내보내기·불러오기',
        desc: '페르소나 관리 창의 "More..." 메뉴에 내보내기·불러오기를 넣습니다. 내보내면 이름, 칭호, 설명, 설명 위치, 연결된 로어북 이름이 아바타 PNG 한 장에 함께 담깁니다. 불러올 때는 메뉴에서 고르거나 PNG를 페르소나 관리 창에 끌어다 놓습니다.',
    }],
    enable() {
        const select = dropdown();
        if (!select || !panel()) return;
        input = Object.assign(document.createElement('input'), { id: 'tk-persona-file', type: 'file', accept: 'image/png', multiple: true, hidden: true });
        input.addEventListener('change', () => { importAll([...input.files]); input.value = ''; });
        const option = (id, text) => Object.assign(document.createElement('option'), { id, textContent: text });
        nodes = [option('tk-persona-export', 'PNG로 내보내기'), option('tk-persona-import', 'PNG 불러오기'), input];
        select.append(nodes[0], nodes[1]);
        panel().append(input);
        select.parentElement.addEventListener('change', onDropdownChange, true);
        panel().addEventListener('dragover', onDragOver);
        panel().addEventListener('drop', onDrop);
    },
    disable() {
        dropdown()?.parentElement.removeEventListener('change', onDropdownChange, true);
        for (const node of nodes) node.remove();
        nodes = [];
        input = null;
        clearTimeout(dropTimer);
        panel()?.removeEventListener('dragover', onDragOver);
        panel()?.removeEventListener('drop', onDrop);
        panel()?.classList.remove('tk-persona-drop');
    },
});
