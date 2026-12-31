// Saves pictures from the web into a film. The agent finds the address with its own web tools; this brings the file in.
// Public addresses only, checked again on every redirect, and only files that really are pictures.
import dns from 'node:dns'; import fs from 'node:fs'; import http from 'node:http'; import https from 'node:https'; import net from 'node:net'; import path from 'node:path';
const MAX = 40e6, priv = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) priv.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 128], ['::1', 128], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['2002::', 16]]) priv.addSubnet(a, n, 'ipv6');
/** Is this an address inside someone's own network? */
export const inside = ip => { const m = /^::ffff:(.+)$/i.exec(ip); if (m) return !net.isIPv4(m[1]) || inside(m[1]); return priv.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4') };
const open = () => process.env.DISTILL_FETCH_PRIVATE === '1'; // for the tests
const lookup = (host, o, cb) => dns.lookup(host, { ...o, all: true }, (e, l) => { if (e) return cb(e); if (!open() && l.some(a => inside(a.address))) return cb(Error('That address is not on the public web')); o.all ? cb(null, l) : cb(null, l[0].address, l[0].family) });
/** What the bytes are, whatever the server calls them */
export function kind(b) {
  const s = b.subarray(0, 16).toString('latin1'); if (s.startsWith('\x89PNG')) return 'png'; if (s.startsWith('\xff\xd8\xff')) return 'jpg'; if (/^GIF8[79]a/.test(s)) return 'gif'; if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp'; if (/^ftyp(avif|avis)/.test(s.slice(4))) return 'avif'; if (s.startsWith('\0\0\x01\0')) return 'ico';
  return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(b.subarray(0, 4000).toString('utf8').replace(/^\uFEFF/, '')) ? 'svg' : null;
}
export const get = (url, left = 5, max = MAX) => new Promise((ok, no) => {
  let u; try { u = new URL(url) } catch { return no(Error('Not a web address')) } if (!/^https?:$/.test(u.protocol) || u.username) return no(Error('Not a web address'));
  const host = u.hostname.replace(/^\[|\]$/g, ''); if (net.isIP(host) && inside(host) && !open()) return no(Error('That address is not on the public web'));
  const q = (u.protocol === 'https:' ? https : http).get(u, { lookup, timeout: 20e3, headers: { 'user-agent': 'Mozilla/5.0 (compatible; picture fetch)', accept: 'image/*,*/*;q=.5' } }, r => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return left ? get(new URL(r.headers.location, u).href, left - 1, max).then(ok, no) : no(Error('Too many redirects')) }
    if (r.statusCode !== 200) { r.resume(); return no(Error(`The server answered ${r.statusCode}`)) }
    const all = []; let n = 0; r.on('data', d => { n += d.length; if (n > max) { q.destroy(); no(Error(`Larger than ${max / 1e6} MB`)) } else all.push(d) }); r.on('end', () => ok(Buffer.concat(all))); r.on('error', no);
  }); q.on('timeout', () => q.destroy(Error('The server took too long'))); q.on('error', no); const t = setTimeout(() => q.destroy(Error('The server took too long')), max > MAX ? 300e3 : 60e3); q.on('close', () => clearTimeout(t));
});
/** GitHub's page for a file is a web page. The file itself is one step away */
const raw = url => url.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//, 'https://raw.githubusercontent.com/$1/');
/** Save each picture into <film>/site/pictures and write down where it came from in site/found.json */
export async function grab(film, urls, { page = null } = {}) {
  const dir = path.join(film, 'site/pictures'), book = path.join(film, 'site/found.json'), out = []; fs.mkdirSync(dir, { recursive: true }); let list = []; try { list = JSON.parse(fs.readFileSync(book)) } catch { }
  for (const url of urls) {
    const had = list.find(x => x.url === url && fs.existsSync(path.join(film, 'site', x.file))); if (had) { out.push(had); continue }
    try {
      const b = await get(raw(url)), ext = kind(b); if (!ext) throw Error(/^\s*<(!doctype html|html)/i.test(b.subarray(0, 200).toString()) ? 'That is a web page, not a picture. Find the address of the picture itself' : 'That is not a picture');
      const base = decodeURIComponent(new URL(url).pathname.split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 50).toLowerCase() || 'picture'; let n = `${base}.${ext}`; for (let i = 2; fs.existsSync(path.join(dir, n)); i++) n = `${base}-${i}.${ext}`;
      fs.writeFileSync(path.join(dir, n), b); const e = { file: 'pictures/' + n, url, page }; list.push(e); out.push({ ...e, bytes: b.length }); fs.writeFileSync(book, JSON.stringify(list, null, 1));
    } catch (e) { out.push({ url, error: e.message }) }
  }
  return out;
}
