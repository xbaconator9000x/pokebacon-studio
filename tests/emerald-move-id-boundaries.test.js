import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { auditMoveIdBoundaries } from '../scripts/audit-emerald-move-id-boundaries.mjs';

const path = 'src/message.c';
const code = 'if (move >= MOVES_COUNT && !IsZMove(move))';
const source = code + '\n    return fallback;\n';

async function fixture(t) {
    const root = await mkdtemp(join(tmpdir(), 'pb-move-id-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    await Promise.all(['src', 'include', 'data'].map(dir => mkdir(join(root, dir))));
    await writeFile(join(root, path), source);
    const files = {
        [path]: {
            sha256: createHash('sha256').update(source).digest('hex'),
            uses: [{ code, classification: 'display-normal-or-special' }],
        },
    };
    return { root, files, get: () => auditMoveIdBoundaries(root, { pin: 'fixture', files }) };
}

test('known classifications include actual line numbers; unrelated identifiers are not matched', async t => {
    const { root, get } = await fixture(t);
    await writeFile(join(root, 'src/other.c'), 'int count = FIELD_MOVES_COUNT;');
    const { cases, errors } = await get();
    assert.deepEqual(errors, []);
    assert.deepEqual(cases, [{ path, line: 1, code, classification: 'display-normal-or-special' }]);
});

test('new consumers or duplicate uses require review', async t => {
    const { root, get } = await fixture(t);
    await writeFile(join(root, 'data/new.inc'), '.if MOVES_COUNT_ALL > 2048');
    await writeFile(join(root, path), source + '\n' + code + source);
    assert.deepEqual((await get()).errors.sort(), [
        'data/new.inc:1: unclassified use: .if MOVES_COUNT_ALL > 2048',
        'src/message.c: move-ID boundary uses changed',
        'src/message.c: reviewed file context changed',
    ]);
});

test('changed adjacent behaviour and removal fail closed', async t => {
    const { root, get } = await fixture(t);
    await writeFile(join(root, path), source.replace('fallback', 'broken'));
    assert.deepEqual((await get()).errors, ['src/message.c: reviewed file context changed']);
    await rm(join(root, path));
    assert.deepEqual((await get()).errors, ['src/message.c: all reviewed uses missing']);
});

test('move table rows may change when the reviewed table-bound declaration is unchanged', async t => {
    const { root, files, get } = await fixture(t);
    files[path].sha256 = null;
    await writeFile(join(root, path), source + '\n[MOVE_SCRATCH] = { .power = 60 },\n');
    assert.deepEqual((await get()).errors, []);
    await writeFile(join(root, path), source.replace('MOVES_COUNT', 'MOVES_COUNT_ALL'));
    assert.deepEqual((await get()).errors, ['src/message.c: move-ID boundary uses changed']);
});
