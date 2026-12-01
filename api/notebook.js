// 生词本云同步 —— Vercel Storage（Upstash for Redis）
// 在 Vercel 控制台 Storage → Create Database → Upstash for Redis 后，
// 会自动注入 KV_REST_API_URL / KV_REST_API_TOKEN；再用 NB_KEY 环境变量设一个口令。
// GET  → { data: <生词本 JSON> }   POST（body = 生词本 JSON）→ { ok: true }
const KEY = 'notebook', MAX = 300 * 1024;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const URL_ = process.env.KV_REST_API_URL, TOKEN = process.env.KV_REST_API_TOKEN, PASS = process.env.NB_KEY;
  if(!PASS || req.headers['x-nb-key'] !== PASS) return res.status(401).json({ error: 'bad key' });   // key first: don't reveal storage status to strangers
  if(!URL_ || !TOKEN) return res.status(503).json({ error: 'not connected' });

  const kv = async args => {
    const r = await fetch(URL_, { method: 'POST',
      headers: { Authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    if(!r.ok) throw new Error('kv ' + r.status);
    const j = await r.json();
    if(j.error) throw new Error('kv ' + j.error);
    return j.result;
  };

  try{
    if(req.method === 'GET'){
      const result = await kv(['GET', KEY]);
      return res.status(200).json({ data: result ? JSON.parse(result) : {} });
    }
    if(req.method === 'POST'){
      let body = req.body;
      if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ return res.status(400).json({ error: 'bad json' }); } }
      if(!body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ error: 'bad body' });
      const text = JSON.stringify(body);
      if(text.length > MAX) return res.status(413).json({ error: 'too large' });
      await kv(['SET', KEY, text]);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'method' });
  }catch(e){ return res.status(502).json({ error: 'storage' }); }
};
