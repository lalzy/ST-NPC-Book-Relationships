// Relationships logic (src/relationships.js): instance copies and drift, dispositions, LLM changes, targets, listed
// values, applying changes, paired types and mirrored relationships.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    USER_REF, relationshipsForInstance, relationshipDrift, DISPOSITION_MIN, DISPOSITION_MAX, clampDisposition,
    parseDispositionLevels, dispositionLabel, dispositionOf, relationshipFeeling, normalizeRelationshipChanges,
    resolveRelationshipTarget, pickListed, applyRelationshipChanges, initialRelationshipsForNewNpc,
    parseRelationshipTypes, relationshipTypeNames, reverseRelationshipType, mirrorRelationship,
} from '../../src/relationships.js';

const TYPES = ['Friend', 'Employer <> Employee', 'Master <-> Apprentice', 'Rival'];
const ATT = ['Hates', 'Dislikes', 'Neutral', 'Likes', 'Loves'];

test('relationshipsForInstance: a copy with origin; entries without "to" dropped; disposition kept only when a number', () => {
    const src = [{ to: 'bram', type: 'Friend', attitude: 'Likes', note: 'old pal', disposition: 70 }, { type: 'x' }, { to: 'user', disposition: 'high' }];
    const out = relationshipsForInstance(src);
    assert.deepEqual(out, [
        { to: 'bram', type: 'Friend', attitude: 'Likes', note: 'old pal', disposition: 70, origin: { type: 'Friend', attitude: 'Likes', note: 'old pal', disposition: 70 } },
        { to: 'user', type: '', attitude: '', note: '', origin: { type: '', attitude: '', note: '' } },
    ]);
    out[0].origin.type = 'changed';
    assert.equal(src[0].type, 'Friend');
    assert.deepEqual(relationshipsForInstance(null), []);
});

test('relationshipDrift: new without origin, changed when any of type / attitude / note / disposition moved, else ""', () => {
    const [r] = relationshipsForInstance([{ to: 'a', type: 'Friend', attitude: 'Likes', disposition: 50 }]);
    assert.equal(relationshipDrift(r), '');
    for (const k of ['type', 'attitude', 'note']) assert.equal(relationshipDrift({ ...r, [k]: 'z' }), 'changed', k);
    assert.equal(relationshipDrift({ ...r, disposition: 51 }), 'changed');
    assert.equal(relationshipDrift({ to: 'a' }), 'new');
    assert.equal(relationshipDrift(null), 'new');
});

test('clampDisposition: whole, inside 0-100, junk → 0', () => {
    assert.deepEqual([DISPOSITION_MIN, DISPOSITION_MAX], [0, 100]);
    assert.equal(clampDisposition(55.6), 56);
    assert.equal(clampDisposition(-5), 0);
    assert.equal(clampDisposition(250), 100);
    assert.equal(clampDisposition('x'), 0);
});

test('parseDispositionLevels / dispositionLabel: "<from>: <label>" lines, sorted; the lowest level below all of them', () => {
    const levels = parseDispositionLevels(['70: Friendly', '0 Hostile', '45 = Neutral', 'junk', '120: Devoted']);
    assert.deepEqual(levels, [{ min: 0, label: 'Hostile' }, { min: 45, label: 'Neutral' }, { min: 70, label: 'Friendly' }, { min: 100, label: 'Devoted' }]);
    assert.equal(dispositionLabel(44, levels), 'Hostile');
    assert.equal(dispositionLabel(45, levels), 'Neutral');
    assert.equal(dispositionLabel(100, levels), 'Devoted');
    assert.equal(dispositionLabel(10, [{ min: 20, label: 'Cold' }]), 'Cold');
    assert.equal(dispositionLabel(10, []), '');
});

test('dispositionOf / relationshipFeeling: own disposition, else the start; feeling = attitude, or the level in disposition mode', () => {
    assert.equal(dispositionOf({ disposition: 12 }), 12);
    assert.equal(dispositionOf({}, 61.4), 61);
    assert.equal(dispositionOf(null), 50);
    const mode = { start: 50, levels: parseDispositionLevels(['0: Hostile', '45: Neutral', '70: Friendly']) };
    assert.equal(relationshipFeeling({ attitude: 'Likes', disposition: 80 }), 'Likes');
    assert.equal(relationshipFeeling({ attitude: 'Likes', disposition: 80 }, mode), 'Friendly');
    assert.equal(relationshipFeeling({ attitude: 'Likes' }, mode), 'Neutral', 'no disposition yet: the start value');
});

test('normalizeRelationshipChanges: object or list; strings are attitudes; null / remove / left remove; relation / feeling aliases; dispositions', () => {
    assert.deepEqual(normalizeRelationshipChanges({ user: 'Loves', bram: null, cara: { remove: true }, dan: { type: ' Friend ', note: '', relation: 'x' }, eve: { relation: 'Rival', feeling: 'Hates' }, fay: 7 }), [
        { ref: 'user', attitude: 'Loves' }, { ref: 'bram', remove: true }, { ref: 'cara', remove: true }, { ref: 'dan', type: 'Friend' }, { ref: 'eve', type: 'Rival', attitude: 'Hates' },
    ]);
    assert.deepEqual(normalizeRelationshipChanges([{ to: 'a', disposition: '+5' }, { id: 'b', disposition: -3 }, { name: 'c', disposition: 'lots' }, { left: true, to: 'd' }, { note: 'no ref' }]), [
        { ref: 'a', disposition: 5 }, { ref: 'b', disposition: -3 }, { ref: 'c', disposition: NaN }, { ref: 'd', remove: true },
    ]);
    assert.deepEqual(normalizeRelationshipChanges([{ user: { type: 'Friend', attitude: 'Likes' } }, { bram: { disposition: 5 } }]), [
        { ref: 'user', type: 'Friend', attitude: 'Likes' }, { ref: 'bram', disposition: 5 },
    ]);
    assert.deepEqual(normalizeRelationshipChanges('junk'), []);
});

test('resolveRelationshipTarget: user words and the persona name → "user"; id; exact name; else a cleaned id', () => {
    const people = { bram: { id: 'bram', name: 'Bram the Bold' } };
    for (const w of ['user', 'You', 'PLAYER', 'persona', 'Svenn']) assert.equal(resolveRelationshipTarget(w, people, 'Svenn'), USER_REF, w);
    assert.equal(resolveRelationshipTarget('BRAM', people), 'bram');
    assert.equal(resolveRelationshipTarget('bram the bold', people), 'bram');
    assert.equal(resolveRelationshipTarget('Old Tom!', people), 'old_tom');
    assert.equal(resolveRelationshipTarget('', people), '');
});

test('pickListed: case-insensitive, plurals find the singular; never invents a value', () => {
    assert.equal(pickListed('friends', ['Friend']), 'Friend');
    assert.equal(pickListed('BOSSES', ['Boss']), 'Boss');
    assert.equal(pickListed('Good friends', ['Friend']), null);
    assert.equal(pickListed('Friend', []), null);
});

test('applyRelationshipChanges: listed type / attitude only; a new relationship needs a type; removal; self ignored', () => {
    const types = relationshipTypeNames(TYPES);
    const list = [{ to: 'bram', type: 'Friend', attitude: 'Likes', note: '' }];
    const r = applyRelationshipChanges(list, [
        { ref: 'bram', attitude: 'loves', note: 'saved my life' },
        { ref: 'cara', attitude: 'Likes' },
        { ref: 'dan', type: 'employees', attitude: 'Adores' },
        { ref: 'eve', type: 'Best mate' },
        { ref: 'me', type: 'Friend' },
        { ref: 'zed', remove: true },
    ], { types, attitudes: ATT, self: 'me' });
    assert.deepEqual(r.list, [{ to: 'bram', type: 'Friend', attitude: 'Loves', note: 'saved my life' }, { to: 'dan', type: 'Employee', attitude: '', note: '' }]);
    assert.deepEqual(r.changed, ['bram', 'dan']);
    assert.deepEqual(r.rejected, ['cara: new relationship without a type', 'dan: attitude "Adores"', 'eve: type "Best mate"']);
    assert.equal(list[0].attitude, 'Likes', 'the list passed in is unchanged');
    const rm = applyRelationshipChanges(r.list, [{ ref: 'bram', remove: true }], {});
    assert.deepEqual(rm.list.map(x => x.to), ['dan']);
    assert.deepEqual(rm.changed, ['bram']);
});

test('applyRelationshipChanges in disposition mode: points added (or set), clamped; attitude rejected; bad numbers rejected', () => {
    const types = relationshipTypeNames(TYPES);
    const list = [{ to: 'bram', type: 'Friend', attitude: '', note: '', disposition: 95 }];
    const d = { start: 50 };
    let r = applyRelationshipChanges(list, [{ ref: 'bram', disposition: 10 }, { ref: 'cara', type: 'Rival', disposition: -20 }, { ref: 'dan', type: 'Friend', attitude: 'Loves' }, { ref: 'eve', type: 'Friend', disposition: NaN }], { types, attitudes: ATT, disposition: d });
    assert.equal(r.list.find(x => x.to === 'bram').disposition, 100);
    assert.equal(r.list.find(x => x.to === 'cara').disposition, 30, 'from the start value 50');
    assert.equal(r.list.find(x => x.to === 'dan').attitude, '');
    assert.deepEqual(r.rejected, ['dan: attitude "Loves" (disposition mode)', 'eve: disposition "NaN"']);
    r = applyRelationshipChanges(list, [{ ref: 'bram', disposition: 20 }], { types, disposition: { start: 50, set: true } });
    assert.equal(r.list[0].disposition, 20);
    r = applyRelationshipChanges(list, [{ ref: 'bram', disposition: 5 }], { types });
    assert.deepEqual(r.rejected, ['bram: disposition "5"'], 'a disposition without disposition mode');
    assert.deepEqual(r.changed, []);
});

test('applyRelationshipChanges: the resolver maps refs; nothing touched → not changed', () => {
    const r = applyRelationshipChanges([{ to: 'user', type: 'Friend', attitude: 'Likes', note: '' }], [{ ref: 'You' }], { resolve: (x) => (x === 'You' ? 'user' : x) });
    assert.deepEqual(r.changed, []);
});

test('parseRelationshipTypes / reverseRelationshipType: single and paired types (<>, <->, ↔, ⇄)', () => {
    const { types, reverse } = parseRelationshipTypes([...TYPES, 'Parent ↔ Child', 'Owner ⇄ Pet', '', 'Friend']);
    assert.deepEqual(types, ['Friend', 'Employer', 'Employee', 'Master', 'Apprentice', 'Rival', 'Parent', 'Child', 'Owner', 'Pet']);
    assert.equal(reverse.get('Friend'), 'Friend');
    assert.equal(reverseRelationshipType('employer', TYPES), 'Employee');
    assert.equal(reverseRelationshipType('Apprentice', TYPES), 'Master');
    assert.equal(reverseRelationshipType('Stranger', TYPES), 'Stranger');
    assert.equal(reverseRelationshipType(undefined, TYPES), '');
});

test('mirrorRelationship: the reverse entry once (never overwritten), paired type, same attitude and disposition', () => {
    let r = mirrorRelationship([], 'bram', { to: 'cara', type: 'Employer', attitude: 'Likes', disposition: 66, note: 'n' }, TYPES);
    assert.deepEqual(r, { list: [{ to: 'bram', type: 'Employee', attitude: 'Likes', note: '', disposition: 66 }], added: true });
    r = mirrorRelationship(r.list, 'bram', { type: 'Rival' }, TYPES);
    assert.equal(r.added, false);
    assert.equal(r.list[0].type, 'Employee');
    assert.equal(mirrorRelationship(null, '', {}).added, false);
});

test('initialRelationshipsForNewNpc: defaults to Stranger toward user when LLM omits relationships', () => {
    const types = ['Stranger', ...relationshipTypeNames(TYPES)];
    const r = initialRelationshipsForNewNpc(undefined, { types, attitudes: ATT, self: 'aldric' });
    assert.deepEqual(r.list, [{ to: 'user', type: 'Stranger', attitude: 'Neutral', note: '' }]);
    const d = initialRelationshipsForNewNpc(undefined, { types, attitudes: ATT, self: 'aldric', disposition: { start: 50, set: false } });
    assert.deepEqual(d.list, [{ to: 'user', type: 'Stranger', attitude: '', note: '', disposition: 50 }]);
});

test('initialRelationshipsForNewNpc: uses LLM-specified relationship, falls back to Stranger type if omitted, and adds Stranger user link when only NPC links given', () => {
    const types = ['Stranger', ...relationshipTypeNames(TYPES)];
    // Explicit user relationship from LLM
    const explicit = initialRelationshipsForNewNpc({ user: { type: 'Friend', attitude: 'Likes', note: 'Old pal' } }, { types, attitudes: ATT, self: 'aldric' });
    assert.deepEqual(explicit.list, [{ to: 'user', type: 'Friend', attitude: 'Likes', note: 'Old pal' }]);
    // Attitude/note given without type -> falls back to Stranger instead of rejecting
    const noType = initialRelationshipsForNewNpc({ user: { attitude: 'Dislikes', note: 'Suspicious' } }, { types, attitudes: ATT, self: 'aldric' });
    assert.deepEqual(noType.list, [{ to: 'user', type: 'Stranger', attitude: 'Dislikes', note: 'Suspicious' }]);
    // Only another NPC specified -> keeps that link and adds default Stranger link to user
    const npcOnly = initialRelationshipsForNewNpc({ seraphina: { type: 'Master', attitude: 'Likes' } }, { types, attitudes: ATT, self: 'aldric' });
    assert.deepEqual(npcOnly.list, [
        { to: 'seraphina', type: 'Master', attitude: 'Likes', note: '' },
        { to: 'user', type: 'Stranger', attitude: 'Neutral', note: '' },
    ]);
    // Disposition mode with delta
    const dispDelta = initialRelationshipsForNewNpc({ user: { type: 'Rival', disposition: -15, note: 'Cold glare' } }, { types, attitudes: ATT, self: 'aldric', disposition: { start: 50, set: false } });
    assert.deepEqual(dispDelta.list, [{ to: 'user', type: 'Rival', attitude: '', note: 'Cold glare', disposition: 35 }]);
    // Scene members: connects to user AND every active NPC in the scene (skipping self, preserving LLM-specified links)
    const sceneRels = initialRelationshipsForNewNpc(
        { seraphina: { type: 'Master', attitude: 'Likes' } },
        { types, attitudes: ATT, self: 'aldric', sceneIds: ['user', 'seraphina', 'bram', 'aldric'] },
    );
    assert.deepEqual(sceneRels.list, [
        { to: 'seraphina', type: 'Master', attitude: 'Likes', note: '' },
        { to: 'user', type: 'Stranger', attitude: 'Neutral', note: '' },
        { to: 'bram', type: 'Stranger', attitude: 'Neutral', note: '' },
    ]);
});

