// 포켓태번 (Pocket Tavern) — 실리태번 꾸미기 확장
// 설치만 한 상태에서는 화면을 바꾸지 않는다. 모든 기능은 켰을 때만 적용된다.

import './src/features/layout/mode.js';
import './src/features/layout/icons.js';
import './src/features/layout/buttons.js';
import './src/features/layout/options.js';
import './src/features/layout/wand.js';
import './src/features/layout/behavior.js';
import './src/features/theme.js';
import './src/features/fonts/index.js';
import './src/features/chat.js';
import './src/features/chat-buttons.js';
import './src/features/chat-nav.js';
import './src/features/chat-qr.js';
import './src/features/window.js';
import './src/features/persona.js';
import './src/features/toast.js';
import './src/features/popup-tools.js';
import './src/features/compat.js';

import { warnIfOldExtension } from './src/core/conflict.js';
import { startFeatures } from './src/core/features.js';
import { mountPanel } from './src/ui/panel.js';

startFeatures();
mountPanel();
warnIfOldExtension();
