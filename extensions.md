# Building on NPC Book - Relationships (`window.NPCBookRelationships`)

NPC Book - Relationships owns **character-to-character relationship graphs, attitudes, and disposition scores**. It exposes a minimal read-only API so other extensions can query how one character feels about another without reading relationship storage directly.

## Getting the API

`window.NPCBookRelationships` (current `apiVersion: 1`) is exposed when Relationships registers:

```js
const rel = window.NPCBookRelationships;
if (rel?.dispositionOn()) {
    const score = rel.disposition('aria', 'user'); // 0-100 or null
}
```

## Public API (`window.NPCBookRelationships`)

| Member | Signature / Value | Description |
|---|---|---|
| `apiVersion` | `1` | API version number. |
| `dispositionOn()` | `() → boolean` | Returns `true` while numeric disposition mode is enabled in Relationships settings. |
| `disposition(of, toward)` | `(of: string, toward: string) → number \| null` | Returns a `0–100` disposition score for how chat NPC `of` (instance id) feels about `toward` (an NPC id or `'user'`). Returns `null` when disposition mode is off, either id is missing, or `of` has no recorded relationship with `toward`. |

## Optional Cross-Extension Integration

Relationships registers with NPC Book (`window.NPCBook.registerExtension`) under id `'relationships'` to provide:
- Per-card and per-chat relationship editors (`cardTab`, `chatTab`, `sceneTabs`, `cardHead`).
- Tracker entry parsing for `entryKeys: ['relationships']` (`onTrackerEntry`) and scene XML output (`sceneXml`).
- Any third-party extension (such as a combat consent check or dialogue system) can query `window.NPCBookRelationships.disposition(of, toward)` without depending on Relationships' internal data structures.
