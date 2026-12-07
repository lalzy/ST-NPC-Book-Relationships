// Tests run without a browser: give this extension NPC Book's public API (window.NPCBook) built from the sibling
// NPC-Book folder's own sources, as NPC Book hands it over in SillyTavern. Only util is needed by the logic under test.
import { esc, xa, xt, clone, indent } from '../../NPC-Book/src/core/utils.js';
import { normalize, pickEnum, cleanId } from '../../NPC-Book/src/logic/text.js';

globalThis.window ??= globalThis;
window.NPCBook = { util: { esc, xa, xt, clone, normalize, pickEnum, cleanId, indent }, ui: {} };
