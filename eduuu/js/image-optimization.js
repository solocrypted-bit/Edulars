const MAX_SOURCE_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;

function readImageAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => {
            if (typeof reader.result !== 'string') {
                reject(new Error('The image could not be encoded.'));
                return;
            }
            resolve(reader.result);
        });
        reader.addEventListener('error', () => reject(new Error('The image could not be read.')));
        reader.readAsDataURL(blob);
    });
}

function decodeUploadedImage(file) {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.addEventListener('load', () => {
            URL.revokeObjectURL(objectUrl);
            resolve(image);
        }, { once: true });
        image.addEventListener('error', () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('The image file could not be decoded.'));
        }, { once: true });
        image.src = objectUrl;
    });
}

async function optimizeUploadedImage(file, { maxDimension = 1600, maxBytes = 300 * 1024 } = {}) {
    if (!file || !file.type.startsWith('image/')) {
        throw new Error('Choose a supported image file.');
    }
    if (file.size > MAX_SOURCE_IMAGE_BYTES) {
        throw new Error('Choose an image no larger than 10 MB.');
    }
    if (file.type === 'image/gif') {
        if (file.size > maxBytes) {
            throw new Error(`Animated GIFs are preserved as-is and must be smaller than ${Math.floor(maxBytes / 1024)} KB.`);
        }
        return readImageAsDataUrl(file);
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        throw new Error('Choose a PNG, JPEG, WebP, or GIF image.');
    }

    const image = await decodeUploadedImage(file);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height || width * height > MAX_IMAGE_PIXELS) {
        throw new Error('The image dimensions are invalid or too large to process.');
    }

    let scale = Math.min(1, maxDimension / Math.max(width, height));
    let quality = 0.82;
    for (let attempt = 0; attempt < 8; attempt += 1) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image optimization is not supported by this browser.');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) throw new Error('The image could not be compressed.');
        if (blob.size <= maxBytes) return readImageAsDataUrl(blob);

        if (attempt % 2 === 0) {
            scale *= 0.8;
        } else {
            quality = Math.max(0.55, quality - 0.07);
        }
    }

    throw new Error('The image is still too large after compression. Choose a smaller image.');
}
