import api from './api';

// Shrink big phone photos in the browser before upload (faster, cheaper, keeps us far below the 6 MB limit)
export async function compress(file, max = 1400, quality = 0.84) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose a picture');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const to = (type) => new Promise((r) => c.toBlob(r, type, quality));
  const webp = await to('image/webp');
  return webp && webp.type === 'image/webp' ? webp : to('image/jpeg');
}
export async function uploadImage(file, max) {
  const blob = await compress(file, max);
  const fd = new FormData(); fd.append('image', blob, `upload.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`);
  return (await api.post('/uploads', fd)).data.url;
}
