import { getProducts } from '../_products.js';
const fail = (error, status = 400) => Response.json({ error }, { status });

export async function onRequest({ request, env }) {
  if (!env.ADMIN_PASSWORD || !env.STORE) return fail('ADMIN_PASSWORD ya STORE binding set nahi hai.', 503);
  if (request.headers.get('Authorization') !== 'Bearer ' + encodeURIComponent(env.ADMIN_PASSWORD)) return fail('Galat password.', 401);
  const products = await getProducts(env);
  if (request.method === 'GET') return Response.json({ products });
  if (request.method !== 'POST') return fail('Not allowed.', 405);

  const f = await request.formData(), id = f.get('video');
  if (!/^[\w-]{11}$/.test(id)) return fail('Video chuno.');
  if (f.get('remove')) {
    delete products[id];
    await env.STORE.delete('file:' + id);
  } else {
    const price = Number(f.get('price')), type = f.get('type'), file = f.get('file');
    let url = String(f.get('url') || '').trim();
    if (!Number.isInteger(price) || price < 1) return fail('Price sahi daalo.');
    if (type !== 'pdf' && type !== 'video') return fail('Type chuno.');
    if (type === 'pdf' && file?.size) {
      if (file.size > 20 * 1024 * 1024) return fail('PDF 20 MB se chhota rakho.');
      await env.STORE.put('file:' + id, await file.arrayBuffer());
      products[id] = { type, price, file: true };
    } else if (url) {
      const yt = type === 'video' && url.match(/(?:youtu\.be\/|[?&]v=|shorts\/)([\w-]{11})/);
      if (yt) url = 'https://www.youtube.com/embed/' + yt[1];
      if (!url.startsWith('https://')) return fail('Link https:// se shuru hona chahiye.');
      products[id] = { type, price, url };
    } else if (products[id]?.type === type) products[id].price = price;
    else return fail('PDF file ya link daalo.');
  }
  await env.STORE.put('products', JSON.stringify(products));
  return Response.json({ products });
}
