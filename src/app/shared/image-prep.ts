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

type Decoded = { src: Source; w: number; h: number; release: () => void };

/**
 * Décode l'image en tenant compte de l'orientation EXIF, en essayant dans l'ordre :
 * décodage complet ; décodage réduit (très grandes photos qu'un téléphone n'a pas la mémoire de décoder en entier) ;
 * <img> (Safari sait y lire le HEIC de l'iPhone) ; enfin conversion HEIC/HEIF → JPEG (Chrome et Firefox ne lisent pas ce format,
 * utilisé par défaut par de nombreux Samsung et iPhone). Le convertisseur n'est téléchargé que dans ce dernier cas.
 */
async function decode(file: Blob): Promise<Decoded> {
  try {
    return await decodeNative(file);
  } catch (e) {
    if (!(await isHeif(file))) { throw e; }
  }
  const { default: heic2any } = await import('heic2any');
  // Le convertisseur a besoin de « unsafe-eval » : sous une CSP stricte (nginx du projet) il ne répond jamais,
  // d'où le délai maximal, pour afficher l'erreur au lieu d'attendre sans fin.
  const out = await Promise.race([
    heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('heic-timeout')), 45_000))
  ]);
  return decodeNative(Array.isArray(out) ? out[0] : out);
}

async function decodeNative(file: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height, release: () => bmp.close() };
    } catch { /* repli ci-dessous */ }
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: 2560, resizeQuality: 'high' });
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

/** HEIC/HEIF reconnu par son contenu (boîte « ftyp »), le type annoncé par le téléphone étant souvent vide ou générique. */
async function isHeif(file: Blob): Promise<boolean> {
  if (/^image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test((file as File).name ?? '')) { return true; }
  try {
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const txt = String.fromCharCode(...head.slice(4, 12));
    return txt.startsWith('ftyp') && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(txt.slice(4));
  } catch {
    return false;
  }
}

export function isImage(file: Blob): boolean {
  return file.type.startsWith('image/') || /\.(heic|heif)$/i.test((file as File).name ?? '');
}
