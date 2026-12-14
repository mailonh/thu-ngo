/**
 * Server-side routing, password validation and signed sessions.
 * The build injects the separate HTML, CSS, browser JS and letter resources.
 * Runtime secrets: LETTER_PASSWORD and SESSION_SECRET.
 */
export function createWorker(resources) {
  const {gateHTML, heartHTML, errorHTML, css, client, letter, favicon, robots} = resources;
  const gatePage = () => gateHTML;
  const heartPage = () => heartHTML;
  const errorPage = () => errorHTML;
  const cookieName = '__Host-letter_session';
  const encoder = new TextEncoder();
  const attempts = new Map();
  const baseHeaders = {
    'Cache-Control': 'no-store, private, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com https://*.chatgpt.site",
  };
  function response(body, status = 200, type = 'text/html; charset=utf-8', extra = {}) {
    return new Response(body, {status,headers:{...baseHeaders,'Content-Type':type,...extra}});
  }
  const encodeHex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
  async function hmac(secret, data) {
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
    return encodeHex(await crypto.subtle.sign('HMAC', key, encoder.encode(data)));
  }
  function constantEqual(a, b) {
    let mismatch = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length,b.length); i++) mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return mismatch === 0;
  }
  async function sessionIsValid(request, env) {
    if (!env.SESSION_SECRET) return false;
    const value = (request.headers.get('Cookie') || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
    if (!value || value.length > 200) return false;
    const [expiry, nonce, signature, extra] = value.split('.');
    if (extra || !/^\d{13}$/.test(expiry || '') || !/^[a-f0-9]{32}$/.test(nonce || '') || !/^[a-f0-9]{64}$/.test(signature || '')) return false;
    if (Number(expiry) <= Date.now() || Number(expiry) > Date.now()+7_201_000) return false;
    return constantEqual(signature, await hmac(env.SESSION_SECRET, expiry+'.'+nonce));
  }
  function rateLimited(request) {
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip) return false;
    const now = Date.now();
    for (const [key,value] of attempts) if (value.until < now) attempts.delete(key);
    const bucket = attempts.get(ip);
    if (bucket && bucket.count >= 10) return true;
    if (bucket) bucket.count++;
    else if (attempts.size < 2048) attempts.set(ip,{count:1,until:now+60_000});
    return false;
  }
  
  return {
    async fetch(request, env = {}) {
      const url = new URL(request.url);
      const path = url.pathname;
      const wantsJSON = (request.headers.get('Accept') || '').includes('application/json');
      if (request.method === 'POST') {
        const origin = request.headers.get('Origin');
        if (origin && origin !== url.origin) return response(errorPage(),404);
        if (path === '/api/close') {
          const headers = {'Set-Cookie':cookieName+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0','Location':'/'};
          return response('',303,'text/plain',headers);
        }
        if (path !== '/api/unlock') return response(errorPage(),404);
        if (!env.LETTER_PASSWORD || !env.SESSION_SECRET) return response('Cánh cửa đang được chuẩn bị. Vui lòng quay lại sau.',503,'text/plain; charset=utf-8');
        if (rateLimited(request)) return response(wantsJSON ? '{"ok":false}' : errorPage(),429,wantsJSON ? 'application/json' : 'text/html; charset=utf-8',{'Retry-After':'60'});
        if (Number(request.headers.get('Content-Length') || 0) > 4096) return response(errorPage(),404);
        let supplied;
        try { supplied = (await request.formData()).get('password'); } catch { return response(errorPage(),404); }
        if (typeof supplied !== 'string' || supplied.length > 128 || !constantEqual(supplied,env.LETTER_PASSWORD)) {
          return response(wantsJSON ? '{"ok":false}' : errorPage(),404,wantsJSON ? 'application/json' : 'text/html; charset=utf-8');
        }
        const payload = String(Date.now()+7_200_000)+'.'+encodeHex(crypto.getRandomValues(new Uint8Array(16)));
        const token = payload+'.'+await hmac(env.SESSION_SECRET,payload);
        const headers = {'Set-Cookie':cookieName+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=7200'};
        if (wantsJSON) return response('{"ok":true}',200,'application/json',headers);
        return response('',303,'text/plain',{...headers,Location:'/trai-tim'});
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return response(errorPage(),404);
      if (path === '/assets/style.css') return response(request.method === 'HEAD' ? null : css,200,'text/css; charset=utf-8');
      if (path === '/assets/app.js') return response(request.method === 'HEAD' ? null : client,200,'text/javascript; charset=utf-8');
      if (path === '/favicon.svg') return response(request.method === 'HEAD' ? null : favicon,200,'image/svg+xml');
      if (path === '/robots.txt') return response(request.method === 'HEAD' ? null : robots,200,'text/plain');
      if (path === '/404') return response(request.method === 'HEAD' ? null : errorPage(),404);
      const authorized = await sessionIsValid(request,env);
      if (path === '/') return authorized ? response('',303,'text/plain',{Location:'/trai-tim'}) : response(request.method === 'HEAD' ? null : gatePage());
      if (path === '/trai-tim' && authorized) return response(request.method === 'HEAD' ? null : heartPage());
      if (path === '/api/letter') return authorized ? response(request.method === 'HEAD' ? null : JSON.stringify(letter),200,'application/json; charset=utf-8') : response('{"error":"Not found"}',404,'application/json');
      return response(request.method === 'HEAD' ? null : errorPage(),404);
    }
  };
  
}
