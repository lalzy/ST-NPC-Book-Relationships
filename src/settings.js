// This extension's settings (its own entry in SillyTavern's extension settings) and its panel.

import { ctx, esc } from './host.js';
import { parseDispositionLevels } from './relationships.js';

export const MODULE = 'npc_book_relationships';

export const DEFAULT_RULE = `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" as an array to that character's entry with only what changed, e.g. {"id": "...", "relationships": [{"to": "user", "type": "Friend", "attitude": "Friendly", "note": "Saved her from the bandit."}]}.
- For EVERY new character ("new": true), ALWAYS include "relationships" as an array listing how they relate to [[USER]] and any other character in the scene they know (default "type": "Stranger" if they have just met), e.g. "relationships": [{"to": "user", "type": "Stranger", "attitude": "Neutral", "note": "Just met."}].
- Use "to": "user" for [[USER]] and "to": "<id>" for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- "attitude" is one of: [[ATTITUDES]]
- Use these exact words. Anything else is ignored.`;

export const DEFAULT_DISPOSITION_RULE = `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" as an array to that character's entry with only what changed, e.g. {"id": "...", "relationships": [{"to": "user", "disposition": -5, "note": "Mocked her dress."}]}.
- For EVERY new character ("new": true), ALWAYS include "relationships" as an array listing how they relate to [[USER]] and any other character in the scene they know (default "type": "Stranger" if they have just met), e.g. "relationships": [{"to": "user", "type": "Stranger", "disposition": 0, "note": "Just met."}].
- "disposition" is the points the reply moved their feelings by: negative when it hurt them, positive when it pleased them. Small moments are -5 to +5, big ones up to -20 or +20. It is added to their current disposition (0 to 100).
- How they feel now is shown as disposition="..." on each relationship. From worst to best: [[DISPOSITIONS]].
- Use "to": "user" for [[USER]] and "to": "<id>" for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- Use these exact words. Anything else is ignored.`;

/** Earlier default rules: copies that still hold them unchanged move to the current ones. */
const OLD_RULES = [
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"attitude": "Friendly", "note": "Saved her from the bandit."}}}.
- Use "user" for [[USER]] and the id for anyone else. Give "type" (friend, sister, rival, employer...) only for a new or changed bond; "note" is one short line.
- "attitude" is one of: [[ATTITUDES]]`,
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"type": "Friend", "attitude": "Friendly", "note": "Saved her from the bandit."}}}.
- Use "user" for [[USER]] and the id for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- "attitude" is one of: [[ATTITUDES]]
- Use these exact words. Anything else is ignored.`,
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"type": "Friend", "attitude": "Friendly", "note": "Saved her from the bandit."}}}.
- For a new character ("new": true), include "relationships" with how they relate to [[USER]] (and any other character they already know), e.g. "type": "Stranger" if they have just met.
- Use "user" for [[USER]] and the id for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- "attitude" is one of: [[ATTITUDES]]
- Use these exact words. Anything else is ignored.`,
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"type": "Friend", "attitude": "Friendly", "note": "Saved her from the bandit."}}}.
- For EVERY new character ("new": true), ALWAYS include "relationships" with how they relate to [[USER]] and any other character in the scene they know (default "type": "Stranger" if they have just met), e.g. "relationships": {"user": {"type": "Stranger", "attitude": "Neutral", "note": "Just met."}}.
- Use "user" for [[USER]] and the id for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- "attitude" is one of: [[ATTITUDES]]
- Use these exact words. Anything else is ignored.`,
].map(r => r.trim());
const OLD_DISPOSITION_RULES = [
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"disposition": -5, "note": "Mocked her dress."}}}.
- "disposition" is the points the reply moved their feelings by: negative when it hurt them, positive when it pleased them. Small moments are -5 to +5, big ones up to -20 or +20. It is added to their current disposition (0 to 100).
- How they feel now is shown as disposition="..." on each relationship. From worst to best: [[DISPOSITIONS]].
- Use "user" for [[USER]] and the id for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- Use these exact words. Anything else is ignored.`,
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"disposition": -5, "note": "Mocked her dress."}}}.
- For a new character ("new": true), include "relationships" with how they relate to [[USER]] (and any other character they already know), e.g. "type": "Stranger" if they have just met.
- "disposition" is the points the reply moved their feelings by: negative when it hurt them, positive when it pleased them. Small moments are -5 to +5, big ones up to -20 or +20. It is added to their current disposition (0 to 100).
- How they feel now is shown as disposition="..." on each relationship. From worst to best: [[DISPOSITIONS]].
- Use "user" for [[USER]] and the id for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- Use these exact words. Anything else is ignored.`,
    `Relationships:
- When your reply changes how a character feels about someone ([[USER]] or another character), or they form a new bond, add "relationships" to that character's entry with only what changed, e.g. {"id": "...", "relationships": {"user": {"disposition": -5, "note": "Mocked her dress."}}}.
- For EVERY new character ("new": true), ALWAYS include "relationships" with how they relate to [[USER]] and any other character in the scene they know (default "type": "Stranger" if they have just met), e.g. "relationships": {"user": {"type": "Stranger", "disposition": 0, "note": "Just met."}}.
- "disposition" is the points the reply moved their feelings by: negative when it hurt them, positive when it pleased them. Small moments are -5 to +5, big ones up to -20 or +20. It is added to their current disposition (0 to 100).
- How they feel now is shown as disposition="..." on each relationship. From worst to best: [[DISPOSITIONS]].
- Use "user" for [[USER]] and the id for anyone else. Give "type" only for a new or changed bond; "note" is one short line.
- "type" is one of: [[REL_TYPES]]
- Use these exact words. Anything else is ignored.`,
].map(r => r.trim());
const TYPES_V1 = ['Stranger', 'Acquaintance', 'Friend', 'Close friend', 'Lover', 'Spouse', 'Family', 'Sibling', 'Parent', 'Child', 'Mentor', 'Student', 'Employer', 'Employee', 'Colleague', 'Rival', 'Enemy'];

const DEFAULTS = {
    track: true, // send relationships and ask the AI for changes
    attitudes: ['Hostile', 'Distrustful', 'Wary', 'Neutral', 'Friendly', 'Warm', 'Close', 'Devoted'],
    // One type per line; "A <> B" pairs two types that are each other's reverse (used by the ⇄ link).
    relationshipTypes: ['Stranger', 'Acquaintance', 'Friend', 'Close friend', 'Lover', 'Spouse', 'Family', 'Sibling', 'Parent <> Child', 'Mentor <> Student', 'Employer <> Employee', 'Colleague', 'Rival', 'Enemy'],
    rule: DEFAULT_RULE,
    disposition: false, // disposition mode: a 0-100 value per relationship, sent as its level instead of the attitude
    dispositionStart: 50, // a relationship's disposition until something sets it
    // One level per line, "<from>: <label>", worst to best. Each runs up to the next one's number.
    dispositionLevels: ['0: Absolutely hated', '10: Hated', '20: Disliked', '35: Wary', '45: Neutral', '55: Friendly', '70: Liked', '85: Close', '95: Adored'],
    dispositionRule: DEFAULT_DISPOSITION_RULE,
    relViewLayout: 'web', // relationship view: 'web' | 'tree' (remembered)
    relViewDepth: 2, // 1 = direct only, 2 = + their links
};

/** Settings, created on first use from NPC Book's older relationship settings when there are any. */
export function settings() {
    const es = ctx().extensionSettings;
    if (!es[MODULE]) {
        const old = es.npc_book || {};
        const s = structuredClone(DEFAULTS);
        for (const k of ['attitudes', 'relationshipTypes', 'relViewLayout', 'relViewDepth']) if (old[k] !== undefined) s[k] = structuredClone(old[k]);
        if (typeof old.relationshipRule === 'string' && old.relationshipRule.trim()) s.rule = old.relationshipRule;
        es[MODULE] = s;
    }
    const s = es[MODULE];
    for (const [k, v] of Object.entries(DEFAULTS)) if (s[k] === undefined) s[k] = structuredClone(v);
    if (JSON.stringify(s.relationshipTypes) === JSON.stringify(TYPES_V1)) s.relationshipTypes = structuredClone(DEFAULTS.relationshipTypes);
    if (typeof s.rule === 'string' && OLD_RULES.includes(s.rule.trim())) s.rule = DEFAULT_RULE;
    if (typeof s.dispositionRule === 'string' && OLD_DISPOSITION_RULES.includes(s.dispositionRule.trim())) s.dispositionRule = DEFAULT_DISPOSITION_RULE;
    return s;
}

export const save = () => ctx().saveSettingsDebounced();

/** Disposition mode's { levels, start } while it is on, else null. */
export function dispositionConfig() {
    const s = settings();
    return s.disposition ? { levels: parseDispositionLevels(s.dispositionLevels), start: Number(s.dispositionStart) || 0 } : null;
}

/** The feelings in use, worst to best: the disposition level labels, else the attitudes. */
export function feelingNames() {
    const d = dispositionConfig();
    return d ? d.levels.map(l => l.label) : (settings().attitudes || []);
}

/** The relationship rule in use. */
export const activeRule = () => { const s = settings(); return String((s.disposition ? s.dispositionRule : s.rule) ?? ''); };

/** Drawer in Extensions → settings. */
export function mountSettings(api) {
    if ($('#npcbr_settings').length) return;
    const s = settings();
    const html = $(`<div id="npcbr_settings">
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header"><b><i class="fa-solid fa-users-viewfinder"></i> NPC Book — Relationships</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
            <div class="inline-drawer-content">
                <label class="checkbox_label"><input type="checkbox" data-k="track"> Track relationships <i class="fa-solid fa-circle-info" title="Each NPC in the scene sends its relationships with you and with the others present, and the AI reports changes. Costs context. Off: the Relationships tabs stay, nothing is sent."></i></label>
                <label class="checkbox_label"><input type="checkbox" data-k="disposition"> Disposition mode (0–100) <i class="fa-solid fa-circle-info" title="Replaces attitudes with a number from 0 (worst) to 100 (best) per relationship. The AI and the greeting JSON change it with &quot;disposition&quot;; the AI is sent the level it falls in. You can always set the number yourself on the card."></i></label>
                <div class="flex-container">
                    <label style="flex:1">Types <i class="fa-solid fa-circle-info" title="The only relationship types allowed, one per line. The AI must use one of these exact words; anything else is ignored. Pair two types with &lt;&gt; when each is the other's reverse (Employer &lt;&gt; Employee): the ⇄ link then gives the other person the paired type."></i><textarea data-list="relationshipTypes" class="text_pole textarea_compact" rows="8"></textarea></label>
                    <label style="flex:1" class="npcbr-att-only">Attitudes <i class="fa-solid fa-circle-info" title="How an NPC feels about someone, one per line, worst to best. Enforced the same way as types."></i><textarea data-list="attitudes" class="text_pole textarea_compact" rows="8"></textarea></label>
                    <label style="flex:1" class="npcbr-disp-only">Disposition levels <i class="fa-solid fa-circle-info" title="One level per line, worst to best, as &quot;from: label&quot; (45: Neutral). Each level runs from its number up to the next level's. The AI is sent the label."></i><textarea data-list="dispositionLevels" class="text_pole textarea_compact" rows="8"></textarea></label>
                </div>
                <label class="npcbr-disp-only">Start disposition <i class="fa-solid fa-circle-info" title="A relationship's disposition until it is set: new relationships start here."></i> <input type="number" min="0" max="100" data-k="dispositionStart" class="text_pole" style="width:6em;display:inline-block"></label>
                <div class="menu_button npcbr-att-only" data-prompt="rule" style="width:fit-content"><i class="fa-solid fa-pen-to-square"></i> Relationship rule</div>
                <div class="menu_button npcbr-disp-only" data-prompt="dispositionRule" style="width:fit-content"><i class="fa-solid fa-pen-to-square"></i> Relationship rule (disposition)</div>
            </div>
        </div>
    </div>`);
    const showMode = () => { html.find('.npcbr-att-only').toggle(!s.disposition); html.find('.npcbr-disp-only').toggle(!!s.disposition); };
    html.find('[data-k="track"]').prop('checked', !!s.track);
    html.on('change', '[data-k="track"]', (e) => { s.track = e.target.checked; save(); api.refreshScene(); });
    html.find('[data-k="disposition"]').prop('checked', !!s.disposition);
    html.on('change', '[data-k="disposition"]', (e) => { s.disposition = e.target.checked; showMode(); save(); api.refreshScene(); api.refreshPrompts(); });
    html.find('[data-k="dispositionStart"]').val(s.dispositionStart);
    html.on('input', '[data-k="dispositionStart"]', (e) => { s.dispositionStart = Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))); save(); api.refreshScene(); });
    showMode();
    html.find('[data-list]').each((_, el) => { $(el).val((s[$(el).data('list')] || []).join('\n')); });
    html.on('input', '[data-list]', (e) => {
        s[$(e.target).data('list')] = String(e.target.value).split(/\n|,/).map(x => x.trim()).filter(Boolean);
        save();
        api.refreshPrompts();
    });
    html.on('click', '[data-prompt]', async (e) => {
        const c = ctx();
        const key = String($(e.currentTarget).data('prompt'));
        const disp = key === 'dispositionRule';
        const box = $(`<div style="text-align:left;display:flex;flex-direction:column;gap:6px"><small>${esc(`Added to NPC Book's tracking rules while relationships are tracked${disp ? ' in disposition mode' : ''}. Placeholders: [[REL_TYPES]] ${disp ? '[[DISPOSITIONS]]' : '[[ATTITUDES]]'} [[USER]].`)}</small><textarea class="text_pole" rows="12"></textarea><div class="menu_button npcbr-reset" style="width:fit-content"><i class="fa-solid fa-rotate-left"></i> Reset to default</div></div>`);
        const ta = box.find('textarea').val(String(s[key] ?? ''));
        box.on('click', '.npcbr-reset', () => ta.val(disp ? DEFAULT_DISPOSITION_RULE : DEFAULT_RULE));
        if (!await c.callGenericPopup(box, c.POPUP_TYPE.CONFIRM, '', { wide: true, large: true, okButton: 'Save', cancelButton: 'Cancel' })) return;
        s[key] = String(ta.val());
        save();
        api.refreshPrompts();
    });
    $('#extensions_settings2').append(html);
}
