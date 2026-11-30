// 설정 저장소.
// 사용자가 바꾼 값만 저장하고, 나머지는 읽을 때 기본값으로 채운다.
// 기본값을 저장하지 않으므로 나중에 기본값을 바꿔도 손대지 않은 사용자에게 그대로 반영된다.
// '_'로 시작하는 키는 화면 상태(마지막으로 본 분류 등)용이며 초기화·내보내기 대상이 아니다.

import { ID } from './meta.js';

const KEY = ID;

const defaults = {};
const keyListeners = new Map();
const anyListeners = new Set();

function stored() {
    const { extensionSettings } = SillyTavern.getContext();
    extensionSettings[KEY] ??= {};
    return extensionSettings[KEY];
}

function save() {
    SillyTavern.getContext().saveSettingsDebounced();
}

function same(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

function notify(key) {
    for (const fn of keyListeners.get(key) ?? []) fn(get(key));
    for (const fn of anyListeners) fn(key);
}

const isInternal = (key) => key.startsWith('_');

/** 기능 모듈이 자기 설정의 기본값을 등록한다. */
export function registerDefaults(values) {
    Object.assign(defaults, structuredClone(values));
}

export function getDefault(key) {
    return structuredClone(defaults[key]);
}

export function get(key) {
    const data = stored();
    return structuredClone(Object.hasOwn(data, key) ? data[key] : defaults[key]);
}

/** 기본값과 다른 값이 저장돼 있는가. */
export function isChanged(key) {
    return Object.hasOwn(stored(), key);
}

export function set(key, value) {
    const data = stored();
    const before = get(key);
    if (same(value, defaults[key])) {
        delete data[key];
    } else {
        data[key] = structuredClone(value);
    }
    if (same(before, value)) return;
    save();
    notify(key);
}

export function reset(key) {
    set(key, getDefault(key));
}

/** 바뀐 설정을 전부 기본값으로 되돌린다. */
export function resetAll() {
    const data = stored();
    const keys = Object.keys(data).filter((key) => !isInternal(key));
    for (const key of keys) delete data[key];
    save();
    keys.forEach(notify);
}

/** 바뀐 설정만 담은 객체. */
export function exportData() {
    const data = stored();
    return structuredClone(Object.fromEntries(Object.entries(data).filter(([key]) => !isInternal(key))));
}

// 불러온 값이 그 설정에 들어갈 수 있는 모양인가.
// 기본값이 빈 글자인 설정은 글자와 숫자를 모두 받는다: 비워 두는 것이 기본인 숫자 칸(폰트 크기·행간·자간 등)은
// 기본값이 빈 글자이고 저장되는 값은 숫자다. 기본값과 종류가 같아야 한다고만 보면 그런 값이 불러올 때 버려진다.
function sameShape(expected, value) {
    if (value === null || value === undefined) return false;
    if (Array.isArray(expected)) return Array.isArray(value);
    if (expected !== null && typeof expected === 'object') return typeof value === 'object' && !Array.isArray(value);
    if (expected === '') return typeof value === 'string' || typeof value === 'number';
    // 기본값이 따로 없는 설정은 모양을 가릴 기준이 없으므로 그대로 받는다.
    if (expected === undefined || expected === null) return true;
    return typeof value === typeof expected;
}

/**
 * 내보낸 설정을 불러와 지금 설정을 대체한다.
 * 모르는 키와 형식이 다른 값은 버린다. 받아들인 항목 수를 돌려준다.
 */
export function importData(incoming) {
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return 0;
    const data = stored();
    const touched = new Set(Object.keys(data).filter((key) => !isInternal(key)));
    for (const key of touched) delete data[key];

    let accepted = 0;
    for (const [key, value] of Object.entries(incoming)) {
        if (isInternal(key) || !Object.hasOwn(defaults, key)) continue;
        if (!sameShape(defaults[key], value)) continue;
        if (!same(value, defaults[key])) data[key] = structuredClone(value);
        touched.add(key);
        accepted++;
    }
    save();
    touched.forEach(notify);
    return accepted;
}

/** 값이 바뀔 때 호출된다. 해제 함수를 돌려준다. */
export function onChange(key, fn) {
    if (!keyListeners.has(key)) keyListeners.set(key, new Set());
    keyListeners.get(key).add(fn);
    return () => keyListeners.get(key).delete(fn);
}

/** 어떤 설정이든 바뀌면 그 키와 함께 호출된다. 해제 함수를 돌려준다. */
export function onAny(fn) {
    anyListeners.add(fn);
    return () => anyListeners.delete(fn);
}
