// The disposition bar: how far along 0-100 someone's feeling is. Its colour follows the value: grey at 50, then
// yellow → pink → red toward 0 and mint → green toward 100. The angry face at the left end takes the
// bar's colour below 50, the heart at the right end above 50; the other end stays grey. Used in a chat NPC card's head
// (how they feel about you) and in your own card's Relationships tab (everyone you have met).

import { esc, injectStyle } from './host.js';
import { dispositionOf, relationshipFeeling } from './relationships.js';

const BAR_STYLE = `
.npcbr-dbar{display:flex;flex-direction:column;gap:2px;min-width:110px}
.npcbr-dbar-line{display:flex;align-items:center;gap:6px}
.npcbr-dbar-end{flex:0 0 auto;font-size:.95em;transition:color .2s}
.npcbr-dbar-track{flex:1 1 auto;position:relative;height:8px;border-radius:4px;background:var(--black30a,rgba(0,0,0,.3));border:1px solid var(--SmartThemeBorderColor,#3a3d46);overflow:hidden}
.npcbr-dbar-fill{position:absolute;inset:0 auto 0 0;border-radius:4px}
.npcbr-dbar-text{display:flex;justify-content:space-between;gap:6px;font-size:.75em;opacity:.85;white-space:nowrap}
.npcbr-dbar.none{opacity:.55}
`;

const GREY = '#8a8f9c';
/** [value, colour] stops, low → high. */
const STOPS = [[0, '#ff0a43'], [20, '#ee6f6d'], [40, '#e6bc51'], [50, GREY], [60, '#37e1a0'], [75, '#58f155'], [95, '#00ff1e']];
const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** The bar's colour for a disposition, blended between the stops around it. */
export function dispositionColor(v) {
    const hi = STOPS.findIndex(([at]) => v <= at);
    if (hi === -1) return STOPS[STOPS.length - 1][1];
    if (hi === 0) return STOPS[0][1];
    const [a, ca] = STOPS[hi - 1], [b, cb] = STOPS[hi];
    const t = (v - a) / (b - a);
    const [x, y] = [rgb(ca), rgb(cb)];
    return `rgb(${x.map((c, i) => Math.round(c + (y[i] - c) * t)).join(',')})`;
}

/**
 * A bar for one relationship (or none: the start value, marked "no relationship yet").
 *   disp   disposition mode's { levels, start }
 *   lead   text before the level, e.g. "Toward you"
 */
export function dispositionBarHtml(rel, disp, { lead = '' } = {}) {
    injectStyle('npcbr_dbar_style', BAR_STYLE);
    const v = dispositionOf(rel, disp.start);
    const label = relationshipFeeling(rel || {}, disp);
    const color = dispositionColor(v);
    const left = [lead, label].filter(Boolean).join(': ');
    return `<div class="npcbr-dbar${rel ? '' : ' none'}" title="${esc(`Disposition ${v} / 100 · ${label}${rel ? '' : ' (no relationship yet)'}`)}">
        <div class="npcbr-dbar-line">
            <i class="fa-solid fa-face-angry npcbr-dbar-end" style="color:${v < 50 ? color : GREY}" aria-hidden="true"></i>
            <div class="npcbr-dbar-track"><div class="npcbr-dbar-fill" style="width:${v}%;background:${color}"></div></div>
            <i class="fa-solid fa-heart npcbr-dbar-end" style="color:${v > 50 ? color : GREY}" aria-hidden="true"></i>
        </div>
        <div class="npcbr-dbar-text"><span>${esc(left)}</span><span>${rel ? v : `${v} · no relationship yet`}</span></div></div>`;
}
