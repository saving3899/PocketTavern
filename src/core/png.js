// PNG 파일 안의 글 조각(tEXt chunk)을 읽고 쓴다.
// PNG는 8바이트 서명 뒤에 [길이 4][종류 4][내용][CRC 4] 조각이 이어지는 구조다.

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const latin1 = new TextDecoder('latin1');

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    return value;
});

function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

export const isPng = (bytes) => bytes.length > 8 && SIGNATURE.every((byte, index) => bytes[index] === byte);

/** 조각을 차례로 돌려준다: { type, start(조각의 처음), data } */
function* chunks(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 8;
    while (offset + 12 <= bytes.length) {
        const length = view.getUint32(offset);
        const type = latin1.decode(bytes.subarray(offset + 4, offset + 8));
        yield { type, start: offset, end: offset + 12 + length, data: bytes.subarray(offset + 8, offset + 8 + length) };
        if (type === 'IEND') return;
        offset += 12 + length;
    }
}

const keywordOf = (data) => latin1.decode(data.subarray(0, Math.max(0, data.indexOf(0))));

/** 이름이 keyword인 글 조각의 내용. 없으면 null. */
export function readTextChunk(bytes, keyword) {
    if (!isPng(bytes)) return null;
    for (const chunk of chunks(bytes)) {
        if (chunk.type === 'tEXt' && keywordOf(chunk.data) === keyword) return latin1.decode(chunk.data.subarray(chunk.data.indexOf(0) + 1));
    }
    return null;
}

/**
 * 이름이 keyword인 글 조각을 넣은 새 PNG. 같은 이름의 조각이 이미 있으면 바꿔 넣는다.
 * text는 영문·숫자 같은 1바이트 글자만 쓸 수 있다 (다른 글자는 base64로 바꿔서 넘길 것).
 */
export function writeTextChunk(bytes, keyword, text) {
    if (!isPng(bytes)) throw new Error('not a png');
    const body = Uint8Array.from(`tEXt${keyword}\0${text}`, (char) => char.charCodeAt(0));
    const chunk = new Uint8Array(body.length + 8);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, body.length - 4);
    chunk.set(body, 4);
    view.setUint32(body.length + 4, crc32(body));

    const parts = [bytes.subarray(0, 8)];
    let ended = false;
    for (const part of chunks(bytes)) {
        if (part.type === 'tEXt' && keywordOf(part.data) === keyword) continue;
        if (part.type === 'IEND') { parts.push(chunk); ended = true; }
        parts.push(bytes.subarray(part.start, part.end));
    }
    if (!ended) throw new Error('png has no end');
    return join(parts);
}

function join(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) { out.set(part, offset); offset += part.length; }
    return out;
}
