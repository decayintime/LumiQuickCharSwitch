/*
 * Quick Char Switch for Lumiverse (Spindle, frontend only)
 * Composer button -> searchable character grid -> jump to that character's chat.
 * By Decayintime. GPL-3.0.
 */

// ---- Things you may need to tweak if Lumiverse's API differs (see README) ----
const API = '/api/v1';
const avatarUrl = c =>
  c.avatar_url || c.avatarUrl || c.avatar ||
  (c.image_id ? `${API}/images/${c.image_id}` : `${API}/characters/${c.id}/avatar`);
const nameOf = c => c.name || c.data?.name || 'Unnamed';
const timeOf = o => Date.parse(o.updated_at || o.updatedAt || o.last_message_at || o.created_at || o.createdAt || 0) || 0;

const FOLD_KEY = 'quick_char_switch_collapsed_v1';
const FAV_KEY = 'quick_char_switch_favs_v1';
const REC_KEY = 'quick_char_switch_recent_v1';
const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l4 4-4 4"/><path d="M21 7H9a4 4 0 0 0-4 4"/><path d="M7 21l-4-4 4-4"/><path d="M3 17h12a4 4 0 0 0 4-4"/></svg>';

const CSS = `
.qcs-btn{position:fixed;left:0;top:0;z-index:2147482000;display:none;width:30px;height:30px;align-items:center;justify-content:center;border-radius:50%;border:1px solid var(--lumiverse-border,#444);background:var(--lumiverse-fill-subtle,#222);color:var(--lumiverse-text,#eee);box-shadow:0 2px 8px rgba(0,0,0,.4);cursor:pointer;padding:0}
.qcs-btn.inline{position:static;transform:none!important;width:32px;height:32px;flex:none;border:0;background:transparent;box-shadow:none;display:inline-flex!important}
.qcs-back,.qcs-back *{box-sizing:border-box}
.qcs-back{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.45);display:none}
.qcs-sheet{position:fixed;left:8px;right:8px;bottom:8px;max-height:70vh;max-height:70dvh;overflow:hidden;font-size:14px;display:flex;flex-direction:column;gap:10px;padding:10px;box-sizing:border-box;border-radius:14px;background:var(--lumiverse-bg,#1a1a1c);border:1px solid var(--lumiverse-border,#444);color:var(--lumiverse-text,#eee);z-index:2147483101}
.qcs-top{display:flex;gap:8px}
.qcs-top input{flex:1;min-width:0;padding:10px 12px;font:inherit;font-size:16px;border-radius:10px;border:1px solid var(--lumiverse-border,#444);background:var(--lumiverse-fill-subtle,#222);color:inherit}
.qcs-top button{width:44px;border-radius:10px;border:1px solid var(--lumiverse-border,#444);background:var(--lumiverse-fill-subtle,#222);color:inherit;font-size:18px;cursor:pointer}
.qcs-top button[aria-pressed=true]{border-color:var(--lumiverse-accent,#8ab4ff);color:var(--lumiverse-accent,#8ab4ff)}
.qcs-grid{overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:2px;min-height:0;width:100%;-webkit-overflow-scrolling:touch}
@media(min-width:700px){.qcs-grid{grid-template-columns:repeat(6,minmax(0,1fr))}}
.qcs-folder{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;width:100%;padding:8px 10px;border:1px solid var(--lumiverse-border,#444);border-radius:10px;background:var(--lumiverse-fill-subtle,#222);color:inherit;font:inherit;font-weight:600;cursor:pointer}
.qcs-folder span{color:var(--lumiverse-text-muted,#aaa);font-weight:400}
.qcs-card{width:100%;min-width:0;max-width:100%;position:relative;display:flex;flex-direction:column;gap:4px;align-items:stretch;background:none;border:0;color:inherit;padding:0;cursor:pointer;text-align:center;font:inherit;font-size:13px}
.qcs-img{position:relative;aspect-ratio:2/3;border-radius:10px;overflow:hidden;background:var(--lumiverse-fill-subtle,#222);display:flex;align-items:center;justify-content:center;font-size:28px;color:var(--lumiverse-text-dim,#888)}
.qcs-img img{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover}
.qcs-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qcs-star{position:absolute;top:5px;right:5px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:15px;line-height:28px;padding:0;cursor:pointer;z-index:2}
.qcs-star.on{color:#ffd54a}
.qcs-msg{padding:20px;text-align:center;color:var(--lumiverse-text-muted,#aaa);font-size:13px;grid-column:1/-1;white-space:pre-wrap}
.qcs-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483200;padding:8px 14px;border-radius:10px;background:#000c;color:#fff;font-size:13px;max-width:90vw}
`;

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

export function setup(ctx) {
  const removeStyle = ctx.dom.addStyle(CSS);
  let favs = new Set(load(FAV_KEY, []));
  let recent = load(REC_KEY, []);
  let folderNames = {}, collapsed = new Set(load(FOLD_KEY, []));
  let chars = null, charsAt = 0, onlyFavs = false, query = '';
  let btn, back, grid, search, favBtn, raf = 0;

  const toast = (t, ms = 3500) => {
    const n = document.createElement('div'); n.className = 'qcs-toast'; n.textContent = t;
    document.body.append(n); setTimeout(() => n.remove(), ms);
  };

  // ---------- data ----------
  async function api(path, opts) {
    const r = await fetch(API + path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts });
    if (!r.ok) throw new Error(`${path} -> ${r.status}`);
    return r.json();
  }
  const listOf = j => Array.isArray(j) ? j : (j?.data || j?.items || j?.characters || j?.chats || []);

  async function getChars(force) {
    if (!force && chars && Date.now() - charsAt < 60000) return chars;
    chars = listOf(await api('/characters?limit=1000'));
    for (const ep of ['/character-folders', '/characters/folders', '/folders']) {
      try { const m = {}; for (const f of listOf(await api(ep))) m[f.id] = f.name || f.title; if (Object.keys(m).length) { folderNames = m; break; } } catch { /* endpoint may not exist */ }
    }
    charsAt = Date.now();
    return chars;
  }

  // Opens the chat for a character: reuse their newest chat, otherwise start one.
  async function openCharacter(c) {
    let chat;
    try {
      const chats = listOf(await api(`/chats?characterId=${encodeURIComponent(c.id)}`))
        .filter(x => !x.character_id && !x.characterId ? true : (x.character_id || x.characterId) === c.id);
      chat = chats.sort((a, b) => timeOf(b) - timeOf(a))[0];
      if (!chat) chat = await api('/chats', { method: 'POST', body: JSON.stringify({ character_id: c.id, characterId: c.id }) });
    } catch (e) {
      return fail(`Could not get a chat for ${nameOf(c)}: ${e.message}`);
    }
    recent = [c.id, ...recent.filter(x => x !== c.id)].slice(0, 12); save(REC_KEY, recent);
    if (!(await showChat(c, chat))) return fail('Found the chat, but could not find a way to open it.');
    closeSheet();
  }

  // Tries any host API that might open a chat. Returns true on success.
  async function showChat(c, chat) {
    const id = chat?.id || chat?.chat_id;
    const tries = [
      () => ctx.chats?.open?.(id), () => ctx.chat?.open?.(id), () => ctx.chat?.setActive?.(id),
      () => ctx.chats?.setActive?.(id), () => ctx.navigate?.(`/chat/${id}`), () => ctx.ui?.openChat?.(id),
      () => ctx.characters?.open?.(c.id), () => ctx.characters?.select?.(c.id)
    ];
    for (const t of tries) { try { const r = t(); if (r !== undefined) { await r; return true; } } catch { /* try next */ } }
    return false;
  }

  async function diagnostics() {
    const shape = o => o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).map(k => [k, typeof o[k] === 'object' && o[k] ? Object.keys(o[k]).slice(0, 25) : typeof o[k]])) : typeof o;
    const out = { ctx: shape(ctx), capabilities: ctx.host?.capabilities, path: location.pathname + location.hash };
    try { const l = await getChars(true); out.charCount = l.length; out.folderNames = folderNames; out.charSample = l[0] && { ...l[0], data: undefined, description: undefined, first_mes: undefined, personality: undefined, scenario: undefined }; if (l[0]) { try { out.chatsSample = listOf(await api(`/chats?characterId=${l[0].id}`)).slice(0, 1); } catch (e) { out.chatsErr = String(e); } } } catch (e) { out.charsErr = String(e); }
    const txt = JSON.stringify(out, null, 1).slice(0, 6000);
    try { await navigator.clipboard.writeText(txt); toast('Diagnostics copied. Paste it to Claude.'); } catch { prompt('Copy this:', txt); }
  }
  const fail = m => { toast(m + ' Long-press the grid title area for diagnostics, or tap here again.', 5000); renderMsg(m + '\n\nTap "Copy diagnostics" below and send it to the developer.', true); };

  // ---------- UI ----------
  function sorted(list) {
    const q = query.trim().toLowerCase();
    return list.filter(c => (!onlyFavs || favs.has(c.id)) && (!q || nameOf(c).toLowerCase().includes(q)))
      .sort((a, b) => {
        const fa = favs.has(a.id) ? 0 : 1, fb = favs.has(b.id) ? 0 : 1;
        if (fa !== fb) return fa - fb;
        const ra = recent.indexOf(a.id), rb = recent.indexOf(b.id);
        if ((ra < 0) !== (rb < 0)) return ra < 0 ? 1 : -1;
        if (ra !== rb) return ra - rb;
        return nameOf(a).localeCompare(nameOf(b));
      });
  }
  function folderOf(c) {
    let f = c.folder ?? c.folder_name ?? c.folderName ?? c.folder_id ?? c.folderId ?? c.group ?? c.category;
    if (f && typeof f === 'object') f = f.name || f.title || f.id;
    if (f && folderNames[f]) f = folderNames[f];
    return f ? String(f) : '';
  }
  function renderMsg(t, withDiag) {
    if (!grid) return;
    grid.replaceChildren();
    const m = document.createElement('div'); m.className = 'qcs-msg'; m.textContent = t; grid.append(m);
    if (withDiag) { const b = document.createElement('button'); b.className = 'qcs-msg'; b.textContent = 'Copy diagnostics'; b.onclick = diagnostics; grid.append(b); }
  }
  function render() {
    if (!chars) return;
    const list = sorted(chars);
    if (!list.length) return renderMsg(onlyFavs ? 'No starred characters yet. Tap a star to add one.' : 'No characters found.');
    const groups = new Map();
    for (const c of list) { const f = folderOf(c); if (!groups.has(f)) groups.set(f, []); groups.get(f).push(c); }
    const names = [...groups.keys()].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
    const grouped = names.length > 1 || (names.length === 1 && names[0] !== '');
    const nodes = [];
    for (const g of names) {
      const items = groups.get(g);
      if (grouped) {
        const open = query.trim() || !collapsed.has(g);
        const h = document.createElement('button'); h.type = 'button'; h.className = 'qcs-folder';
        h.append((open ? '▾ ' : '▸ ') + (g || 'No folder'));
        const n = document.createElement('span'); n.textContent = items.length; h.append(n);
        h.onclick = () => { collapsed.has(g) ? collapsed.delete(g) : collapsed.add(g); save(FOLD_KEY, [...collapsed]); render(); };
        nodes.push(h);
        if (!open) continue;
      }
      nodes.push(...items.map(cardFor));
    }
    grid.replaceChildren(...nodes);
  }
  function cardFor(c) {
    {
      const card = document.createElement('button'); card.type = 'button'; card.className = 'qcs-card';
      const img = document.createElement('div'); img.className = 'qcs-img'; img.textContent = nameOf(c).slice(0, 1).toUpperCase();
      const im = document.createElement('img'); im.loading = 'lazy'; im.alt = ''; im.src = avatarUrl(c); im.onerror = () => im.remove(); img.append(im);
      const star = document.createElement('button'); star.type = 'button'; star.className = 'qcs-star' + (favs.has(c.id) ? ' on' : ''); star.textContent = '★';
      star.onclick = e => { e.stopPropagation(); favs.has(c.id) ? favs.delete(c.id) : favs.add(c.id); save(FAV_KEY, [...favs]); render(); };
      img.append(star);
      const nm = document.createElement('span'); nm.className = 'qcs-name'; nm.textContent = nameOf(c);
      card.append(img, nm);
      card.onclick = () => openCharacter(c);
      return card;
    }
  }
  function buildSheet() {
    back = document.createElement('div'); back.className = 'qcs-back';
    back.addEventListener('click', e => { if (e.target === back) closeSheet(); });
    const sheet = document.createElement('div'); sheet.className = 'qcs-sheet';
    const top = document.createElement('div'); top.className = 'qcs-top';
    search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Search characters...';
    search.oninput = () => { query = search.value; render(); };
    favBtn = document.createElement('button'); favBtn.type = 'button'; favBtn.textContent = '★'; favBtn.title = 'Starred only'; favBtn.setAttribute('aria-pressed', 'false');
    favBtn.onclick = () => { onlyFavs = !onlyFavs; favBtn.setAttribute('aria-pressed', String(onlyFavs)); render(); };
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.onclick = closeSheet;
    top.append(search, favBtn, x);
    grid = document.createElement('div'); grid.className = 'qcs-grid';
    sheet.append(top, grid); back.append(sheet); document.body.append(back);
  }
  async function openSheet() {
    if (!back) buildSheet();
    back.style.display = 'block'; renderMsg('Loading...');
    try { await getChars(); render(); } catch (e) { renderMsg(`Could not load characters (${e.message}).`, true); }
  }
  function closeSheet() { if (back) back.style.display = 'none'; }

  // ---------- composer button ----------
  btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'qcs-btn'; btn.innerHTML = ICON; btn.title = 'Quick character switch';
  btn.addEventListener('click', openSheet);
  document.body.append(btn);

  const BLOCKED = '[role="dialog"], dialog, [aria-modal="true"]';
  function composer() {
    const c = [...document.querySelectorAll('textarea')].filter(t => {
      if (t.closest(BLOCKED) || t.closest('.qcs-back') || t.disabled || t.readOnly) return false;
      const r = t.getBoundingClientRect(), s = getComputedStyle(t);
      if (r.width < 80 || r.height < 15 || s.display === 'none' || s.visibility === 'hidden') return false;
      const top = document.elementFromPoint(Math.min(innerWidth - 1, r.left + r.width / 2), Math.min(innerHeight - 1, r.top + r.height / 2));
      return !top || top === t || t.contains(top) || top.contains(t) || !!t.parentElement?.parentElement?.contains(top);
    });
    c.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom);
    return c[0] || null;
  }
  function findToolbar(t) {
    let n = t.parentElement;
    for (let i = 0; i < 6 && n; i++, n = n.parentElement) {
      const rows = [...n.querySelectorAll('div')].filter(d => !t.contains(d) && [...d.children].filter(c => c.tagName === 'BUTTON' && c !== btn).length >= 4);
      if (rows.length) return rows.sort((a, b) => b.children.length - a.children.length)[0];
    }
    return null;
  }
  function update() {
    raf = 0;
    const t = composer();
    const bar = t && findToolbar(t);
    if (bar) {
      btn.classList.add('inline');
      if (btn.parentElement !== bar) bar.append(btn);
      btn.style.display = '';
      return;
    }
    btn.classList.remove('inline');
    if (btn.parentElement !== document.body) document.body.append(btn);
    if (!t || (back && back.style.display === 'block')) { btn.style.display = 'none'; return; }
    const r = t.getBoundingClientRect();
    btn.style.display = 'flex';
    btn.style.transform = `translate(${Math.max(4, r.right - 36)}px, ${Math.max(4, r.top - 36)}px)`;
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
  for (const n of ['focusin', 'focusout', 'scroll', 'pointerup']) document.addEventListener(n, schedule, true);
  addEventListener('resize', schedule);
  const vv = window.visualViewport; if (vv) { vv.addEventListener('resize', schedule); vv.addEventListener('scroll', schedule); }
  const poll = setInterval(schedule, 500);
  const obs = new MutationObserver(() => setTimeout(schedule, 150));
  obs.observe(document.body, { childList: true, subtree: true });
  schedule();

  return () => {
    for (const n of ['focusin', 'focusout', 'scroll', 'pointerup']) document.removeEventListener(n, schedule, true);
    removeEventListener('resize', schedule);
    if (vv) { vv.removeEventListener('resize', schedule); vv.removeEventListener('scroll', schedule); }
    clearInterval(poll); obs.disconnect(); cancelAnimationFrame(raf);
    btn.remove(); if (back) back.remove(); removeStyle();
    try { ctx.dom.cleanup(); } catch { /* ignore */ }
  };
}
