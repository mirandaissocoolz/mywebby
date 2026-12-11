// The receipt wall (Figma 839:120): once your receipt has landed, the page scrolls on to everyone
// else's, newest first, at Figma's 181px, four to a row; then the footer. Receipts come from the
// Supabase "receipts" table (supabase/receipts.sql), a page at a time as you scroll down.

import { SUPABASE_URL, auth } from './save.js';

const PAGE = 24;
const pad = (n) => String(n).padStart(4, '0');

// template: a clean copy of the receipt (photo included); fmt: receipt.js's time format;
// own: your visitor number (or null), left out because yours is already at the top
export function showWall({ template, fmt, own }) {
  const after = document.querySelector('.after');
  const grid = after.querySelector('.wall-grid');
  const more = after.querySelector('.wall-more');
  after.hidden = false;
  import('/site-footer.js').catch(() => {});   // "Thanks for visiting!" and the glow, now there's a footer

  let lastId = null, loading = false, done = false;

  function card(r) {
    const rc = template.cloneNode(true);
    rc.querySelector('.rc-head p').textContent = `VISITOR #${pad(r.id)}`;
    const ph = rc.querySelector('.rc-photo');
    if (r.photo_path) {
      ph.src = `${SUPABASE_URL}/storage/v1/object/public/receipts/${encodeURIComponent(r.photo_path)}`;
      ph.alt = `Visitor #${pad(r.id)}’s photo`;
      ph.loading = 'lazy'; ph.decoding = 'async';
    } else ph?.remove();
    for (const el of rc.querySelectorAll('[data-time]')) el.textContent = fmt(r[`${el.dataset.time}_ms`]);
    const item = document.createElement('div');
    item.className = 'wall-item';
    item.append(rc);
    return item;
  }

  async function load() {
    if (loading || done) return;
    loading = true;
    try {
      const q = new URLSearchParams({ select: 'id,photo_path,home_ms,about_ms,resume_ms', order: 'id.desc', limit: String(PAGE) });
      if (lastId !== null) q.set('id', `lt.${lastId}`);
      const r = await fetch(`${SUPABASE_URL}/rest/v1/receipts?${q}`, { headers: auth });
      if (!r.ok) throw new Error('receipts ' + r.status);
      const rows = await r.json();
      if (rows.length < PAGE) done = true;
      if (rows.length) lastId = rows[rows.length - 1].id;
      const frag = document.createDocumentFragment();
      rows.filter((row) => row.id !== own).forEach((row, i) => {
        const el = card(row);
        el.style.setProperty('--i', i % 8);   // they come in one after another
        frag.append(el);
      });
      grid.append(frag);
    } catch (e) {
      console.warn('receipt wall:', e);
      done = true;
    }
    loading = false;
    if (done) io.disconnect();
    else if (more.getBoundingClientRect().top < innerHeight + 800) load();   // still room: the next page
  }

  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, { rootMargin: '800px 0px' });
  io.observe(more);
}
