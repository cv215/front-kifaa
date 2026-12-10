/**
 * Préparation des photos avant envoi, entièrement dans le navigateur :
 * - l'orientation de l'appareil photo (EXIF) est appliquée, la photo n'arrive donc jamais couchée ;
 * - la photo est réencodée en JPEG, ce qui retire les métadonnées (position GPS, modèle du téléphone…) ;
 * - sa taille est réduite pour rester rapide à envoyer sur une connexion mobile.
 */
export interface PrepOptions {
  /** Plus grand côté de l'image produite, en pixels. */
  maxSide: number;
  /** Qualité JPEG, entre 0 et 1. */
  quality: number;
  /** Recadrage carré centré (photo de profil). */
  square?: boolean;
}

type Source = ImageBitmap | HTMLImageElement;

/** Décode l'image en tenant compte de l'orientation EXIF. Repli sur <img> (Safari sait y lire le HEIC de l'iPhone). */
async function decode(file: Blob): Promise<{ src: Source; w: number; h: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height, release: () => bmp.close() };
    } catch { /* repli ci-dessous */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Rejette avec une erreur si le navigateur ne sait pas lire l'image. */
export async function toJpeg(file: Blob, opts: PrepOptions): Promise<Blob> {
  const { src, w, h, release } = await decode(file);
  try {
    if (!w || !h) { throw new Error('empty'); }
    let sx = 0, sy = 0, sw = w, sh = h;
    if (opts.square) {
      const side = Math.min(w, h);
      sx = (w - side) / 2; sy = (h - side) / 2; sw = sh = side;
    }
    const scale = Math.min(1, opts.maxSide / Math.max(sw, sh));
    const cw = Math.max(1, Math.round(sw * scale));
    const ch = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) { throw new Error('canvas'); }
    ctx.fillStyle = '#fff'; // un PNG transparent ne devient pas noir
    ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, cw, ch);
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', opts.quality));
    if (!blob) { throw new Error('encode'); }
    return blob;
  } finally {
    release();
  }
}

export function isImage(file: Blob): boolean {
  return file.type.startsWith('image/') || /\.(heic|heif)$/i.test((file as File).name ?? '');
}
