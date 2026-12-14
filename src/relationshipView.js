// Relationship view: a popup showing relationships as a Full Directional Web (force-directed, dual curved arrows,
// multi-hop cross-edges, draggable nodes + inspector) or a redesigned Tree (hero card, breadcrumbs, search/filters,
// disposition bars, asymmetric mutual readouts, collapsible branches & depth-2 sub-trees).
// Works for any NPC AND for You ("user", mirroring how everyone feels about you).

import { USER_REF, api, avatarHtml, closePopovers, ctx, esc, injectStyle, lib, openCard, openInstanceEditor, personaAvatar, storedRels } from './host.js';
import { attitudeColor, buildFullRelationshipWeb, layoutForceWeb } from './relationshipGraph.js';
import { dispositionOf, relationshipDrift, relationshipFeeling, relationshipTypeNames, reverseRelationshipType } from './relationships.js';
import { dispositionConfig, feelingNames, save, settings } from './settings.js';

const VIEW_STYLE = `
.npcb-relview{display:flex;flex-direction:column;gap:10px;text-align:left}
.npcb-relview-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--SmartThemeBorderColor,#3a3d46)}
.npcb-relview-head .menu_button{width:auto;margin:0}
.npcb-relview-crumbs{display:flex;align-items:center;gap:5px;font-size:.82em;opacity:.85;flex-wrap:wrap}
.npcb-relview-crumb{cursor:pointer;text-decoration:underline;opacity:.8}
.npcb-relview-crumb:hover{opacity:1}
.npcb-relview-crumb.cur{cursor:default;text-decoration:none;font-weight:700;opacity:1}
.npcb-relview-seg{display:inline-flex;border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-radius:7px;overflow:hidden}
.npcb-relview-seg .menu_button{border:0;border-radius:0;opacity:.65;padding:4px 9px;font-size:.82em}
.npcb-relview-seg .menu_button.on{opacity:1;font-weight:600;background:var(--black30a,rgba(0,0,0,.35))}
.npcb-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:0 0 auto}

/* Root hero card */
.npcb-rv-hero{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;border:1px solid var(--SmartThemeBorderColor,#3a3d46);background:rgba(255,255,255,.03)}
.npcb-rv-hero-who{display:flex;align-items:center;gap:10px;min-width:0}
.npcb-rv-hero-stats{display:flex;align-items:center;gap:14px;font-size:.82em}
.npcb-rv-stat{text-align:center;line-height:1.15}
.npcb-rv-stat b{display:block;font-size:1.15em}
.npcb-rv-stat small{opacity:.65;font-size:.85em}
.npcb-rv-pill{display:inline-flex;align-items:center;gap:4px;font-size:.74em;padding:1px 7px;border-radius:999px;border:1px solid var(--SmartThemeBorderColor,#3a3d46);background:rgba(0,0,0,.2)}
.npcb-rv-pill.inscene{border-color:rgba(144,190,109,.5);color:#90be6d;background:rgba(144,190,109,.12)}
.npcb-rv-pill.asym{border-color:rgba(233,196,106,.5);color:#e9c46a;background:rgba(233,196,106,.12)}
.npcb-rv-pill.drift-new{border-color:rgba(142,202,230,.5);color:#8ecae6;background:rgba(142,202,230,.12)}
.npcb-rv-pill.drift-up{border-color:rgba(144,190,109,.5);color:#90be6d;background:rgba(144,190,109,.12)}
.npcb-rv-pill.drift-down{border-color:rgba(239,71,111,.5);color:#ef476f;background:rgba(239,71,111,.12)}

/* Tree toolbar & branches */
.npcb-rt-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.npcb-rt-bar .text_pole{margin:0}
.npcb-rt-search{flex:1 1 180px;min-width:140px}
.npcb-rt-sort{width:auto}
.npcb-rt-filters{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.npcb-rt-filters .menu_button{width:auto;margin:0;padding:4px 8px;font-size:.8em;opacity:.7}
.npcb-rt-filters .menu_button.on{opacity:1;font-weight:600;outline:1px solid var(--SmartThemeQuoteColor,#8ecae6)}
.npcb-rt-group-hd{display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 2px;user-select:none}
.npcb-rt-group-hd .npcb-rt-gtitle{font-size:.78em;font-weight:700;text-transform:uppercase;letter-spacing:.05em;opacity:.75}
.npcb-rt-group-hd .npcb-rt-gline{flex:1;height:1px;background:var(--SmartThemeBorderColor,#3a3d46);opacity:.6}
.npcb-rt-branch{position:relative;padding-left:22px;display:flex;flex-direction:column;gap:8px;margin-bottom:8px}
.npcb-rt-branch::before{content:"";position:absolute;left:9px;top:0;bottom:18px;width:2px;background:var(--SmartThemeBorderColor,#3a3d46);border-radius:1px}
.npcb-rt-node-wrap{position:relative}
.npcb-rt-node-wrap::before{content:"";position:absolute;left:-13px;top:22px;width:13px;height:2px;background:var(--SmartThemeBorderColor,#3a3d46)}
.npcb-rt-card{border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-left:3px solid var(--rt-c,#8a8f9c);border-radius:10px;padding:9px 11px;background:rgba(255,255,255,.03);display:flex;flex-direction:column;gap:6px}
.npcb-rt-card:hover{border-color:var(--SmartThemeQuoteColor,#8ecae6);border-left-color:var(--rt-c,#8a8f9c)}
.npcb-rt-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap}
.npcb-rt-who{display:flex;align-items:flex-start;gap:9px;min-width:0;flex:1}
.npcb-rt-who-txt{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px}
.npcb-rt-name-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.npcb-rt-meter{display:flex;align-items:center;gap:8px;max-width:300px}
.npcb-rt-track{flex:1;height:7px;border-radius:999px;background:rgba(0,0,0,.35);border:1px solid var(--SmartThemeBorderColor,#3a3d46);overflow:hidden;min-width:80px}
.npcb-rt-fill{height:100%;border-radius:999px}
.npcb-rt-acts{display:flex;align-items:center;gap:5px;flex-shrink:0}
.npcb-rt-acts .menu_button{width:auto;margin:0;padding:4px 8px;font-size:.8em}
.npcb-rt-note{font-size:.84em;opacity:.8;margin:0;line-height:1.35}
.npcb-rt-mutual{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--SmartThemeBorderColor,#3a3d46);font-size:.8em}
.npcb-rt-sub{position:relative;margin-left:18px;padding-left:16px;margin-top:6px;display:flex;flex-direction:column;gap:5px}
.npcb-rt-sub::before{content:"";position:absolute;left:5px;top:0;bottom:14px;width:1.5px;background:var(--SmartThemeBorderColor,#3a3d46);opacity:.7}
.npcb-rt-sub-item{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:8px;border:1px solid var(--SmartThemeBorderColor,#3a3d46);background:rgba(0,0,0,.18);font-size:.83em}
.npcb-rt-sub-item::before{content:"";position:absolute;left:-12px;top:50%;width:11px;height:1.5px;background:var(--SmartThemeBorderColor,#3a3d46);opacity:.7}
.npcb-rt-sub-item .menu_button{width:auto;margin:0;padding:2px 7px;font-size:.85em}

/* Full Directional Web */
.npcb-rw-grid{display:grid;grid-template-columns:1fr 270px;gap:10px;align-items:start}
@media (max-width: 820px){.npcb-rw-grid{grid-template-columns:1fr}}
.npcb-rw-stage{position:relative;border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-radius:10px;background:rgba(0,0,0,.18);overflow:hidden}
.npcb-rw-svg{display:block;width:100%;height:460px;touch-action:none;user-select:none;cursor:grab}
.npcb-rw-svg.panning{cursor:grabbing}
.npcb-rw-node{cursor:grab}
.npcb-rw-node.dragging{cursor:grabbing}
.npcb-rw-edge{cursor:pointer}
.npcb-rw-hint{position:absolute;left:8px;top:8px;font-size:.72em;opacity:.75;padding:3px 7px;border-radius:6px;background:var(--SmartThemeBlurTintColor,rgba(20,22,26,.85));border:1px solid var(--SmartThemeBorderColor,#3a3d46);pointer-events:none}
.npcb-rw-zoom{position:absolute;right:8px;bottom:8px;display:flex;gap:4px;z-index:2}
.npcb-rw-zoom .menu_button{width:auto;margin:0;padding:4px 8px;font-size:.8em}
.npcb-rw-insp{border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-radius:10px;padding:10px;background:rgba(255,255,255,.03);display:flex;flex-direction:column;gap:8px;max-height:460px;overflow-y:auto}
.npcb-rw-insp-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:6px;border-bottom:1px solid var(--SmartThemeBorderColor,#3a3d46)}
.npcb-rw-insp-row{border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-radius:8px;padding:7px 8px;background:rgba(0,0,0,.18);display:flex;flex-direction:column;gap:4px;font-size:.82em;cursor:pointer}
.npcb-rw-insp-row:hover{border-color:var(--SmartThemeQuoteColor,#8ecae6)}
.npcb-rw-insp-line{display:flex;align-items:center;justify-content:space-between;gap:6px}
.npcb-relview-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:.78em;opacity:.85;border-top:1px solid var(--SmartThemeBorderColor,#3a3d46);padding-top:6px}
`;

function initialsOf(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : String(name || '?').slice(0, 2).toUpperCase();
}

/** Where people and their relationships come from: this chat (its instances) or the Library (templates). */
function makeSource(mode, root, rootRels) {
    const scene = mode === 'chat' ? api.getChatScene() : null;
    const you = () => {
        const url = personaAvatar();
        return { id: USER_REF, name: mode === 'chat' ? (ctx().name1 || 'You') : 'You', card: url ? { portrait: url, color: '#8ecae6' } : { color: '#8ecae6' }, role: 'You (Persona)', sub: 'you', inScene: mode === 'chat', isUser: true };
    };
    const person = (id) => {
        if (id === USER_REF) return you();
        if (scene) {
            const i = scene.instances[id];
            if (i) return { id, name: i.name, card: i, role: i.traits?.role || i.description || '', inScene: scene.active.includes(id), sub: scene.active.includes(id) ? 'in scene' : 'off-scene' };
            const t = lib()[id];
            return { id, name: t?.name ?? id, card: t ?? null, role: t?.traits?.role || t?.description || '', inScene: false, sub: t ? 'not met in this chat' : 'unknown' };
        }
        const t = lib()[id];
        return { id, name: t?.name ?? id, card: t ?? null, role: t?.traits?.role || t?.description || '', inScene: false, sub: t?.folder || (t ? '' : 'not in the library') };
    };
    const allIds = () => {
        const set = new Set([USER_REF]);
        if (root) set.add(root);
        if (scene) {
            // In chat mode, seed strictly from this chat's instances so unrelated Library cards from other
            // scenarios are never pulled in; uninstanced people linked by this chat's cast are still traversed via relsOf().
            for (const id of Object.keys(scene.instances || {})) set.add(id);
        } else {
            for (const id of Object.keys(lib() || {})) set.add(id);
        }
        return [...set];
    };
    const relsOf = (id) => {
        if (id === root && root !== USER_REF && Array.isArray(rootRels)) return rootRels;
        if (id === USER_REF) return [];
        if (scene) {
            if (scene.instances[id]) return storedRels(scene.instances[id]);
            const t = lib()[id];
            return t && !t.auto ? storedRels(t) : [];
        }
        return storedRels(lib()[id]);
    };
    /** Mirrored incoming relationships toward `targetId` (used when viewing the Tree centered on You). */
    const incomingTo = (targetId) => {
        const out = [];
        for (const fromId of allIds()) {
            if (fromId === targetId || fromId === USER_REF) continue;
            const hit = (relsOf(fromId) || []).find(r => r?.to === targetId);
            if (hit) out.push({ from: fromId, rel: hit });
        }
        return out;
    };
    const canOpen = (id) => (id !== USER_REF && (scene ? scene.active.includes(id) : !!lib()[id]));
    return { scene, person, allIds, relsOf, incomingTo, canOpen };
}

/**
 * Open the Relationship View popup.
 *   root      the person in the centre (an NPC id, or USER_REF for You)
 *   rootRels  their relationships right now (the editor's draft, so unsaved changes show)
 *   mode      'chat' (this chat's instances) or 'library' (templates)
 */
export async function openRelationshipView({ root, rootRels, mode = 'chat' }) {
    injectStyle('npcb_relview_style', VIEW_STYLE);
    const c = ctx();
    const s = settings();
    const src = makeSource(mode, root, rootRels);
    const st = {
        center: root,
        history: [root],
        layout: s.relViewLayout === 'tree' ? 'tree' : 'web',
        depth: Number(s.relViewDepth) === 1 ? 1 : 2,
        webScope: ['1', '2', 'all'].includes(String(s.relViewScope)) ? String(s.relViewScope) : 'all',
        showLabels: s.relViewLabels !== false,
        // Tree UI state
        query: '',
        filter: 'all',
        sort: 'type',
        collapsedGroups: new Set(),
        expandedKids: new Set(),
        // Web UI state
        selectedNode: root,
        selectedEdge: null,
        hoverNode: null,
        hoverEdge: null,
        positions: new Map(),
        view: { x: 0, y: 0, k: 1 },
    };

    const disp = dispositionConfig();
    const feelings = feelingNames();
    const typeOrder = relationshipTypeNames(s.relationshipTypes);
    const feeling = (r) => relationshipFeeling(r, disp);
    const dispVal = (r) => (disp ? dispositionOf(r, disp.start) : null);
    const feelingText = (r) => (disp ? `${feeling(r)} · ${dispVal(r)}` : (feeling(r) || '—'));
    const colorOf = (r) => attitudeColor(feeling(r), feelings);
    const scoreOf = (r) => (disp ? dispVal(r) : Math.max(0, feelings.indexOf(feeling(r))));

    const box = $('<div class="npcb-relview"></div>');

    const focusPerson = (id, { resetLayout = false } = {}) => {
        if (!id || id === st.center) return;
        const idx = st.history.indexOf(id);
        if (idx >= 0) st.history = st.history.slice(0, idx + 1);
        else st.history.push(id);
        st.center = id;
        st.selectedNode = id;
        st.selectedEdge = null;
        st.expandedKids.clear();
        if (resetLayout) { st.positions.clear(); st.view = { x: 0, y: 0, k: 1 }; }
        draw(resetLayout);
    };

    const mutualOf = (fromId, toId) => (src.relsOf(toId) || []).find(r => r?.to === fromId) || null;

    /** Direct relationship entries for Tree view: for an NPC, their outgoing list; for You, mirrored incoming NPC relationships. */
    const treeEntriesFor = (centerId) => {
        if (centerId === USER_REF) {
            return src.incomingTo(USER_REF).map(({ from, rel }) => ({
                otherId: from,
                rel,
                mirrored: true, // NPC -> You
                back: null,
            }));
        }
        return (src.relsOf(centerId) || []).filter(r => r?.to && r.to !== centerId).map(rel => ({
            otherId: rel.to,
            rel,
            mirrored: false,
            back: mutualOf(centerId, rel.to),
        }));
    };

    // ==================== TREE VIEW ====================
    const renderTreeHtml = () => {
        const me = src.person(st.center);
        const entries = treeEntriesFor(st.center);
        const mutualCount = entries.filter(e => !!e.back).length;
        const avgDisp = disp && entries.length ? Math.round(entries.reduce((a, e) => a + dispVal(e.rel), 0) / entries.length) : null;
        const isRootChat = st.center === root && mode === 'chat';

        const hero = `<div class="npcb-rv-hero">
            <div class="npcb-rv-hero-who">
                ${avatarHtml(me.card, me.name, 'npcb-ava-md')}
                <div>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <b>${esc(me.name)}</b>
                        ${me.inScene ? '<span class="npcb-rv-pill inscene">In scene</span>' : (me.sub ? `<span class="npcb-rv-pill">${esc(me.sub)}</span>` : '')}
                        ${st.center === USER_REF ? '<span class="npcb-rv-pill">Mirrored from NPCs</span>' : ''}
                    </div>
                    ${me.role ? `<small class="npcb-dim">${esc(me.role)}</small>` : ''}
                </div>
            </div>
            <div class="npcb-rv-hero-stats">
                <div class="npcb-rv-stat"><b>${entries.length}</b><small>${st.center === USER_REF ? 'Know you' : 'Direct'}</small></div>
                ${st.center !== USER_REF ? `<div class="npcb-rv-stat"><b>${mutualCount}</b><small>Mutual</small></div>` : ''}
                ${avgDisp !== null ? `<div class="npcb-rv-stat"><b style="color:${colorOf({ disposition: avgDisp })}">${avgDisp}</b><small>Avg disp.</small></div>` : ''}
            </div>
        </div>`;

        const toolbar = `<div class="npcb-rt-bar">
            <input type="search" class="text_pole npcb-rt-search" value="${esc(st.query)}" placeholder="Search by name, role, type, or note…">
            <div class="npcb-rt-filters">
                ${[['all', 'All'], ['inScene', 'In scene'], ...(st.center !== USER_REF ? [['mutual', 'Mutual ⇄']] : []), ...(mode === 'chat' ? [['drifted', 'New / Changed']] : [])].map(([k, lbl]) =>
                    `<div class="menu_button npcb-rt-filter${st.filter === k ? ' on' : ''}" data-filter="${k}">${lbl}</div>`).join('')}
            </div>
            <select class="text_pole npcb-rt-sort">
                <option value="type" ${st.sort === 'type' ? 'selected' : ''}>Group by type</option>
                <option value="high" ${st.sort === 'high' ? 'selected' : ''}>Highest feeling</option>
                <option value="low" ${st.sort === 'low' ? 'selected' : ''}>Lowest feeling</option>
                <option value="name" ${st.sort === 'name' ? 'selected' : ''}>A → Z</option>
            </select>
        </div>`;

        const q = st.query.trim().toLowerCase();
        const filtered = entries.filter(e => {
            const target = src.person(e.otherId);
            const drift = mode === 'chat' ? relationshipDrift(e.rel) : '';
            if (st.filter === 'inScene' && !target.inScene) return false;
            if (st.filter === 'mutual' && !e.back) return false;
            if (st.filter === 'drifted' && !drift) return false;
            if (q) {
                const hay = `${target.name} ${target.role} ${e.rel.type || ''} ${feeling(e.rel)} ${e.rel.note || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (!filtered.length) {
            return `${hero}${toolbar}<div class="npcb-empty">${entries.length ? 'No matching relationships.' : 'No relationships yet.'}</div>`;
        }

        let groups = [];
        if (st.sort === 'type') {
            const ord = (t) => { const i = typeOrder.indexOf(t); return i >= 0 ? i : t ? typeOrder.length : typeOrder.length + 1; };
            const map = new Map();
            for (const e of filtered) {
                const t = e.rel.type || '';
                if (!map.has(t)) map.set(t, []);
                map.get(t).push(e);
            }
            groups = [...map.entries()].sort((a, b) => ord(a[0]) - ord(b[0]) || a[0].localeCompare(b[0]))
                .map(([t, items]) => ({ key: t || '__none__', title: t || 'No type', items }));
        } else {
            const sorted = [...filtered].sort((a, b) => {
                if (st.sort === 'high') return scoreOf(b.rel) - scoreOf(a.rel);
                if (st.sort === 'low') return scoreOf(a.rel) - scoreOf(b.rel);
                return src.person(a.otherId).name.localeCompare(src.person(b.otherId).name);
            });
            const titles = { high: 'Highest to lowest feeling', low: 'Lowest to highest feeling', name: 'Alphabetical' };
            groups = [{ key: st.sort, title: titles[st.sort], items: sorted }];
        }

        const renderNode = (e) => {
            const target = src.person(e.otherId);
            const r = e.rel;
            const col = colorOf(r);
            const dVal = dispVal(r);
            const drift = (isRootChat || st.center === USER_REF) && mode === 'chat' ? relationshipDrift(r) : '';
            const delta = drift === 'changed' && disp && Number.isFinite(r.origin?.disposition) ? dVal - r.origin.disposition : 0;
            const driftBadge = drift === 'new'
                ? '<span class="npcb-rv-pill drift-new">New in chat</span>'
                : drift === 'changed'
                    ? `<span class="npcb-rv-pill ${delta < 0 ? 'drift-down' : 'drift-up'}">${delta ? (delta > 0 ? `+${delta}` : delta) : 'Changed'} in chat</span>`
                    : '';

            const meter = disp
                ? `<div class="npcb-rt-meter"><div class="npcb-rt-track"><div class="npcb-rt-fill" style="width:${dVal}%;background:${col}"></div></div><span style="font-size:.82em;font-weight:600;color:${col};white-space:nowrap">${esc(feelingText(r))}</span></div>`
                : `<span style="display:inline-flex;align-items:center;gap:5px;font-size:.82em;font-weight:600;color:${col}"><span class="npcb-dot" style="background:${col}"></span>${esc(feeling(r) || '—')}</span>`;

            const kids = st.depth >= 2 && e.otherId !== USER_REF
                ? (src.relsOf(e.otherId) || []).filter(k => k?.to && k.to !== st.center && k.to !== e.otherId)
                : [];
            const kidsOpen = st.expandedKids.has(e.otherId);

            let mutualHtml = '';
            if (e.back) {
                const bCol = colorOf(e.back);
                const asym = disp ? Math.abs(dispVal(e.back) - dVal) >= 15 : feeling(e.back) !== feeling(r);
                mutualHtml = `<div class="npcb-rt-mutual">
                    <span class="npcb-dim">⇄ <b>${esc(target.name)}</b> feels back:</span>
                    <span style="display:inline-flex;align-items:center;gap:4px;font-weight:600;color:${bCol}"><span class="npcb-dot" style="background:${bCol}"></span>${esc(feelingText(e.back))}</span>
                    ${e.back.type ? `<span class="npcb-rv-pill">${esc(e.back.type)}</span>` : ''}
                    ${asym ? '<span class="npcb-rv-pill asym">Asymmetric</span>' : ''}
                </div>`;
            }

            const kidsHtml = kids.length && kidsOpen ? `<div class="npcb-rt-sub">${kids.map(k => {
                const kp = src.person(k.to);
                const kCol = colorOf(k);
                return `<div class="npcb-rt-sub-item">
                    <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1">
                        ${avatarHtml(kp.card, kp.name, 'npcb-ava-sm')}
                        <div style="min-width:0">
                            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                                <b>${esc(kp.name)}</b>
                                ${k.type ? `<span class="npcb-rv-pill">${esc(k.type)}</span>` : ''}
                                <span style="display:inline-flex;align-items:center;gap:4px;font-weight:600;color:${kCol}"><span class="npcb-dot" style="background:${kCol}"></span>${esc(feelingText(k))}</span>
                            </div>
                            ${k.note ? `<small class="npcb-dim" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:420px">${esc(k.note)}</small>` : ''}
                        </div>
                    </div>
                    <div class="menu_button npcb-rt-focus" data-id="${esc(k.to)}">Focus →</div>
                </div>`;
            }).join('')}</div>` : '';

            return `<div class="npcb-rt-node-wrap">
                <div class="npcb-rt-card" style="--rt-c:${col}">
                    <div class="npcb-rt-top">
                        <div class="npcb-rt-who">
                            ${avatarHtml(target.card, target.name, 'npcb-ava-sm')}
                            <div class="npcb-rt-who-txt">
                                <div class="npcb-rt-name-row">
                                    <b>${esc(target.name)}</b>
                                    ${r.type ? `<span class="npcb-rv-pill">${esc(r.type)}</span>` : ''}
                                    ${target.inScene ? '<span class="npcb-rv-pill inscene">In scene</span>' : ''}
                                    ${driftBadge}
                                </div>
                                ${target.role ? `<small class="npcb-dim">${esc(target.role)}</small>` : ''}
                                ${meter}
                            </div>
                        </div>
                        <div class="npcb-rt-acts">
                            ${kids.length ? `<div class="menu_button npcb-rt-kids" data-id="${esc(e.otherId)}">${kids.length} link${kids.length === 1 ? '' : 's'} ${kidsOpen ? '▴' : '▾'}</div>` : ''}
                            <div class="menu_button npcb-rt-focus" data-id="${esc(e.otherId)}">Focus →</div>
                        </div>
                    </div>
                    ${r.note ? `<p class="npcb-rt-note">${esc(r.note)}</p>` : ''}
                    ${mutualHtml}
                </div>
                ${kidsHtml}
            </div>`;
        };

        const body = groups.map(gr => {
            const collapsed = st.collapsedGroups.has(gr.key);
            return `<div>
                <div class="npcb-rt-group-hd" data-group="${esc(gr.key)}">
                    <span class="npcb-dim">${collapsed ? '▸' : '▾'}</span>
                    <span class="npcb-rt-gtitle">${esc(gr.title)}</span>
                    <span class="npcb-rv-pill">${gr.items.length}</span>
                    <span class="npcb-rt-gline"></span>
                </div>
                ${collapsed ? '' : `<div class="npcb-rt-branch">${gr.items.map(renderNode).join('')}</div>`}
            </div>`;
        }).join('');

        return `${hero}${toolbar}${body}`;
    };

    // ==================== FULL DIRECTIONAL WEB VIEW ====================
    let lastWebGraph = null;

    const buildWebSvgInner = (L) => {
        const at = new Map(L.nodes.map(n => [n.id, n]));
        const focusNode = st.hoverNode || st.selectedNode;
        const focusEdge = st.hoverEdge || st.selectedEdge;

        const colors = [...new Set(L.edges.map(e => colorOf(e.rel)))];
        const markers = colors.map(col => {
            const cid = 'npcbr_arr_' + col.replace('#', '');
            return `<marker id="${cid}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="${col}"></path></marker>`;
        }).join('');

        const clips = L.nodes.map(n => {
            const r = n.id === st.center ? 28 : 22;
            return `<clipPath id="npcbr_clip_${esc(n.id).replace(/[^a-zA-Z0-9_-]/g, '_')}"><circle cx="0" cy="0" r="${r - 2}"></circle></clipPath>`;
        }).join('');

        let edgesSvg = '';
        let labelsSvg = '';
        for (const e of L.edges) {
            const a = at.get(e.from), b = at.get(e.to);
            if (!a || !b) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ux = dx / dist, uy = dy / dist;
            const nx = -uy, ny = ux; // perpendicular: A->B and B->A bow to opposite sides!
            const rStart = e.from === st.center ? 32 : 26;
            const rEnd = (e.to === st.center ? 32 : 26) + 6;
            const shift = e.dual ? 8 : 0;
            const sx = a.x + ux * rStart + nx * shift;
            const sy = a.y + uy * rStart + ny * shift;
            const ex = b.x - ux * rEnd + nx * shift;
            const ey = b.y - uy * rEnd + ny * shift;
            const curve = e.dual ? Math.min(44, Math.max(24, dist * 0.17)) : 0;
            const cx = (sx + ex) / 2 + nx * curve;
            const cy = (sy + ey) / 2 + ny * curve;
            const mx = 0.25 * sx + 0.5 * cx + 0.25 * ex;
            const my = 0.25 * sy + 0.5 * cy + 0.25 * ey;

            const col = colorOf(e.rel);
            const cid = 'npcbr_arr_' + col.replace('#', '');
            const isThis = focusEdge && focusEdge.from === e.from && focusEdge.to === e.to;
            const touches = focusNode && (e.from === focusNode || e.to === focusNode);
            const active = isThis || (!focusEdge && touches);
            const dimmed = (focusEdge && !isThis) || (!focusEdge && focusNode && !touches);

            const dPath = e.dual ? `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}` : `M ${sx} ${sy} L ${ex} ${ey}`;
            const op = isThis ? 1 : (dimmed ? 0.16 : 0.92);
            const sw = isThis ? 3.4 : (active ? 2.6 : 2);

            edgesSvg += `<g class="npcb-rw-edge" data-from="${esc(e.from)}" data-to="${esc(e.to)}">
                <path d="${dPath}" fill="none" stroke="transparent" stroke-width="14"></path>
                <path d="${dPath}" fill="none" stroke="${col}" stroke-width="${sw}" opacity="${op}" marker-end="url(#${cid})"></path>
            </g>`;

            const showLbl = st.showLabels ? !dimmed : (isThis || active);
            if (showLbl) {
                const asSender = e.rel.type ? reverseRelationshipType(e.rel.type, s.relationshipTypes) : '';
                const txt = asSender || feeling(e.rel) || '—';
                const w = Math.max(54, txt.length * 6.6 + 16);
                labelsSvg += `<g class="npcb-rw-edge" data-from="${esc(e.from)}" data-to="${esc(e.to)}" transform="translate(${mx}, ${my})" opacity="${isThis ? 1 : 0.94}">
                    <rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="10" fill="var(--SmartThemeBlurTintColor,#1b1d23)" stroke="${col}" stroke-width="${isThis ? 1.8 : 1.1}"></rect>
                    <text x="0" y="3.5" text-anchor="middle" font-size="11" font-weight="600" fill="${col}">${esc(txt)}</text>
                </g>`;
            }
        }

        const nodesSvg = L.nodes.map(n => {
            const p = src.person(n.id);
            const isRoot = n.id === st.center;
            const isSel = n.id === st.selectedNode;
            const r = isRoot ? 28 : 22;
            const ring = p.card?.color || '#8a8f9c';
            const connected = !focusNode || n.id === focusNode || L.edges.some(e => (e.from === focusNode && e.to === n.id) || (e.to === focusNode && e.from === n.id));
            const op = focusEdge ? (n.id === focusEdge.from || n.id === focusEdge.to ? 1 : 0.3) : (connected ? 1 : 0.35);
            const clipId = `npcbr_clip_${esc(n.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            const img = p.card?.portrait
                ? `<image href="${esc(p.card.portrait)}" x="${-(r - 2)}" y="${-(r - 2)}" width="${(r - 2) * 2}" height="${(r - 2) * 2}" preserveAspectRatio="xMidYMin slice" clip-path="url(#${clipId})"></image>`
                : `<text y="5" text-anchor="middle" font-size="${isRoot ? 14 : 12}" font-weight="700" fill="${esc(ring)}">${esc(initialsOf(p.name))}</text>`;

            return `<g class="npcb-rw-node" data-id="${esc(n.id)}" transform="translate(${n.x}, ${n.y})" opacity="${op}">
                ${isSel ? `<circle r="${r + 5}" fill="none" stroke="var(--SmartThemeQuoteColor,#8ecae6)" stroke-width="2" stroke-dasharray="4 3"></circle>` : ''}
                <circle r="${r}" fill="var(--SmartThemeBlurTintColor,#1b1d23)" stroke="${esc(ring)}" stroke-width="${isRoot ? 3.2 : 2.3}"></circle>
                ${img}
                ${p.inScene ? `<circle cx="${r * 0.72}" cy="${r * 0.72}" r="5" fill="#90be6d" stroke="#1b1d23" stroke-width="1.8"></circle>` : ''}
                <text y="${r + 15}" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--SmartThemeBodyColor,#e8e8e8)">${esc(p.name)}</text>
            </g>`;
        }).join('');

        return `<defs>${markers}${clips}</defs>
            <g class="npcb-rw-vp" transform="translate(${st.view.x}, ${st.view.y}) scale(${st.view.k})">
                <g>${edgesSvg}</g>
                <g>${labelsSvg}</g>
                <g>${nodesSvg}</g>
            </g>`;
    };

    const buildWebSvg = (L) => `<svg class="npcb-rw-svg" viewBox="0 0 ${L.w} ${L.h}">${buildWebSvgInner(L)}</svg>`;

    const renderInspectorHtml = (L) => {
        const poss = (name) => (name === 'You' ? 'your' : (String(name || '').endsWith('s') ? `${name}'` : `${name}'s`));
        const relSentence = (fromName, toName, type) => {
            if (!type) return `${fromName} → ${toName}`;
            const roleOfFrom = reverseRelationshipType(type, s.relationshipTypes);
            const verb = fromName === 'You' ? 'are' : 'is';
            return `${fromName} ${verb} ${poss(toName)} ${roleOfFrom}`;
        };
        if (st.selectedEdge) {
            const e = L.edges.find(x => x.from === st.selectedEdge.from && x.to === st.selectedEdge.to);
            if (e) {
                const a = src.person(e.from), b = src.person(e.to);
                const rev = L.edges.find(x => x.from === e.to && x.to === e.from);
                const card = (fromP, toP, rel) => {
                    const col = colorOf(rel);
                    const dv = dispVal(rel);
                    return `<div class="npcb-rw-insp-row" style="border-left:3px solid ${col};cursor:default">
                        <b>${esc(relSentence(fromP.name, toP.name, rel.type))}</b>
                        <div class="npcb-rw-insp-line">
                            <span class="npcb-dim">${esc(fromP.name)} feels:</span>
                            <span style="font-weight:700;color:${col}">${esc(feelingText(rel))}</span>
                        </div>
                        ${disp ? `<div class="npcb-rt-track"><div class="npcb-rt-fill" style="width:${dv}%;background:${col}"></div></div>` : ''}
                        ${rel.note ? `<small class="npcb-dim">${esc(rel.note)}</small>` : ''}
                    </div>`;
                };
                return `<div class="npcb-rw-insp-hd">
                    <b>Link details</b>
                    <div class="menu_button npcb-rw-clear-edge" style="width:auto;margin:0;padding:2px 7px;font-size:.8em">Back</div>
                </div>
                ${card(a, b, e.rel)}
                ${rev ? card(b, a, rev.rel) : `<small class="npcb-dim">One-way link (${esc(b.name)} has no recorded opinion back).</small>`}`;
            }
        }

        const nid = st.selectedNode && L.nodes.some(n => n.id === st.selectedNode) ? st.selectedNode : st.center;
        const p = src.person(nid);
        const outgoing = L.edges.filter(e => e.from === nid);
        const incoming = L.edges.filter(e => e.to === nid);
        const neighbors = [...new Set([...outgoing.map(e => e.to), ...incoming.map(e => e.from)])];

        return `<div class="npcb-rw-insp-hd">
            <div style="display:flex;align-items:center;gap:8px;min-width:0">
                ${avatarHtml(p.card, p.name, 'npcb-ava-sm')}
                <div style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}</b><small class="npcb-dim">${esc(p.role || p.sub)}</small></div>
            </div>
            ${nid !== st.center ? `<div class="menu_button npcb-rw-anchor" data-id="${esc(nid)}" style="width:auto;margin:0;padding:3px 7px;font-size:.78em">Set center</div>` : ''}
        </div>
        <small class="npcb-dim">${L.nodes.length} people · ${L.edges.length} directional links</small>
        ${neighbors.length ? neighbors.map(oid => {
            const other = src.person(oid);
            const outE = outgoing.find(e => e.to === oid);
            const inE = incoming.find(e => e.from === oid);
            const asym = outE && inE && (disp ? Math.abs(dispVal(outE.rel) - dispVal(inE.rel)) >= 15 : feeling(outE.rel) !== feeling(inE.rel));
            return `<div class="npcb-rw-insp-row npcb-rw-pick" data-id="${esc(oid)}">
                <div class="npcb-rw-insp-line"><b>${esc(other.name)}</b>${asym ? '<span class="npcb-rv-pill asym">Asymmetric</span>' : ''}</div>
                ${outE ? `<div class="npcb-rw-insp-line"><span class="npcb-dim">${esc(relSentence(p.name, other.name, outE.rel.type))}</span><span style="font-weight:600;color:${colorOf(outE.rel)}">${esc(feelingText(outE.rel))}</span></div>` : ''}
                ${inE ? `<div class="npcb-rw-insp-line"><span class="npcb-dim">${esc(relSentence(other.name, p.name, inE.rel.type))}</span><span style="font-weight:600;color:${colorOf(inE.rel)}">${esc(feelingText(inE.rel))}</span></div>` : ''}
            </div>`;
        }).join('') : '<div class="npcb-empty">No links for this person.</div>'}`;
    };

    const renderWebHtml = (forceReset = false) => {
        const maxDepth = st.webScope === 'all' ? Infinity : Number(st.webScope);
        const g = buildFullRelationshipWeb(st.center, { allIds: src.allIds(), relsOf: src.relsOf, maxDepth });
        if (!g.edges.length) return '<div class="npcb-empty">No relationships yet.</div>';
        const L = layoutForceWeb(g, { w: 900, h: 560, existing: st.positions, forceReset });
        for (const n of L.nodes) st.positions.set(n.id, { x: n.x, y: n.y });
        lastWebGraph = L;

        return `<div class="npcb-rw-grid">
            <div class="npcb-rw-stage">
                ${buildWebSvg(L)}
                <div class="npcb-rw-hint">Drag nodes · Drag canvas to pan · Scroll to zoom · Click node or arrow to inspect</div>
                <div class="npcb-rw-zoom">
                    <div class="menu_button" data-zoom="relayout" title="Re-layout graph"><i class="fa-solid fa-diagram-project"></i></div>
                    <div class="menu_button" data-zoom="in" title="Zoom in"><i class="fa-solid fa-plus"></i></div>
                    <div class="menu_button" data-zoom="out" title="Zoom out"><i class="fa-solid fa-minus"></i></div>
                    <div class="menu_button" data-zoom="reset" title="Reset view"><i class="fa-solid fa-expand"></i></div>
                </div>
            </div>
            <div class="npcb-rw-insp">${renderInspectorHtml(L)}</div>
        </div>`;
    };

    const refreshWebOnly = () => {
        if (st.layout !== 'web' || !lastWebGraph) return;
        const L = {
            ...lastWebGraph,
            nodes: lastWebGraph.nodes.map(n => {
                const p = st.positions.get(n.id);
                return (p && Number.isFinite(p.x) && Number.isFinite(p.y)) ? { ...n, x: p.x, y: p.y } : n;
            }),
        };
        lastWebGraph = L;
        const svgEl = box.find('.npcb-rw-svg')[0];
        if (svgEl) svgEl.innerHTML = buildWebSvgInner(L);
        box.find('.npcb-rw-insp').html(renderInspectorHtml(L));
    };

    const draw = (forceReset = false) => {
        const seg = (act, items) => `<div class="npcb-relview-seg">${items.map(([v, t, on]) => `<div class="menu_button ${on ? 'on' : ''}" data-act="${act}" data-v="${v}">${t}</div>`).join('')}</div>`;
        const crumbs = st.history.map((id, i) => {
            const p = src.person(id);
            const cur = i === st.history.length - 1;
            return `${i > 0 ? '<span class="npcb-dim">›</span>' : ''}<span class="npcb-relview-crumb${cur ? ' cur' : ''}" data-crumb="${esc(id)}">${esc(p.name)}</span>`;
        }).join('');

        const controls = st.layout === 'web'
            ? `${seg('scope', [['1', '1 Hop', st.webScope === '1'], ['2', '2 Hops', st.webScope === '2'], ['all', 'Full Web', st.webScope === 'all']])}
               <label class="checkbox_label" style="margin:0;font-size:.82em"><input type="checkbox" class="npcb-rw-lbls" ${st.showLabels ? 'checked' : ''}> Labels</label>`
            : seg('depth', [[1, 'Direct', st.depth === 1], [2, '+ Their links', st.depth === 2]]);

        box.html(`<div class="npcb-relview-head">
                <div class="npcb-relview-crumbs">${crumbs}</div>
                <small class="npcb-dim">· ${mode === 'chat' ? 'this chat' : 'starting'}</small>
                <span class="npcb-spacer" style="flex:1"></span>
                ${st.center !== root && src.canOpen(st.center) ? '<div class="menu_button" data-act="open" title="Open this card"><i class="fa-solid fa-id-card"></i> Open card</div>' : ''}
                ${controls}
                ${seg('layout', [['web', '<i class="fa-solid fa-circle-nodes"></i> Web', st.layout === 'web'], ['tree', '<i class="fa-solid fa-sitemap"></i> Tree', st.layout === 'tree']])}
            </div>
            ${st.layout === 'web' ? renderWebHtml(forceReset) : renderTreeHtml()}
            <div class="npcb-relview-legend">
                <span>${disp ? 'Disposition' : 'Attitude'}:</span>
                ${feelings.map(a => `<span><span class="npcb-dot" style="background:${attitudeColor(a, feelings)}"></span> ${esc(a)}</span>`).join('')}
                <span style="flex:1"></span>
                <span>${st.layout === 'web' ? 'A → [Type] → B means A is B\'s [Type] (color = how A feels toward B)' : 'Click Focus → to re-center'}</span>
            </div>`);
    };

    let afterClose = null;
    const popup = new c.Popup(box, c.POPUP_TYPE.TEXT, '', { wide: true, large: true, allowVerticalScrolling: true, okButton: 'Close' });

    // Header & Tree controls
    box.on('click', '[data-act="layout"]', (e) => { st.layout = String($(e.currentTarget).data('v')); s.relViewLayout = st.layout; save(); draw(); });
    box.on('click', '[data-act="depth"]', (e) => { st.depth = Number($(e.currentTarget).data('v')); s.relViewDepth = st.depth; save(); draw(); });
    box.on('click', '[data-act="scope"]', (e) => { st.webScope = String($(e.currentTarget).data('v')); s.relViewScope = st.webScope; save(); st.view = { x: 0, y: 0, k: 1 }; draw(true); });
    box.on('change', '.npcb-rw-lbls', (e) => { st.showLabels = e.target.checked; s.relViewLabels = st.showLabels; save(); refreshWebOnly(); });
    box.on('click', '[data-crumb]', (e) => focusPerson(String($(e.currentTarget).data('crumb'))));
    box.on('input', '.npcb-rt-search', (e) => {
        st.query = String(e.target.value);
        const pos = e.target.selectionStart;
        draw();
        const inp = box.find('.npcb-rt-search')[0];
        if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    });
    box.on('click', '.npcb-rt-filter', (e) => { st.filter = String($(e.currentTarget).data('filter')); draw(); });
    box.on('change', '.npcb-rt-sort', (e) => { st.sort = String(e.target.value); draw(); });
    box.on('click', '.npcb-rt-group-hd', (e) => {
        const g = String($(e.currentTarget).data('group'));
        if (st.collapsedGroups.has(g)) st.collapsedGroups.delete(g); else st.collapsedGroups.add(g);
        draw();
    });
    box.on('click', '.npcb-rt-kids', (e) => {
        const id = String($(e.currentTarget).data('id'));
        if (st.expandedKids.has(id)) st.expandedKids.delete(id); else st.expandedKids.add(id);
        draw();
    });
    box.on('click', '.npcb-rt-focus', (e) => focusPerson(String($(e.currentTarget).data('id'))));

    // Web inspector & zoom controls
    box.on('click', '.npcb-rw-clear-edge', () => { st.selectedEdge = null; refreshWebOnly(); });
    box.on('click', '.npcb-rw-anchor', (e) => focusPerson(String($(e.currentTarget).data('id')), { resetLayout: true }));
    box.on('click', '.npcb-rw-pick', (e) => { st.selectedNode = String($(e.currentTarget).data('id')); st.selectedEdge = null; refreshWebOnly(); });
    box.on('click', '[data-zoom]', (e) => {
        const z = String($(e.currentTarget).data('zoom'));
        if (z === 'relayout') { st.view = { x: 0, y: 0, k: 1 }; draw(true); return; }
        if (z === 'reset') { st.view = { x: 0, y: 0, k: 1 }; refreshWebOnly(); return; }
        st.view.k = Math.min(2.6, Math.max(0.4, st.view.k * (z === 'in' ? 1.2 : 0.82)));
        refreshWebOnly();
    });

    // Web pointer drag (nodes + canvas pan) & wheel zoom
    let drag = null;
    const svgPt = (svgEl, clientX, clientY) => {
        if (!svgEl) return null;
        if (typeof svgEl.getScreenCTM === 'function' && typeof svgEl.createSVGPoint === 'function') {
            const ctm = svgEl.getScreenCTM();
            if (ctm && ctm.a && ctm.d) {
                const pt = svgEl.createSVGPoint();
                pt.x = clientX; pt.y = clientY;
                const p = pt.matrixTransform(ctm.inverse());
                if (Number.isFinite(p.x) && Number.isFinite(p.y)) return { x: p.x, y: p.y };
            }
        }
        const rect = svgEl.getBoundingClientRect();
        if (!rect || !rect.width || !rect.height) return null;
        return { x: ((clientX - rect.left) / rect.width) * 900, y: ((clientY - rect.top) / rect.height) * 560 };
    };
    box.on('pointerdown', '.npcb-rw-svg', (e) => {
        const ev = e.originalEvent;
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        const svgEl = e.currentTarget;
        const pt = svgPt(svgEl, ev.clientX, ev.clientY);
        if (!pt) return;
        const nodeEl = ev.target.closest?.('.npcb-rw-node');
        if (nodeEl) {
            const id = nodeEl.getAttribute('data-id');
            const p = st.positions.get(id);
            if (!p) return;
            drag = { type: 'node', id, startX: pt.x, startY: pt.y, origX: p.x, origY: p.y, moved: 0 };
            svgEl.setPointerCapture?.(ev.pointerId);
            return;
        }
        if (!ev.target.closest?.('.npcb-rw-edge')) {
            drag = { type: 'pan', startX: pt.x, startY: pt.y, origX: st.view.x, origY: st.view.y, moved: 0 };
            $(svgEl).addClass('panning');
            svgEl.setPointerCapture?.(ev.pointerId);
        }
    });
    box.on('pointermove', '.npcb-rw-svg', (e) => {
        const ev = e.originalEvent;
        if (!drag) return;
        const svgEl = box.find('.npcb-rw-svg')[0];
        const pt = svgPt(svgEl, ev.clientX, ev.clientY);
        if (!pt) return;
        const dx = pt.x - drag.startX, dy = pt.y - drag.startY;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (drag.type === 'node') {
            st.positions.set(drag.id, { x: drag.origX + dx / st.view.k, y: drag.origY + dy / st.view.k });
            refreshWebOnly();
        } else {
            st.view.x = drag.origX + dx;
            st.view.y = drag.origY + dy;
            box.find('.npcb-rw-vp').attr('transform', `translate(${st.view.x}, ${st.view.y}) scale(${st.view.k})`);
        }
    });
    box.on('pointerup pointercancel', '.npcb-rw-svg', () => {
        if (!drag) return;
        const d = drag;
        drag = null;
        box.find('.npcb-rw-svg').removeClass('panning');
        if (d.type === 'node' && d.moved < 4) {
            st.selectedNode = d.id;
            st.selectedEdge = null;
            refreshWebOnly();
        }
    });
    box.on('click', '.npcb-rw-edge', (e) => {
        st.selectedEdge = { from: String($(e.currentTarget).data('from')), to: String($(e.currentTarget).data('to')) };
        refreshWebOnly();
    });
    box.on('wheel', '.npcb-rw-svg', (e) => {
        const ev = e.originalEvent;
        ev.preventDefault();
        const pt = svgPt(e.currentTarget, ev.clientX, ev.clientY);
        if (!pt) return;
        const factor = Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 0.05 : 0.0015));
        const nextK = Math.min(2.6, Math.max(0.4, st.view.k * factor));
        const f = nextK / st.view.k;
        st.view.x = pt.x - (pt.x - st.view.x) * f;
        st.view.y = pt.y - (pt.y - st.view.y) * f;
        st.view.k = nextK;
        box.find('.npcb-rw-vp').attr('transform', `translate(${st.view.x}, ${st.view.y}) scale(${st.view.k})`);
    });

    box.on('click', '[data-act="open"]', () => {
        const id = st.center;
        afterClose = () => {
            if (mode === 'library') { openCard(id, 'ext:relationships'); return; }
            closePopovers();
            const card = $('#npcb_roster .npcb-roster-cards .npcb-card').filter((_, el) => String($(el).data('id')) === id)[0];
            if (card) openInstanceEditor(id, card);
        };
        popup.complete(c.POPUP_RESULT.AFFIRMATIVE);
    });

    draw(true);
    await popup.show();
    if (afterClose) afterClose();
}
