// NPC Book's public API, and the pieces of it this extension uses. Loaded only after NPC Book is ready.

export const api = window.NPCBook;
export const { esc, xa, xt, clone, normalize, pickEnum, cleanId, indent } = api.util;
export const { avatarHtml, injectStyle, closePopovers, openCard, openInstanceEditor, personaAvatar } = api.ui;
export const ctx = () => SillyTavern.getContext();
export const lib = () => api.getLibrary();
export const USER_REF = 'user';

/** A character's relationship list: this extension's data, else NPC Book's older top-level `relationships`. */
export function relsOf(data, subject) {
    if (Array.isArray(data?.list)) return data.list;
    return Array.isArray(subject?.relationships) ? subject.relationships : [];
}
export const EXT_ID = 'relationships';

/**
 * Whether a chat character has a feeling toward you to show: they have a relationship with you, or their card is an NPC
 * Library card. Characters from another library (e.g. a Bestiary's goblins and bandits) have none until they get one.
 */
export const feelsAboutYou = (inst, relToYou) => !!relToYou || api.libraryOf(inst?.instanceOf ?? inst?.id) === 'npcbook';
/** Someone's relationships as stored (template or chat instance). */
export const storedRels = (obj) => relsOf(obj?.ext?.[EXT_ID], obj);
