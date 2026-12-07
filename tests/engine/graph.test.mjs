// The relationship graph and its layouts (src/relationshipGraph.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRelationshipGraph, layoutWeb, groupTree, attitudeColor } from '../../src/relationshipGraph.js';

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
