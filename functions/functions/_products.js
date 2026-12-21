// Products admin panel (/admin) se aate hain aur Cloudflare KV (binding: STORE) mein save hote hain.
export const getProducts = async env => (env.STORE && await env.STORE.get('products', 'json')) || {};
