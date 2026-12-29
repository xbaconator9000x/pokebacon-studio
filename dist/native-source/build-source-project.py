#!/usr/bin/env python3
"""Check or rebuild an exported Studio source project in a separate directory."""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path



CAMPAIGN_BUILD_INPUT_COUNT = 204
CAMPAIGN_BUILD_INPUT_SHA256 = 'f9e6c311738d607a8b4e136b2341ecd03e3bca0afff853fbe7f59171ec9aa262'
# The independently reviewed restoration of the FireRed encounter catalogue.
CAMPAIGN_BUILD_INPUT_RESTORED_SHA256 = '565981a2cd24e1baa88f9a7f3be8fb57f84b29655d2b98b5116142e22730422c'


def campaign_build_input_path(name):
    return (name in ('Makefile', 'sym_common.txt') or
            ('/' not in name and re.search(r'\.(?:mk|sh|ld|ps1)$', name)) or
            name.startswith(('tools/', 'libagbsyscall/')))


def campaign_build_input_digest(root):
    rows = []
    for path in root.rglob('*'):
        name = path.relative_to(root).as_posix()
        if path.is_symlink() and campaign_build_input_path(name):
            raise ValueError('Symbolic link in reviewed build tools: ' + name)
        if path.is_file() and campaign_build_input_path(name):
            rows.append(name + ':' + hashlib.sha256(path.read_bytes()).hexdigest())
    return len(rows), hashlib.sha256('\n'.join(sorted(rows)).encode('utf-8')).hexdigest()


def reviewed_campaign_build(root, report):
    spec = report.get('customCampaignBuild')
    if (report.get('engine') != 'pokeemerald' or not isinstance(spec, dict) or
            spec.get('target') != 'pikayellow' or spec.get('curatedDex') is not True or
            spec.get('supportedInStudio') is not False or
            not (root / 'include/constants/pikayellow_campaign.h').is_file()):
        raise SystemExit('Unreviewed custom campaign build target; no ROM exported.')
    try:
        fingerprint = campaign_build_input_digest(root)
    except (OSError, ValueError) as exc:
        raise SystemExit('Cannot verify reviewed campaign build tools: ' + str(exc))
    if (fingerprint[0] != CAMPAIGN_BUILD_INPUT_COUNT or
            fingerprint[1] not in (CAMPAIGN_BUILD_INPUT_SHA256, CAMPAIGN_BUILD_INPUT_RESTORED_SHA256)):
        raise SystemExit('Custom campaign build tools differ from the reviewed source. No build executed.')


def campaign_build_command(jobs):
    if not isinstance(jobs, int) or not 1 <= jobs <= 16:
        raise ValueError('Use 1–16 parallel jobs.')
    return ['make', 'BUILD=pikayellow', 'CURATED_DEX=1', '-j'+str(jobs)]


def campaign_build_environment():
    env = dict(os.environ)
    # Do not accept hidden make flags, injected makefiles or target/compile
    # overrides through the process environment. Keep the chosen toolchain.
    for key in ('MAKEFLAGS', 'MFLAGS', 'GNUMAKEFLAGS', 'MAKEFILES', 'MAKEOVERRIDES',
                'MAKELEVEL', 'MAKE', 'BUILD', 'BUILD_NAME', 'MAP_VERSION',
                'GAME_VERSION', 'GAME_CODE', 'TITLE', 'CURATED_DEX', 'RELEASE',
                'TEST', 'DEBUG', 'LTO', 'COMPARE', 'CFLAGS', 'CPPFLAGS', 'LDFLAGS',
                'O_LEVEL', 'CC', 'CXX', 'AS', 'LD', 'AR', 'RANLIB', 'BASH_ENV', 'ENV'):
        env.pop(key, None)
    if env.get('DEVKITARM'):
        env['PATH'] = str(Path(env['DEVKITARM']) / 'bin') + os.pathsep + env.get('PATH', '')
    return env


def valid_campaign_output(data):
    return (len(data) >= 0xC0 and
            data[0xA0:0xAC].rstrip(b'\0 ') == b'PIKA YELLOW' and
            data[0xAC:0xB0] == b'BPYE' and data[0xB0:0xB2] == b'01' and data[0xBC] == 0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build', action='store_true')
    parser.add_argument('--jobs', type=int, default=2, choices=range(1,17), metavar='1..16', help='Parallel make jobs (default: 2)')
    parser.add_argument('--rom', type=Path, help='CFRU base ROM; never modified')
    parser.add_argument('--output', type=Path, default=Path('Studio_Build.gba'))
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    report = json.loads((root / 'studio/source-report.json').read_text())
    campaign = (root / 'include/constants/pikayellow_campaign.h').is_file() or bool(report.get('customCampaignBuild'))
    if campaign:
        reviewed_campaign_build(root, report)
        if args.rom:
            raise SystemExit('The reviewed combined campaign does not use a base ROM input.')
    cfru = report['engine'] in ('cfru', 'shiny')
    hns = not campaign and report.get('sourceProfile') == 'heart-soul-2.0.6'
    if hns and (report['engine'] != 'pokeemerald' or
                'POKEMON_HNS' not in (root / 'Makefile').read_text() or
                not (root / 'check_history.sh').is_file()):
        raise SystemExit('Expected an H&S 2.0.6 source project with its native build target.')
    tools = ['arm-none-eabi-gcc', 'arm-none-eabi-as', 'arm-none-eabi-ld',
             'arm-none-eabi-objcopy', 'grit'] if cfru else ['make', 'gcc']
    if campaign:
        tools = ['make', 'gcc', 'g++', 'python3', 'pkg-config', 'arm-none-eabi-gcc', 'arm-none-eabi-as',
                 'arm-none-eabi-ld', 'arm-none-eabi-objcopy', 'arm-none-eabi-objdump', 'arm-none-eabi-cpp']
    path = os.environ.get('PATH', '')
    if campaign and os.environ.get('DEVKITARM'):
        path = str(Path(os.environ['DEVKITARM']) / 'bin') + os.pathsep + path
    missing = [t for t in tools if not shutil.which(t, path=path)]
    print(report['engineName'] + ': ' + str(len(report['changes'])) + ' changed files')
    if missing:
        raise SystemExit('Install the project toolchain first. Missing: ' + ', '.join(missing))
    if campaign and subprocess.run(['pkg-config', '--exists', 'libpng', 'zlib'], env=campaign_build_environment(),
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
        raise SystemExit('Install or configure the host libpng and zlib development packages before building.')
    if not args.build:
        print('Preflight passed. Run with --build to compile.')
        return
    output = args.output.resolve()
    if output.exists():
        raise SystemExit('Choose a new output filename; existing ROMs are not overwritten.')
    with tempfile.TemporaryDirectory(prefix='studio-source-build-') as temp:
        working = Path(temp) / 'project'
        # Source-native multiboot images under data/ are build inputs, not
        # playable exported ROMs. Match the source archive importer.
        def ignore(directory, names):
            rel = Path(directory).relative_to(root)
            return {name for name in names
                    if name in ('.git', 'build') or name.lower().endswith('.sav')
                    or (name.lower().endswith('.gba') and
                        'data' not in rel.parts)}
        shutil.copytree(root, working, ignore=ignore)
        if campaign:
            # Validate the copied build tools again before executing the exact
            # hardcoded native target, never a command from the source report.
            reviewed_campaign_build(working, report)
            (working / '.histignore').touch()
            command = campaign_build_command(args.jobs)
            expected = working / 'pokepikayellow.gba'
        elif cfru:
            if not args.rom or not args.rom.is_file():
                raise SystemExit('CFRU requires --rom /path/to/BPRE0.gba')
            config = (working / 'scripts/make.py').read_text()
            match = re.search(r'^ROM_NAME\s*=\s*[\'"]([^\'"]+)[\'"]', config, re.M)
            if not match or Path(match[1]).name != match[1]:
                raise SystemExit('Unsupported CFRU base-ROM filename configuration.')
            shutil.copyfile(args.rom, working / match[1])
            insert = (working / 'scripts/insert.py').read_text()
            product = re.search(r'^ROM_NAME\s*=\s*[\'"]([^\'"]+)[\'"]', insert, re.M)
            if not product or Path(product[1]).name != product[1] or product[1] == match[1]:
                raise SystemExit('Unsupported CFRU output filename configuration.')
            command = [sys.executable, 'scripts/make.py']
            expected = working / product[1]
        else:
            if hns:
                # Exported ZIPs intentionally contain no Git history. H&S's
                # upstream check_history.sh explicitly documents this marker.
                (working / '.histignore').touch()
                command = ['make', '-j'+str(args.jobs), 'hns']
                expected = working / 'pokehns.gba'
            else:
                command = ['make', '-j'+str(args.jobs)]
                expected = None
        result = subprocess.run(command, cwd=working, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True,
                                env=campaign_build_environment() if campaign else None)
        print(result.stdout)
        if result.returncode or re.search(r'(?im)^\s*(error[: ]|symbol missing:|there was an error|error compiling|errror!|unknown event type|devkit.*not found)', result.stdout):
            raise SystemExit('Source build failed; no ROM exported.')
        products = [expected] if expected else list(working.glob('*.gba'))
        products = [p for p in products if p and p.is_file()]
        if len(products) != 1:
            raise SystemExit('Build did not produce one identifiable GBA ROM.')
        data = products[0].read_bytes()
        if not 0xC0 <= len(data) <= 32 * 1024 * 1024 or data[0xB2] != 0x96:
            raise SystemExit('Build output is not a valid GBA ROM.')
        if ((-sum(data[0xA0:0xBD]) - 0x19) & 255) != data[0xBD]:
            raise SystemExit('Build output has an invalid GBA header checksum.')
        if campaign and not valid_campaign_output(data):
            raise SystemExit('Build did not produce the reviewed BPYE PikaYellow ROM. No ROM exported.')
        if cfru and data == args.rom.read_bytes():
            raise SystemExit('Unchanged ROM produced; no ROM exported.')
        shutil.copyfile(products[0], output)
        print('Saved ' + str(output) + '\nSHA256 ' + hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    main()
