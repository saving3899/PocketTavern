// 기능 등록과 켜기/끄기.
//
// 기능 모듈은 아래 모양의 객체를 registerFeature()에 넘긴다.
//   id        고유 이름
//   settings  설정 항목 선언 (설정 창이 이 선언으로 화면을 만든다)
//   isActive  (get) => boolean. 생략하면 항상 켜짐
//   enable    (get) => void. 켜질 때 한 번
//   disable   () => void. enable이 한 일을 전부 되돌린다
//   update    (get, key) => void. 켜진 채로 자기 설정이 바뀌었을 때. 생략하면 껐다 켠다
//   watch     settings에 선언하지 않았지만 따라가야 하는 설정 키 목록
//
// 설정 항목 선언:
//   key, type, category, group, label, desc, default
//   keys, defaults  한 항목이 여러 키를 다룰 때 (type: 'custom')
//   options       seg/select용 [값, 이름] 목록
//   sub           상위 항목에 딸린 항목 (들여쓰기)
//   when          (get) => boolean. 보일 조건
//   disabledWhen  (get) => 이유 문자열 | ''. 못 쓰는 조건과 그 이유

import * as settings from './settings.js';
import { LOG } from './meta.js';

const PAUSED = 'paused';
const features = [];

settings.registerDefaults({ [PAUSED]: false });

export function registerFeature(feature) {
    const items = feature.settings ?? [];
    for (const item of items) {
        if (item.key) settings.registerDefaults({ [item.key]: item.default });
        if (item.defaults) settings.registerDefaults(item.defaults);
    }
    const keys = new Set([...items.flatMap((item) => item.keys ?? (item.key ? [item.key] : [])), ...(feature.watch ?? [])]);
    features.push({ ...feature, keys, on: false });
}

/** 등록된 모든 설정 항목. 등록 순서를 유지한다. */
export function schema() {
    return features.flatMap((feature) => feature.settings ?? []);
}

function sync(feature, changedKey) {
    const want = !settings.get(PAUSED) && (feature.isActive ? !!feature.isActive(settings.get) : true);
    try {
        if (want && !feature.on) {
            feature.enable?.(settings.get);
            feature.on = true;
        } else if (!want && feature.on) {
            feature.disable?.();
            feature.on = false;
        } else if (want && feature.on && changedKey && changedKey !== PAUSED) {
            if (feature.update) {
                feature.update(settings.get, changedKey);
            } else {
                feature.disable?.();
                feature.enable?.(settings.get);
            }
        }
    } catch (error) {
        console.error(`${LOG} ${feature.id}`, error);
    }
}

export function startFeatures() {
    for (const feature of features) sync(feature);
    settings.onAny((key) => {
        for (const feature of features) {
            if (key === PAUSED || feature.keys.has(key)) sync(feature, key);
        }
    });
}

/** body 클래스 하나를 붙였다 떼는 것이 전부인 기능. */
export function classFeature({ id, settings: items, className, isActive, watch }) {
    return {
        id,
        settings: items,
        isActive,
        watch,
        enable: () => document.body.classList.add(className),
        disable: () => document.body.classList.remove(className),
        update: () => {},
    };
}
