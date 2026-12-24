#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const reviewed = JSON.parse(await readFile(new URL('../qa/native/emerald-move-id-boundaries.json', import.meta.url), 'utf8'));
const token = /\b(?:MOVES_COUNT(?:_GEN9|_ALL|_Z|_DYNAMAX)?|(?:FIRST|LAST)_(?:Z|MAX)_MOVE|MOVE_RANDOM_TEACHABLE)\b/;
const sourceExtension = /\.(?:c|h|s|inc)$/i;

async function scan(root, dir, found) {
    for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
        const path = dir + '/' + entry.name;
        if (entry.isSymbolicLink()) throw new Error('Cannot audit linked path: ' + path);
        if (entry.isDirectory()) await scan(root, path, found);
        else if (entry.isFile() && sourceExtension.test(path)) {
            const buffer = await readFile(join(root, path));
            const text = buffer.toString('utf8');
            if (!token.test(text)) continue;
            const lines = text.split(/\r?\n/).map((code, index) => ({ code: code.trim(), line: index + 1 }));
            found.set(path, {
                sha256: createHash('sha256').update(buffer).digest('hex'),
                uses: lines.filter(({ code }) => token.test(code)),
            });
        }
    }
}

export async function auditMoveIdBoundaries(root, expected = reviewed) {
    const found = new Map();
    for (const dir of ['src', 'include', 'data']) await scan(root, dir, found);
    const cases = [];
    const errors = [];
    for (const [path, actual] of found) {
        const signature = Object.hasOwn(expected.files, path) ? expected.files[path] : undefined;
        if (!signature) {
            for (const { line, code } of actual.uses) errors.push(path + ':' + line + ': unclassified use: ' + code);
            continue;
        }
        if (signature.sha256 && signature.sha256 !== actual.sha256) errors.push(path + ': reviewed file context changed');
        if (JSON.stringify(signature.uses.map(row => row.code)) !== JSON.stringify(actual.uses.map(row => row.code)))
            errors.push(path + ': move-ID boundary uses changed');
        else
            actual.uses.forEach((row, idx) => cases.push({ path, ...row, classification: signature.uses[idx].classification }));
    }
    for (const path of Object.keys(expected.files)) if (!found.has(path)) errors.push(path + ': all reviewed uses missing');
    return { pin: expected.pin, cases, errors };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
    try {
        if (!process.argv[2] || process.argv.length !== 3) throw new Error('Usage: node scripts/audit-emerald-move-id-boundaries.mjs EXPANSION_SOURCE_DIR');
        const { pin, cases, errors } = await auditMoveIdBoundaries(process.argv[2]);
        if (errors.length) throw new Error(errors.join('\n'));
        for (const { path, line, classification, code } of cases) console.log(path + ':' + line + ' [' + classification + '] ' + code);
        console.log('Audited ' + cases.length + ' boundary lines against ' + pin + '; this does not establish custom move support.');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
