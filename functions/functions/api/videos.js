import { getProducts } from '../_products.js';
const CHANNEL_ID = 'UCTpVQsKKQW0v3ulWVyOYcPA';
// GET /api/videos  (Cloudflare Pages Function)
// Env (all optional): YOUTUBE_API_KEY (secret, adds durations), YOUTUBE_CHANNEL_ID
const HANDLE = 'EdityaHustles';
const API = 'https://www.googleapis.com/youtube/v3/';

async function get(url) {
  const r = await fetch(url, { headers: { 'Accept-Language': 'en' } });
  if (!r.ok) throw new Error('Upstream ' + r.status);
  return r;
}

async function viaApi(env) {
  const call = async (path, q) =>
    (await get(API + path + '?' + new URLSearchParams({ ...q, key: env.YOUTUBE_API_KEY }))).json();
  const who = { id: env.YOUTUBE_CHANNEL_ID || CHANNEL_ID };
  const ch = (await call('channels', { part: 'contentDetails', ...who })).items?.[0];
  if (!ch) throw new Error('Channel not found');
  const list = await call('playlistItems', { part: 'contentDetails', maxResults: 50,
    playlistId: ch.contentDetails.relatedPlaylists.uploads });
  const ids = list.items.map(i => i.contentDetails.videoId).join(',');
  if (!ids) return [];
  const v = await call('videos', { part: 'snippet,contentDetails,status', id: ids });
  return v.items
    .filter(x => x.status.privacyStatus === 'public' && x.snippet.liveBroadcastContent !== 'upcoming')
    .map(x => ({ id: x.id, title: x.snippet.title, published: x.snippet.publishedAt,
      duration: x.contentDetails.duration }))
    .sort((a, b) => b.published.localeCompare(a.published)).slice(0, 50);
}

async function viaRss(env) {
  let id = env.YOUTUBE_CHANNEL_ID || CHANNEL_ID;
  if (!id) {
    const html = await (await get('https://www.youtube.com/@' + HANDLE)).text();
    id = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1];
    if (!id) throw new Error('Could not resolve channel ID. Set YOUTUBE_CHANNEL_ID.');
  }
  const xml = await (await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + id)).text();
  const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const tag = (e, t) => e.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1] ?? '';
  return xml.split('<entry>').slice(1).map(e => ({ id: tag(e, 'yt:videoId'),
    title: dec(tag(e, 'title')), published: tag(e, 'published') }));
}

export async function onRequestGet({ env }) {
  try {
    let videos;
    if (env.YOUTUBE_API_KEY) videos = await viaApi(env).catch(() => viaRss(env));
    else videos = await viaRss(env);
    const PRODUCTS = await getProducts(env);
    return Response.json({ videos: videos.map(v => ({ ...v, product: PRODUCTS[v.id] ? { type: PRODUCTS[v.id].type, price: PRODUCTS[v.id].price } : null })) }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (err) {
    console.error(err.message);
    return Response.json({ error: 'unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
