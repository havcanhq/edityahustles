# EdityaHustles
Cloudflare Pages settings (set karne ke baad dobara deploy karo):
1. KV namespace banao, phir Settings > Bindings > KV namespace, variable name: STORE
2. Settings > Variables and Secrets: ADMIN_PASSWORD (lamba), TOKEN_SECRET (lamba random), RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, optional YOUTUBE_API_KEY
3. Deploy: Git se (Build output: public) ya npx wrangler pages deploy public --project-name edityahustles
Admin panel: https://<tumhari-site>/admin
Subscribe button: YouTube Data API v3 enable karo, OAuth Web Client ID banao, public/index.html mein CLIENT_ID="" mein daalo.
Purchase usi browser mein yaad rehta hai (login nahi hai).
