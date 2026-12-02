// Your own scene card's Relationships tab: how everyone you have met in this chat feels about you (not generated
// creatures such as a Bestiary's goblins, unless they have a relationship with you).
// You can hide people from the list; the hidden list is your data for this chat (ext.relationships.hidden on the
// user scope), saved with the card's Save.

import { USER_REF, api, avatarHtml, esc, feelsAboutYou, injectStyle, storedRels } from './host.js';
import { dispositionBarHtml } from './dispositionBar.js';
import { relationshipFeeling } from './relationships.js';
import { dispositionConfig } from './settings.js';

const USER_TAB_STYLE = `
.npcbr-met{display:flex;flex-direction:column;gap:6px}
.npcbr-met-row{display:flex;align-items:center;gap:8px;padding:6px;border:1px solid var(--SmartThemeBorderColor,#3a3d46);border-radius:8px}
.npcbr-met-row.npcbr-hidden{opacity:.6}
.npcbr-met-who{display:flex;flex-direction:column;min-width:0;flex:0 1 150px}
.npcbr-met-who b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.npcbr-met-feel{flex:1 1 160px;min-width:0;display:flex;flex-direction:column;gap:2px}
.npcbr-met-note{font-size:.78em;opacity:.7}
.npcbr-met-btn{flex:0 0 auto;width:auto;margin:0;padding:4px 8px}
.npcbr-met-bar{display:flex;align-items:center;gap:6px}
`;

export function renderUserTab(host, { data }) {
    injectStyle('npcbr_usertab_style', USER_TAB_STYLE);
    if (!Array.isArray(data.hidden)) data.hidden = [];
    const st = { showHidden: false };
    const draw = () => {
        const scene = api.getChatScene();
        const relToYou = (inst) => storedRels(inst).find(r => r?.to === USER_REF) || null;
        const people = Object.values(scene?.instances || {}).filter(i => feelsAboutYou(i, relToYou(i)))
            .sort((a, b) => (scene.active.includes(b.id) - scene.active.includes(a.id)) || a.name.localeCompare(b.name));
        if (!people.length) { host.html('<div class="npcb-empty">You have not met anyone in this chat yet.</div>'); return; }
        const disp = dispositionConfig();
        const row = (inst, hidden) => {
            const rel = relToYou(inst);
            const feel = disp
                ? dispositionBarHtml(rel, disp)
                : `<span>${esc(rel ? relationshipFeeling(rel, null) || '—' : 'No relationship yet')}</span>`;
            return `<div class="npcbr-met-row${hidden ? ' npcbr-hidden' : ''}" data-id="${esc(inst.id)}">
                ${avatarHtml(inst, inst.name, 'npcb-ava-sm')}
                <div class="npcbr-met-who"><b>${esc(inst.name)}</b><small class="npcb-dim">${esc([rel?.type, scene.active.includes(inst.id) ? 'in scene' : 'not in scene'].filter(Boolean).join(' · '))}</small></div>
                <div class="npcbr-met-feel">${feel}${rel?.note ? `<span class="npcbr-met-note">${esc(rel.note)}</span>` : ''}</div>
                <div class="menu_button npcbr-met-btn npcbr-met-hide" title="${hidden ? 'Show in the list again' : 'Hide from this list'}"><i class="fa-solid ${hidden ? 'fa-eye' : 'fa-eye-slash'}"></i></div>
            </div>`;
        };
        const shown = people.filter(p => !data.hidden.includes(p.id));
        const hidden = people.filter(p => data.hidden.includes(p.id));
        host.html(`<div class="npcbr-met">
            <small class="npcb-dim">How everyone you have met in this chat feels about you.</small>
            ${shown.length ? shown.map(p => row(p, false)).join('') : '<div class="npcb-empty">Everyone is hidden.</div>'}
            ${hidden.length ? `<div class="menu_button npcbr-met-toggle" style="width:fit-content"><i class="fa-solid ${st.showHidden ? 'fa-chevron-up' : 'fa-chevron-down'}"></i> ${st.showHidden ? 'Hide' : 'Show'} hidden (${hidden.length})</div>` : ''}
            ${st.showHidden ? hidden.map(p => row(p, true)).join('') : ''}
        </div>`);
    };
    host.off('.npcbrmet');
    host.on('click.npcbrmet', '.npcbr-met-toggle', () => { st.showHidden = !st.showHidden; draw(); });
    host.on('click.npcbrmet', '.npcbr-met-hide', (e) => {
        const id = String($(e.currentTarget).closest('.npcbr-met-row').data('id'));
        data.hidden = data.hidden.includes(id) ? data.hidden.filter(x => x !== id) : [...data.hidden, id];
        draw();
    });
    draw();
}
