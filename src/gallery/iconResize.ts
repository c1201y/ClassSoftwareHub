
/** 缩放后的最长边（像素） */
export const ICON_MAX_EDGE = 128;

/** 原图已经这么小就不值得重新编码了（再编一次很可能反而变大） */
const SKIP_BELOW_BYTES = 48 * 1024;

/** 有损编码质量（WebP 用；回落成 PNG 时忽略） */
const QUALITY = 0.85;
export const ICON_INPUT_MAX_BYTES = 8 * 1024 * 1024;

/** 换扩展名（`logo.png` → `logo.webp`）；没有扩展名就补一个 */
function renameExt(name: string, ext: string): string {
  const base = name.replace(/\.[^./\\]*$/, '');
  return `${base || 'icon'}.${ext}`;
}
async function decode(source: File): Promise<ImageBitmap | HTMLImageElement | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(source);
    } catch {
    }
  }

  const objectUrl = URL.createObjectURL(source);
  try {
    const image = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = objectUrl;
    });
    return image;
  } finally {
    // 图片已解码进内存，可释放 URL；延后至下一个事件循环是为了避免在 onload 之前失效
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}

/** canvas → Blob；浏览器不认 WebP 时会自己回落成 PNG（blob.type 会如实反映） */
function encode(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/webp', QUALITY);
  });
}
export async function shrinkIcon(source: File): Promise<File> {
  try {
    if (!/^image\//i.test(source.type)) return source;
    if (source.size <= SKIP_BELOW_BYTES) return source;

    const bitmap = await decode(source);
    if (!bitmap) return source;

    const sourceWidth = bitmap.width || 0;
    const sourceHeight = bitmap.height || 0;
    if (sourceWidth <= 0 || sourceHeight <= 0) {
      if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) bitmap.close();
      return source;
    }

    const scale = Math.min(1, ICON_MAX_EDGE / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) bitmap.close();
      return source;
    }

    // 图标常带透明通道：先清空再绘制，避免透明区被填充为黑/白
    context.clearRect(0, 0, width, height);
    context.drawImage(bitmap as CanvasImageSource, 0, 0, width, height);
    if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) bitmap.close();

    const blob = await encode(canvas);
    if (!blob || blob.size >= source.size) return source;

    const ext = blob.type === 'image/webp' ? 'webp' : 'png';
    return new File([blob], renameExt(source.name, ext), {
      type: blob.type || 'image/png',
      lastModified: Date.now()
    });
  } catch {
    return source;
  }
}
