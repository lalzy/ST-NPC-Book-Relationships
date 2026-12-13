// Your own scene card's Relationships tab (heart icon): mirrors how everyone you have met in this chat feels about you
// (since how you feel about others is up to you), plus a button to open the full Relationship Web / Tree centered on you.
// You can hide people from the list; the hidden list is your data for this chat (ext.relationships.hidden on the
// user scope), saved with the card's Save.

import { USER_REF, api, avatarHtml, esc, feelsAboutYou, injectStyle, lib, storedRels } from './host.js';
import { dispositionBarHtml } from './dispositionBar.js';
import { openRelationshipView } from './relationshipView.js';
import { relationshipFeeling } from './relationships.js';
import { dispositionConfig } from './settings.js';

const USER_TAB_STYLE = `
.npcbr-met{display:flex;flex-direction:column;gap:6px}
.npcbr-met-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.npcbr-met-head .menu_button{width:auto;margin:0;padding:4px 9px;font-size:.82em}
.npcbr-met-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-radius:8px}
.npcbr-met-row:hover{border-color:var(--SmartThemeQuoteColor,#8ecae6)}
.npcbr-met-row.npcbr-hidden{opacity:.6}
.npcbr-met-who{display:flex;flex-direction:column;min-width:0;flex:0 1 150px;cursor:pointer}
.npcbr-met-who b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.npcbr-met-feel{flex:1 1 160px;min-width:0;display:flex;flex-direction:column;gap:2px}
.npcbr-met-note{font-size:.78em;opacity:.75}
.npcbr-met-btn{flex:0 0 auto;width:auto;margin:0;padding:4px 8px}
.npcbr-met-bar{display:flex;align-items:center;gap:6px}
`;

export function renderUserTab(host, { data }) {
    injectStyle('npcbr_usertab_style', USER_TAB_STYLE);
    if (!Array.isArray(data.hidden)) data.hidden = [];
    const st = { showHidden: false };
    const draw = () => {
        const scene = api.getChatScene();
        const instances = scene?.instances || {};
        const active = scene?.active || [];
        const relToYou = (card) => storedRels(card).find(r => r?.to === USER_REF) || null;
        const instPeople = Object.values(instances)
            .filter(i => feelsAboutYou(i, relToYou(i)))
            .map(i => ({ card: i, id: i.id, name: i.name, status: active.includes(i.id) ? 0 : 1, statusLabel: active.includes(i.id) ? 'in scene' : 'off-scene' }));
        const libPeople = Object.entries(lib() || {})
            .filter(([id, t]) => !instances[id] && t && !t.auto && relToYou(t))
            .map(([id, t]) => ({ card: t, id, name: t.name || id, status: 2, statusLabel: 'not met yet' }));
        const people = [...instPeople, ...libPeople]
            .sort((a, b) => (a.status - b.status) || a.name.localeCompare(b.name));
        const head = `<div class="npcbr-met-head">
            <small class="npcb-dim">Mirrored from NPCs — how others feel about you.</small>
            ${people.length ? '<div class="menu_button npcbr-met-web" title="Open Relationship Web / Tree centered on you"><i class="fa-solid fa-diagram-project"></i> Web / Tree</div>' : ''}
        </div>`;
        if (!people.length) {
            host.html(`<div class="npcbr-met">${head}<div class="npcb-empty">No one has a relationship with you yet.</div></div>`);
            return;
        }
        const disp = dispositionConfig();
        const row = (entry, hidden) => {
            const rel = relToYou(entry.card);
            const feel = disp
                ? dispositionBarHtml(rel, disp)
                : `<span>${esc(rel ? relationshipFeeling(rel, null) || '—' : 'No relationship yet')}</span>`;
            return `<div class="npcbr-met-row${hidden ? ' npcbr-hidden' : ''}" data-id="${esc(entry.id)}">
                ${avatarHtml(entry.card, entry.name, 'npcb-ava-sm')}
                <div class="npcbr-met-who" title="Open Web / Tree centered on ${esc(entry.name)}"><b>${esc(entry.name)}</b><small class="npcb-dim">${esc([rel?.type, entry.statusLabel].filter(Boolean).join(' · '))}</small></div>
                <div class="npcbr-met-feel">${feel}${rel?.note ? `<span class="npcbr-met-note">${esc(rel.note)}</span>` : ''}</div>
                <div class="menu_button npcbr-met-btn npcbr-met-hide" title="${hidden ? 'Show in the list again' : 'Hide from this list'}"><i class="fa-solid ${hidden ? 'fa-eye' : 'fa-eye-slash'}"></i></div>
            </div>`;
        };
        const shown = people.filter(p => !data.hidden.includes(p.id));
        const hidden = people.filter(p => data.hidden.includes(p.id));
        host.html(`<div class="npcbr-met">
            ${head}
            ${shown.length ? shown.map(p => row(p, false)).join('') : '<div class="npcb-empty">Everyone is hidden.</div>'}
            ${hidden.length ? `<div class="menu_button npcbr-met-toggle" style="width:fit-content"><i class="fa-solid ${st.showHidden ? 'fa-chevron-up' : 'fa-chevron-down'}"></i> ${st.showHidden ? 'Hide' : 'Show'} hidden (${hidden.length})</div>` : ''}
            ${st.showHidden ? hidden.map(p => row(p, true)).join('') : ''}
        </div>`);
    };
    host.off('.npcbrmet');
    host.on('click.npcbrmet', '.npcbr-met-web', () => openRelationshipView({ root: USER_REF, rootRels: [], mode: 'chat' }));
    host.on('click.npcbrmet', '.npcbr-met-who', (e) => {
        const id = String($(e.currentTarget).closest('.npcbr-met-row').data('id'));
        if (id) openRelationshipView({ root: id, rootRels: null, mode: 'chat' });
    });
    host.on('click.npcbrmet', '.npcbr-met-toggle', () => { st.showHidden = !st.showHidden; draw(); });
    host.on('click.npcbrmet', '.npcbr-met-hide', (e) => {
        const id = String($(e.currentTarget).closest('.npcbr-met-row').data('id'));
        data.hidden = data.hidden.includes(id) ? data.hidden.filter(x => x !== id) : [...data.hidden, id];
        draw();
    });
    draw();
}
