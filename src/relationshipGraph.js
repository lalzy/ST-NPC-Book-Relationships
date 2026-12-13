// NPC Book — Relationships: pure logic (no DOM / no SillyTavern imports), moved from NPC Book. Testable in Node.
// The relationships around one person, as a small graph, plus the two layouts that draw it (web and tree).

/**
 * Build the graph around `root`.
 *   rootRels        the root's relationships (may be an unsaved draft)
 *   relsOf(id)      anyone else's relationships ([] when unknown)
 *   depth           1 = the root's own relationships, 2 = also theirs ("+ their links")
 *   maxSecond       cap on extra people at depth 2, so a big cast stays readable
 * Returns { root, nodes: [{ id, level, parent }], edges: [{ from, to, rel, level, mutual }] }.
 * A relationship pointing back at someone already linked is shown once, marked mutual.
 */
export function buildRelationshipGraph(root, rootRels, { relsOf = () => [], depth = 2, maxSecond = 24 } = {}) {
    const nodes = new Map([[root, { id: root, level: 0, parent: null }]]);
    const edges = [];
    const findEdge = (a, b) => edges.find(e => (e.from === a && e.to === b) || (e.from === b && e.to === a));
    for (const r of rootRels || []) {
        if (!r?.to || r.to === root || nodes.has(r.to)) continue;
        nodes.set(r.to, { id: r.to, level: 1, parent: root });
        const back = (relsOf(r.to) || []).some(x => x?.to === root);
        edges.push({ from: root, to: r.to, rel: r, level: 1, mutual: back });
    }
    if (depth >= 2) {
        let extra = 0;
        for (const n of [...nodes.values()].filter(x => x.level === 1)) {
            for (const r of relsOf(n.id) || []) {
                if (!r?.to || r.to === n.id || r.to === root) continue;
                const existing = findEdge(n.id, r.to);
                if (existing) { existing.mutual = true; continue; }
                if (!nodes.has(r.to)) {
                    if (extra >= maxSecond) continue;
                    nodes.set(r.to, { id: r.to, level: 2, parent: n.id });
                    extra++;
                }
                edges.push({ from: n.id, to: r.to, rel: r, level: 2, mutual: false });
            }
        }
    }
    return { root, nodes: [...nodes.values()], edges };
}

/**
 * Radial layout in a w×h box: root in the centre, its people on an ellipse around it,
 * second-level people fanned out behind the person they belong to. Adds x, y (box units) to each node.
 */
export function layoutWeb(graph, { w = 860, h = 520 } = {}) {
    const cx = w / 2, cy = h / 2;
    const first = graph.nodes.filter(n => n.level === 1);
    const r1x = w * (first.length > 8 ? 0.35 : 0.31), r1y = h * 0.32;
    const r2x = w * 0.46, r2y = h * 0.44;
    const angle = new Map();
    const pos = new Map([[graph.root, { x: cx, y: cy }]]);
    first.forEach((n, i) => {
        const a = -90 + (i * 360) / Math.max(1, first.length);
        angle.set(n.id, a);
        pos.set(n.id, { x: cx + r1x * Math.cos(a * Math.PI / 180), y: cy + r1y * Math.sin(a * Math.PI / 180) });
    });
    const byParent = new Map();
    for (const n of graph.nodes.filter(x => x.level === 2)) byParent.set(n.parent, [...(byParent.get(n.parent) || []), n]);
    const spread = Math.max(10, Math.min(22, 200 / Math.max(1, first.length * 2)));
    for (const [parent, kids] of byParent) {
        const base = angle.get(parent) ?? 0;
        kids.forEach((n, j) => {
            const a = base + (j - (kids.length - 1) / 2) * spread;
            pos.set(n.id, {
                x: Math.min(w - 40, Math.max(40, cx + r2x * Math.cos(a * Math.PI / 180))),
                y: Math.min(h - 34, Math.max(34, cy + r2y * Math.sin(a * Math.PI / 180))),
            });
        });
    }
    return { ...graph, w, h, nodes: graph.nodes.map(n => ({ ...n, ...pos.get(n.id) })) };
}

/**
 * Tree layout: the root's relationships grouped by type (in the order of `types`, others after, untyped last),
 * each person with their own links underneath (depth 2). Returns [{ type, items: [{ rel, mutual, children: [rel] }] }].
 */
export function groupTree(graph, types = []) {
    const kids = (id) => graph.edges.filter(e => e.level === 2 && e.from === id).map(e => e.rel);
    const items = graph.edges.filter(e => e.level === 1).map(e => ({ rel: e.rel, mutual: e.mutual, children: kids(e.to) }));
    const order = (t) => { const i = types.indexOf(t); return i >= 0 ? i : t ? types.length : types.length + 1; };
    const groups = new Map();
    for (const it of items) {
        const t = it.rel.type || '';
        groups.set(t, [...(groups.get(t) || []), it]);
    }
    return [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0])).map(([type, list]) => ({ type, items: list }));
}

const SCALE = ['#ef476f', '#f28482', '#e9c46a', '#a7abb5', '#90be6d', '#06d6a0', '#8ecae6', '#c77dff'];

/** A colour for an attitude by its place in the (worst → best) list; unknown ones are grey. */
export function attitudeColor(attitude, attitudes = []) {
    const i = attitudes.indexOf(attitude);
    if (i < 0) return '#8a8f9c';
    if (attitudes.length < 2) return SCALE[4];
    return SCALE[Math.round((i * (SCALE.length - 1)) / (attitudes.length - 1))];
}

/**
 * Full directional relationship web around `root`:
 * Traverses both outgoing AND incoming links via BFS up to `maxDepth` (Infinity = full connected component, capped at `maxNodes`),
 * then collects EVERY directed edge (from -> to) where both endpoints are visible, preserving both directions of mutual links
 * as separate edges (marked `dual: true` when the reverse edge also exists).
 */
export function buildFullRelationshipWeb(root, { allIds = [], relsOf = () => [], maxDepth = Infinity, maxNodes = 40 } = {}) {
    const idSet = new Set([root, ...(allIds || [])].filter(Boolean));
    // Build complete directed edge list & undirected adjacency map across known ids
    const allEdges = [];
    const seenEdge = new Set();
    const adj = new Map();
    const link = (a, b) => {
        if (!adj.has(a)) adj.set(a, new Set());
        if (!adj.has(b)) adj.set(b, new Set());
        adj.get(a).add(b);
        adj.get(b).add(a);
    };
    // Scan all known ids and any newly discovered target ids (handles arbitrarily deep chains)
    const scanned = new Set();
    const scanQueue = [...idSet];
    while (scanQueue.length) {
        const id = scanQueue.shift();
        if (scanned.has(id)) continue;
        scanned.add(id);
        for (const r of relsOf(id) || []) {
            const to = r?.to;
            if (!to || to === id) continue;
            const k = `${id}\0${to}`;
            if (seenEdge.has(k)) continue;
            seenEdge.add(k);
            idSet.add(to);
            allEdges.push({ from: id, to, rel: r });
            link(id, to);
            if (!scanned.has(to)) scanQueue.push(to);
        }
    }

    // Undirected BFS from root up to maxDepth / maxNodes
    const dist = new Map([[root, 0]]);
    const queue = [root];
    while (queue.length && dist.size < maxNodes) {
        const cur = queue.shift();
        const d = dist.get(cur);
        if (d >= maxDepth) continue;
        for (const next of adj.get(cur) || []) {
            if (dist.has(next)) continue;
            if (dist.size >= maxNodes) break;
            dist.set(next, d + 1);
            queue.push(next);
        }
    }

    const nodes = [...dist.keys()].map(id => ({ id, depth: dist.get(id) }));
    const visible = new Set(dist.keys());
    const visibleEdges = allEdges.filter(e => visible.has(e.from) && visible.has(e.to));
    const pairSet = new Set(visibleEdges.map(e => `${e.from}\0${e.to}`));
    const edges = visibleEdges.map(e => ({ ...e, dual: pairSet.has(`${e.to}\0${e.from}`) }));
    return { root, nodes, edges };
}

/**
 * Deterministic force-directed layout in a w×h box.
 * Clusters connected characters naturally and keeps cross-edges readable.
 * Reuses positions from `existing` (Map<id, {x, y}>) unless `forceReset` is true.
 */
export function layoutForceWeb(graph, { w = 900, h = 560, existing = null, forceReset = false } = {}) {
    const cx = w / 2, cy = h / 2;
    const nodes = graph.nodes || [];
    const edges = graph.edges || [];
    const pos = new Map();
    const validPos = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
    const needsSim = forceReset || !existing || nodes.some(n => !validPos(existing.get(n.id)));

    nodes.forEach((n, i) => {
        if (!forceReset && validPos(existing?.get(n.id))) {
            const p = existing.get(n.id);
            pos.set(n.id, { x: p.x, y: p.y, vx: 0, vy: 0 });
        } else {
            const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
            const r = n.id === graph.root ? 0 : (135 + (n.depth || 1) * 70);
            pos.set(n.id, { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r, vx: 0, vy: 0 });
        }
    });

    if (needsSim && nodes.length > 1) {
        const idealLen = Math.max(155, Math.min(220, 260 - nodes.length * 6));
        const seenPairs = new Set();
        const uniquePairs = [];
        for (const e of edges) {
            const k = e.from < e.to ? `${e.from}\0${e.to}` : `${e.to}\0${e.from}`;
            if (seenPairs.has(k)) continue;
            seenPairs.add(k);
            uniquePairs.push([e.from, e.to]);
        }
        for (let iter = 0; iter < 150; iter++) {
            for (let i = 0; i < nodes.length; i++) {
                for (let j = i + 1; j < nodes.length; j++) {
                    const a = pos.get(nodes[i].id), b = pos.get(nodes[j].id);
                    const dx = b.x - a.x, dy = b.y - a.y;
                    const d = Math.hypot(dx, dy) || 1;
                    const f = 32000 / (d * d);
                    const fx = (dx / d) * f, fy = (dy / d) * f;
                    a.vx -= fx; a.vy -= fy;
                    b.vx += fx; b.vy += fy;
                }
            }
            for (const [u, v] of uniquePairs) {
                const a = pos.get(u), b = pos.get(v);
                if (!a || !b) continue;
                const dx = b.x - a.x, dy = b.y - a.y;
                const d = Math.hypot(dx, dy) || 1;
                const f = (d - idealLen) * 0.045;
                const fx = (dx / d) * f, fy = (dy / d) * f;
                a.vx += fx; a.vy += fy;
                b.vx -= fx; b.vy -= fy;
            }
            for (const n of nodes) {
                const p = pos.get(n.id);
                p.vx += (cx - p.x) * 0.012;
                p.vy += (cy - p.y) * 0.012;
                p.x = Math.max(70, Math.min(w - 70, p.x + p.vx * 0.35));
                p.y = Math.max(60, Math.min(h - 60, p.y + p.vy * 0.35));
                p.vx *= 0.6; p.vy *= 0.6;
            }
        }
    }

    return {
        ...graph,
        w,
        h,
        nodes: nodes.map(n => ({ ...n, x: pos.get(n.id).x, y: pos.get(n.id).y })),
    };
}
