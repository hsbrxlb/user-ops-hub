// The site serves web-sized copies of every cover and truck photo. These make them in the browser,
// with the same crops and sizes as scripts/make-web-images.py.
export const dataURLBytes = url => { const b = atob(url.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

export const canWriteWebp = () => document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp');
export const WEBP_NEEDED = '这个浏览器存不了网页用的图片格式，请换 Chrome 或 Edge 再传图';

function draw(source, [sx, sy, sw, sh], width, height, { type, quality, white }) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  if (white) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
  const url = canvas.toDataURL(type, quality);
  if (!url.startsWith(`data:${type}`)) throw new Error(WEBP_NEEDED);
  return url;
}
const bitmap = async dataURL => createImageBitmap(await (await fetch(dataURL)).blob());
function crop({ width: w, height: h }, ratio, yBias = 0.45) {
  if (w / h > ratio) { const nw = Math.round(h * ratio); return [Math.floor((w - nw) / 2), 0, nw, h]; }
  const nh = Math.round(w / ratio);
  return [0, Math.max(0, Math.min(h - nh, Math.round((h - nh) * yBias))), w, nh];
}
const fit = (w, h, max) => w > max ? [max, Math.round(h * max / w)] : [w, h];

/** Card (640, 1280) and share (1200x630) copies of one cover photo, keyed by file-name suffix. */
export async function coverCopies(dataURL) {
  const im = await bitmap(dataURL);
  const card = crop(im, 3 / 2);
  const webp = max => draw(im, card, ...fit(card[2], card[3], max), { type: 'image/webp', quality: 0.78, white: true });
  return {
    '-640.webp': webp(640),
    '-1280.webp': webp(1280),
    '-og.jpg': draw(im, crop(im, 1200 / 630), 1200, 630, { type: 'image/jpeg', quality: 0.82, white: true })
  };
}

/** A truck photo kept at most 1000px wide plus the 480px card copy. Transparent backgrounds stay transparent. */
export async function truckCopies(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('这个文件不是可用的图片（支持 JPG、PNG、WebP）');
  if (file.size > 25 * 1024 * 1024) throw new Error('图片超过 25 MB，请换一张小一点的');
  const im = await createImageBitmap(file);
  const all = [0, 0, im.width, im.height];
  const webp = max => draw(im, all, ...fit(im.width, im.height, max), { type: 'image/webp', quality: 0.82 });
  return { data: webp(1000), small: webp(480), name: file.name || 'truck.png' };
}
