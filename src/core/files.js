// 실리태번 서버의 사용자 파일 폴더(user/files)에 파일을 올린다.
// 이미지를 설정에 통째로 넣지 않고 파일로 두기 위해서다. 같은 이름으로 올리면 덮어쓴다.

/**
 * @param {string} name 영문·숫자·'_'·'-'·'.'만 쓸 수 있다
 * @param {string} data base64 또는 data: 주소
 * @returns {Promise<string>} 올라간 파일의 주소
 */
export async function uploadFile(name, data) {
    const response = await fetch('/api/files/upload', {
        method: 'POST',
        headers: SillyTavern.getContext().getRequestHeaders(),
        body: JSON.stringify({ name, data: data.replace(/^data:[^,]*,/, '') }),
    });
    if (!response.ok) throw new Error(`upload failed: ${response.status}`);
    return (await response.json()).path;
}

/** 글을 파일로 올린다. */
export function uploadText(name, text) {
    const bytes = new TextEncoder().encode(text);
    return uploadFile(name, btoa(String.fromCharCode(...bytes)));
}
