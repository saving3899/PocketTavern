// 이미지 파일을 골라 정사각형으로 자른다. 자르는 창은 실리태번의 것을 쓴다.

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
});

const loadImage = (src) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('not an image'));
    image.src = src;
});

/**
 * 자를 범위를 고르게 한 뒤, 원하는 크기의 PNG를 만들어 주는 함수를 돌려준다.
 * 취소하면 null. 이미지가 아니면 오류를 던진다.
 * 실리태번의 자르기 창은 결과를 JPEG로 주어 투명한 부분이 사라지므로,
 * 범위만 받아 와서 원본에서 직접 잘라 낸다.
 * @returns {Promise<((size: number) => string) | null>}
 */
export async function pickSquareImage(file) {
    const source = await readAsDataUrl(file);
    const image = await loadImage(source);
    const { Popup, POPUP_TYPE } = SillyTavern.getContext();
    const popup = new Popup('쓸 부분을 정해 주세요', POPUP_TYPE.CROP, '', { cropAspect: 1, cropImage: source });
    if (!(await popup.show())) return null;

    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const area = popup.cropData ?? { x: (image.naturalWidth - side) / 2, y: (image.naturalHeight - side) / 2, width: side, height: side };
    return (size) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, size, size);
        return canvas.toDataURL('image/png');
    };
}
