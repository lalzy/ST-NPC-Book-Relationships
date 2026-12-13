// The relationship graph and its layouts (src/relationshipGraph.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRelationshipGraph, buildFullRelationshipWeb, layoutWeb, layoutForceWeb, groupTree, attitudeColor } from '../../src/relationshipGraph.js';

const rels = {
    root: [{ to: 'a', type: 'Friend' }, { to: 'b', type: 'Rival' }, { to: 'a', type: 'dup' }, { to: 'root' }, {}],
    a: [{ to: 'root' }, { to: 'b' }, { to: 'c' }, { to: 'a' }],
    b: [{ to: 'a' }, { to: 'd' }],
};
const relsOf = (id) => rels[id] || [];

test('buildRelationshipGraph: level 1 = the root\'s people, mutual when they point back; self links and duplicates skipped', () => {
    const g = buildRelationshipGraph('root', rels.root, { relsOf, depth: 1 });
    assert.deepEqual(g.nodes.map(n => [n.id, n.level, n.parent]), [['root', 0, null], ['a', 1, 'root'], ['b', 1, 'root']]);
    assert.deepEqual(g.edges.map(e => [e.from, e.to, e.mutual]), [['root', 'a', true], ['root', 'b', false]]);
});

test('buildRelationshipGraph depth 2: their links too; a link between two already linked is one edge, mutual; maxSecond caps new people', () => {
    const g = buildRelationshipGraph('root', rels.root, { relsOf });
    assert.deepEqual(g.nodes.map(n => [n.id, n.level, n.parent]), [['root', 0, null], ['a', 1, 'root'], ['b', 1, 'root'], ['c', 2, 'a'], ['d', 2, 'b']]);
    const ab = g.edges.filter(e => [e.from, e.to].sort().join() === 'a,b');
    assert.equal(ab.length, 1);
    assert.equal(ab[0].mutual, true);
    const capped = buildRelationshipGraph('root', rels.root, { relsOf, maxSecond: 1 });
    assert.deepEqual(capped.nodes.map(n => n.id), ['root', 'a', 'b', 'c']);
    assert.deepEqual(buildRelationshipGraph('x', null).nodes, [{ id: 'x', level: 0, parent: null }]);
});

test('layoutWeb: root in the centre, every node placed inside the box', () => {
    const g = layoutWeb(buildRelationshipGraph('root', rels.root, { relsOf }), { w: 800, h: 500 });
    const root = g.nodes.find(n => n.id === 'root');
    assert.deepEqual([root.x, root.y], [400, 250]);
    const first = g.nodes.find(n => n.id === 'a');
    assert.ok(Math.abs(first.x - 400) < 1 && first.y < 250, 'the first person is straight above the root');
    for (const n of g.nodes) assert.ok(n.x >= 0 && n.x <= 800 && n.y >= 0 && n.y <= 500, n.id);
    for (const n of g.nodes.filter(x => x.level === 2)) assert.ok(n.x >= 40 && n.x <= 760 && n.y >= 34 && n.y <= 466, n.id);
    assert.deepEqual([g.w, g.h], [800, 500]);
});

test('groupTree: grouped by type in the list order, others after, untyped last; children = their own links', () => {
    const root = [{ to: 'a', type: 'Rival' }, { to: 'b', type: 'Zealot' }, { to: 'c' }, { to: 'd', type: 'Friend' }, { to: 'e', type: 'Apostle' }];
    const g = buildRelationshipGraph('r', root, { relsOf: (id) => (id === 'd' ? [{ to: 'x' }] : []) });
    const t = groupTree(g, ['Friend', 'Rival']);
    assert.deepEqual(t.map(x => x.type), ['Friend', 'Rival', 'Apostle', 'Zealot', '']);
    assert.deepEqual(t[0].items[0].children, [{ to: 'x' }]);
});

test('attitudeColor: worst → best along the scale; unknown grey; a one-item list gets the middle colour', () => {
    const list = ['Hates', 'Neutral', 'Loves'];
    assert.equal(attitudeColor('Hates', list), '#ef476f');
    assert.equal(attitudeColor('Loves', list), '#c77dff');
    assert.equal(attitudeColor('Meh', list), '#8a8f9c');
    assert.equal(attitudeColor('Only', ['Only']), '#90be6d');
});

test('buildFullRelationshipWeb: traverses full web, keeps both directions as dual edges, includes cross-edges and incoming links for user', () => {
    const family = {
        mother: [{ to: 'daughter', attitude: 'Loves' }, { to: 'father', attitude: 'Warm' }],
        daughter: [{ to: 'mother', attitude: 'Hates' }, { to: 'father', attitude: 'Warm' }],
        father: [{ to: 'mother', attitude: 'Wary' }, { to: 'daughter', attitude: 'Protective' }, { to: 'user', type: 'Coworker' }],
        user: [],
    };
    const allIds = Object.keys(family);
    const full = buildFullRelationshipWeb('mother', { allIds, relsOf: id => family[id] || [] });
    assert.deepEqual(full.nodes.map(n => n.id).sort(), ['daughter', 'father', 'mother', 'user']);
    // Both directions between mother and daughter are preserved as separate dual edges
    const md = full.edges.filter(e => (e.from === 'mother' && e.to === 'daughter') || (e.from === 'daughter' && e.to === 'mother'));
    assert.equal(md.length, 2);
    assert.ok(md.every(e => e.dual === true));
    // Cross-edge father <-> daughter is included even when rooted at mother
    assert.equal(full.edges.filter(e => e.from === 'father' && e.to === 'daughter').length, 1);
    // One-way edge father -> user is marked dual: false
    const fu = full.edges.find(e => e.from === 'father' && e.to === 'user');
    assert.ok(fu && fu.dual === false);
    // Rooted at user (who has no outgoing rels): traverses incoming edges!
    const fromUser = buildFullRelationshipWeb('user', { allIds, relsOf: id => family[id] || [], maxDepth: 1 });
    assert.deepEqual(fromUser.nodes.map(n => n.id).sort(), ['father', 'user']);
    // Force layout places every node inside the box
    const laid = layoutForceWeb(full, { w: 900, h: 560 });
    for (const n of laid.nodes) {
        assert.ok(Number.isFinite(n.x) && n.x >= 0 && n.x <= 900, n.id);
        assert.ok(Number.isFinite(n.y) && n.y >= 0 && n.y <= 560, n.id);
    }
});

test('buildFullRelationshipWeb traverses deep chains through uninstanced targets not in initial allIds', () => {
    const world = {
        a: [{ to: 'b', attitude: 'Warm' }],
        b: [{ to: 'c', attitude: 'Fond' }],
        c: [{ to: 'd', attitude: 'Hostile' }],
        d: [{ to: 'a', attitude: 'Wary' }],
    };
    const g = buildFullRelationshipWeb('a', { allIds: ['a'], relsOf: id => world[id] || [] });
    assert.deepEqual(g.nodes.map(n => n.id).sort(), ['a', 'b', 'c', 'd']);
    assert.equal(g.edges.length, 4);
});

test('layoutForceWeb recovers cleanly when existing positions contain NaN or Infinity', () => {
    const family = {
        a: [{ to: 'b', attitude: 'Warm' }],
        b: [{ to: 'a', attitude: 'Warm' }],
    };
    const g = buildFullRelationshipWeb('a', { allIds: ['a', 'b'], relsOf: id => family[id] || [] });
    const bad = new Map([['a', { x: NaN, y: Infinity }], ['b', { x: 200, y: 200 }]]);
    const laid = layoutForceWeb(g, { w: 900, h: 560, existing: bad });
    for (const n of laid.nodes) {
        assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y), n.id);
    }
});

