import {DurableObject} from 'cloudflare:workers';
import {T, find, dayQ} from '../public/rules.js';

// Google Search Console ownership file. Served here because static .html paths redirect to the extensionless URL.
const GOOGLE = 'googlef86f586403ebf774.html';

const json = (body, status = 200) => Response.json(body, {status, headers: {'cache-control': 'no-store'}});

// One Durable Object per day keeps that day's results in its own SQLite database.
export class Day extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS plays (id TEXT PRIMARY KEY, p INTEGER NOT NULL, r TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS scores (p INTEGER PRIMARY KEY, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS answers (q INTEGER, a TEXT, pts INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (q, a));`);
  }

  // Saves a first result for this player, then returns totals for everybody else.
  play(id, row) {
    const own = () => this.sql.exec('SELECT p, r FROM plays WHERE id = ?', id).toArray()[0];
    let mine = own();
    if (!mine && row) {
      this.ctx.storage.transactionSync(() => {
        this.sql.exec('INSERT INTO plays VALUES (?, ?, ?)', id, row.p, JSON.stringify(row.r));
        this.sql.exec('INSERT INTO scores VALUES (?, 1) ON CONFLICT (p) DO UPDATE SET n = n + 1', row.p);
        for (const x of row.r) this.sql.exec('INSERT INTO answers VALUES (?, ?, ?, 1) ON CONFLICT (q, a) DO UPDATE SET n = n + 1', x.q, x.a, x.pts);
      });
      mine = own();
    }
    const out = {saved: !!mine, n: 0, scores: {}, prompts: {}};
    for (const {p, n} of this.sql.exec('SELECT p, n FROM scores')) {
      const k = n - (mine?.p === p ? 1 : 0);
      if (k) { out.scores[p] = k; out.n += k; }
    }
    const skip = new Set(mine ? JSON.parse(mine.r).map(x => x.q + '|' + x.a) : []);
    for (const {q, a, pts, n} of this.sql.exec('SELECT q, a, pts, n FROM answers')) {
      const k = n - (skip.has(q + '|' + a) ? 1 : 0);
      if (!k) continue;
      const o = out.prompts[q] ||= {n: 0, sum: 0, ans: {}};
      o.n += k; o.sum += k * pts;
      if (a) o.ans[a] = k;
    }
    return out;
  }
}

// Scores are worked out here from the answers, never taken from the browser.
const score = (day, r) => {
  const want = dayQ(day);
  if (!Array.isArray(r) || r.length !== 7 || r.some((x, i) => x?.q !== want[i] || typeof x.a !== 'string' || x.a.length > 80)) return null;
  const rows = r.map(x => { const e = x.a ? find(x.q, x.a) : null; return {q: x.q, a: e ? e[0] : '', pts: e ? T[e[1]][1] : 0}; });
  return {r: rows, p: rows.reduce((s, x) => s + x.pts, 0)};
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/' + GOOGLE) return new Response('google-site-verification: ' + GOOGLE, {headers: {'content-type': 'text/html; charset=utf-8'}});
    // Crawler files only: note which bot asked and what it got. No player requests are logged.
    if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') {
      const res = await env.ASSETS.fetch(req);
      console.log(JSON.stringify({path: url.pathname, method: req.method, status: res.status, agent: req.headers.get('user-agent')}));
      return res;
    }
    if (url.pathname !== '/api/day') return url.pathname.startsWith('/api/') ? json({error: 'not found'}, 404) : env.ASSETS.fetch(req);
    if (req.method !== 'POST') return json({error: 'use POST'}, 405);
    const {success} = await env.LIMIT.limit({key: req.headers.get('cf-connecting-ip') || 'local'});
    if (!success) return json({error: 'too many requests'}, 429);
    const text = await req.text();
    if (text.length > 4000) return json({error: 'too large'}, 413);
    let b; try { b = JSON.parse(text); } catch { return json({error: 'bad json'}, 400); }
    const now = Math.floor(Date.now() / 864e5);
    if (!Number.isInteger(b?.day) || b.day < now - 31 || b.day > now + 1 || !/^[0-9a-f-]{36}$/.test(b.id)) return json({error: 'bad request'}, 400);
    // Every time zone is within a day of UTC, so only fresh days accept results.
    const row = b.r && b.day >= now - 1 ? score(b.day, b.r) : null;
    return json(await env.DAY.get(env.DAY.idFromName(String(b.day))).play(b.id, row));
  }
};
