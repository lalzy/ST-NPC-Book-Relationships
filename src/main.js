// Registers Relationships with NPC Book. Data: ext.relationships = { list: [{ to, type, attitude, note, origin? }] } on NPC
// cards (starting relationships) and on each chat's NPC copies. Cards and chats saved before this extension existed keep
// them in NPC Book's old top-level `relationships` field; they are read from there until saved here.

import { EXT_ID, USER_REF, api, clone, ctx, feelsAboutYou, indent, lib, relsOf, storedRels, xa, xt } from './host.js';
import { chatPeople, libraryPeople, whoInChat, whoInLibrary } from './people.js';
import { cleanRelationships, mountRelationships } from './relationshipEditor.js';
import { openRelationshipView } from './relationshipView.js';
import { applyRelationshipChanges, dispositionOf, initialRelationshipsForNewNpc, mirrorRelationship, normalizeRelationshipChanges, relationshipFeeling, relationshipTypeNames, relationshipsForInstance, resolveRelationshipTarget } from './relationships.js';
import { activeRule, dispositionConfig, mountSettings, settings } from './settings.js';
import { dispositionBarHtml } from './dispositionBar.js';
import { renderUserTab } from './userTab.js';

const ICON = 'fa-heart';

/** The head bar of a chat NPC's card: how they feel about you, in disposition mode. */
const headBar = (inst, list) => {
    const disp = dispositionConfig();
    const rel = (list || []).find(r => r?.to === USER_REF) || null;
    if (!disp || !feelsAboutYou(inst, rel)) return '<div class="npcbr-head"></div>';
    return `<div class="npcbr-head">${dispositionBarHtml(rel, disp, { lead: 'Toward you' })}</div>`;
};

const dispositionNames = () => (dispositionConfig()?.levels || []).map(l => l.label).join(', ');

/**
 * The public API other extensions read (window.NPCBookRelationships): how a chat character feels about someone.
 *   dispositionOn()            true while disposition mode is on
 *   disposition(of, toward)    0-100: how `of` (a chat NPC's id) feels about `toward` (an NPC id or "user"); null when
 *                              disposition mode is off or `of` has no relationship with them
 */
export function publicApi() {
    const relOf = (of, toward) => {
        const inst = api.getChatScene()?.instances?.[of];
        return inst ? (storedRels(inst) || []).find(r => r?.to === toward) || null : null;
    };
    return {
        apiVersion: 1,
        dispositionOn: () => !!dispositionConfig(),
        disposition(of, toward) {
            const disp = dispositionConfig();
            const r = disp && of && toward ? relOf(String(of), String(toward)) : null;
            return r ? dispositionOf(r, disp.start) : null;
        },
    };
}

export async function register() {
    window.NPCBookRelationships = publicApi();
    api.registerExtension({
        id: EXT_ID,
        label: 'Relationships',
        defaultData: () => ({}),
        sheetLabel: 'Relationships',
        cardTab: {
            label: 'Relationships',
            icon: ICON,
            iconOnly: true,
            render(host, { data, template, id, scope }) {
                if (!Array.isArray(data.list)) data.list = clone(relsOf(null, template));
                const chat = scope === 'instance';
                const scene = chat ? api.getChatScene() : null;
                const selfName = String(template?.name || '').trim() || 'this character';
                host.html(`<small class="npcb-dim">${chat ? `This chat's copy (Library card untouched). Each row sets who that person is to ${selfName} and how ${selfName} feels about them.` : `Starting relationships. Each row sets who that person is to ${selfName} and how ${selfName} feels about them.`}</small><div class="npcbr-host"></div>`);
                mountRelationships(host.find('.npcbr-host'), data.list, {
                    self: id,
                    selfName,
                    chat,
                    who: chat ? (to) => whoInChat(scene, to) : whoInLibrary,
                    people: chat ? () => chatPeople(scene, id) : () => libraryPeople(id),
                    // In the chat card, the head's bar follows the draft.
                    onChange: chat ? (list) => host.closest('.npcb-inst').find('.npcbr-head').replaceWith(headBar(template, list)) : undefined,
                    onWeb: (list) => openRelationshipView({ root: id || '__new__', rootRels: cleanRelationships(list), mode: chat ? 'chat' : 'library' }),
                });
            },
            // After NPC Book saved the list: drop the editor-only "both directions" marks, and give each marked person
            // the relationship back (on their card, or their copy in this chat), unless they already have one.
            onSave({ id, scope, data }) {
                const list = Array.isArray(data?.list) ? data.list : [];
                const marked = list.filter(r => r.mirror && r.to && r.to !== id && r.to !== USER_REF);
                if (!list.some(r => 'mirror' in r)) return;
                const types = settings().relationshipTypes;
                api.setExtData(id, EXT_ID, { ...data, list: cleanRelationships(list) }, { scope });
                for (const r of marked) {
                    const other = scope === 'template' ? lib()[r.to] : api.getChatScene()?.instances?.[r.to];
                    if (!other) continue;
                    const back = mirrorRelationship(storedRels(other), id, r, types).list;
                    api.setExtData(r.to, EXT_ID, { ...(other.ext?.[EXT_ID] || {}), list: back }, { scope });
                }
            },
        },
        // Also a tab in a chat NPC's popover, next to State and Outfit (saved with that popover's Save).
        chatTab: { wide: true },

        // How this NPC feels about you, as a bar in their chat card's head (disposition mode).
        cardHead: ({ kind, data, instance }) => (kind === 'char' ? headBar(instance, relsOf(data, instance)) : ''),

        // Your own card: how everyone you have met feels about you, with people you choose hidden.
        sceneTabs: [{ id: 'met', label: 'Relationships', icon: ICON, iconOnly: true, kinds: ['user'], wide: true, render: renderUserTab }],

        // A chat's copy remembers where each relationship started, so the sheet can show what changed in this chat.
        onInstanceCreate: ({ template, data }) => ({ ...(data || {}), list: relationshipsForInstance(relsOf(data, template)) }),

        // The AI's changes: {"relationships": {"user": {...}, "bram": {...}}} on a character's entry.
        // In disposition mode the AI's "disposition" is points to add; a greeting's is the value itself.
        // All chat-generated relationships (including new NPCs' initial links) live strictly on scene.instances
        // (chat metadata), never on the global Library template, so rewind / swipe / regeneration rolls them back cleanly.
        onTrackerEntry({ kind, source, entry, data, isNew, instance, scene }) {
            const s = settings();
            if (kind !== 'char' || !s.track) return undefined;
            const people = { ...lib(), ...(scene?.instances || {}) };
            const disp = dispositionConfig();
            if (isNew && source === 'tracker') {
                const active = scene?.active || [];
                const rc = initialRelationshipsForNewNpc(entry?.relationships, {
                    attitudes: s.attitudes, types: relationshipTypeNames(s.relationshipTypes), self: instance.id,
                    disposition: disp && { start: disp.start, set: false },
                    resolve: (ref) => resolveRelationshipTarget(ref, people, ctx().name1),
                    sceneIds: [USER_REF, ...active],
                });
                if (rc.rejected.length) console.info(`[NPC Book — Relationships] ${instance.name}: ignored`, rc.rejected);
                const list = relationshipsForInstance(rc.list);
                // Give other active NPCs in the scene the reverse link (Stranger or paired type) if they lack one.
                for (const oid of active) {
                    if (!oid || oid === instance.id) continue;
                    const other = scene?.instances?.[oid];
                    if (!other) continue;
                    const rel = list.find(r => r.to === oid);
                    if (!rel) continue;
                    const mirrored = mirrorRelationship(storedRels(other), instance.id, rel, s.relationshipTypes);
                    if (mirrored.added) {
                        other.ext = other.ext || {};
                        other.ext[EXT_ID] = { ...(other.ext[EXT_ID] || {}), list: mirrored.list };
                    }
                }
                return { ...(data || {}), list };
            }
            if (!entry.relationships) return undefined;
            const rc = applyRelationshipChanges(relsOf(data, instance), normalizeRelationshipChanges(entry.relationships), {
                attitudes: s.attitudes, types: relationshipTypeNames(s.relationshipTypes), self: instance.id,
                disposition: disp && { start: disp.start, set: source === 'greeting' },
                resolve: (ref) => resolveRelationshipTarget(ref, people, ctx().name1),
            });
            if (rc.rejected.length) console.info(`[NPC Book — Relationships] ${instance.name}: ignored`, rc.rejected);
            return rc.changed.length ? { ...(data || {}), list: rc.list } : undefined;
        },
        entryKeys: ['relationships'],

        // Only relationships with you and with characters in the scene right now, to keep the context small.
        sceneXmlAlways: true,
        sceneXml({ kind, data, instance, scene }) {
            if (kind !== 'char' || !settings().track || !scene) return '';
            const rels = relsOf(data, instance).filter(r => r?.to && (r.to === USER_REF || scene.active.includes(r.to)));
            if (!rels.length) return '';
            const nameOf = (to) => (to === USER_REF ? ctx().name1 : scene.instances[to]?.name ?? to);
            const disp = dispositionConfig();
            const feelingKey = disp ? 'disposition' : 'attitude';
            return ['<relationships>', ...rels.map(r => {
                const feeling = relationshipFeeling(r, disp);
                const attrs = ` to="${xa(r.to)}" name="${xa(nameOf(r.to))}"${r.type ? ` type="${xa(r.type)}"` : ''}${feeling ? ` ${feelingKey}="${xa(feeling)}"` : ''}`;
                return indent(r.note ? `<rel${attrs}>${xt(r.note)}</rel>` : `<rel${attrs}/>`, 2);
            }), '</relationships>'].join('\n');
        },
        instructions() {
            const s = settings();
            if (!s.track) return '';
            return activeRule()
                .replaceAll('[[REL_TYPES]]', relationshipTypeNames(s.relationshipTypes).join(', '))
                .replaceAll('[[ATTITUDES]]', (s.attitudes || []).join(', '))
                .replaceAll('[[DISPOSITIONS]]', dispositionNames());
        },
        // Add "relationships" into NPC Book's "new": true example JSON so the LLM sees it in the schema it copies.
        transformInstructions(text) {
            const s = settings();
            if (!s.track || typeof text !== 'string') return text;
            const disp = dispositionConfig();
            const exRel = disp
                ? '"relationships": [{"to": "user", "type": "Stranger", "disposition": 0, "note": "Just met."}]'
                : '"relationships": [{"to": "user", "type": "Stranger", "attitude": "Neutral", "note": "Just met."}]';
            return text.replace(/(\{[^\n]*"new"\s*:\s*true[^\n]*)\}/, (m, head) =>
                /"relationships"\s*:/.test(head) ? m : `${head}, ${exRel}}`);
        },
        placeholders: {
            REL_TYPES: () => relationshipTypeNames(settings().relationshipTypes).join(', '),
            ATTITUDES: () => (settings().attitudes || []).join(', '),
            DISPOSITIONS: dispositionNames,
        },
    });
    mountSettings(api);
}
