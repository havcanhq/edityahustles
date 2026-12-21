// Secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, TOKEN_SECRET
import { getProducts } from '../_products.js';
const hmac = async (secret, text) => {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)))]
    .map(b => b.toString(16).padStart(2, '0')).join('');
};
const fail = (msg, status = 400) => Response.json({ error: msg }, { status });

export async function onRequestPost({ request, env }) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.TOKEN_SECRET) return fail('Payments are not set up yet.', 503);
  const b = await request.json().catch(() => ({}));
  const PRODUCTS = await getProducts(env);
  const rzp = (path, body) => fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Basic ' + btoa(env.RAZORPAY_KEY_ID + ':' + env.RAZORPAY_KEY_SECRET), 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body) });
  if (b.action === 'order') {
    const p = PRODUCTS[b.video];
    if (!p) return fail('Not for sale.');
    const r = await rzp('orders', { amount: p.price * 100, currency: 'INR', notes: { video: b.video } });
    if (!r.ok) return fail('Could not start payment.', 502);
    return Response.json({ key: env.RAZORPAY_KEY_ID, order: (await r.json()).id });
  }
  if (b.action === 'verify') {
    if (!/^order_\w+$/.test(b.order) || await hmac(env.RAZORPAY_KEY_SECRET, `${b.order}|${b.payment}`) !== b.signature)
      return fail('Payment could not be verified.', 403);
    const video = (await (await rzp('orders/' + b.order)).json()).notes?.video;
    return Response.json({ token: await hmac(env.TOKEN_SECRET, video) });
  }
  if (b.action === 'open') {
    const p = PRODUCTS[b.video];
    if (!p || b.token !== await hmac(env.TOKEN_SECRET, b.video)) return fail('Locked.', 403);
    return Response.json({ url: p.file ? `/api/pay?video=${encodeURIComponent(b.video)}&token=${b.token}` : p.url, type: p.type });
  }
  return fail('Unknown action.');
}

// Uploaded PDF sirf sahi token par milta hai
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, id = q.get('video');
  if (!env.TOKEN_SECRET || !env.STORE || q.get('token') !== await hmac(env.TOKEN_SECRET, id)) return fail('Locked.', 403);
  const file = await env.STORE.get('file:' + id, 'arrayBuffer');
  return file ? new Response(file, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store' } }) : fail('Not found.', 404);
}
