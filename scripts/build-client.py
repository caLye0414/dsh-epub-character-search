#!/usr/bin/env python3
"""Assemble the browser entry in the DSH module-loader format.

The Client loader expects one file declaring window.__ModuleLoader__.load({
id, factory(require) }) and evaluates it in the page that already provides
React through require('react'). Source fragments live in src/client/ and are
plain React.createElement calls, so no bundler or external dependency is
needed to build the runtime entry.
"""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parent.parent
PKG = '@calye0414/dsh-epub-character-search'
SRC = ROOT / 'src' / 'client'


def read(name: str) -> str:
    return (SRC / name).read_text(encoding='utf-8')


def main() -> None:
    css = read('styles.css')
    locales = read('locales.js')
    core = read('core.js')
    components = read('components.js')
    app = read('app.js')
    agent_tools = read('agent-tools.js')
    out = ROOT / 'client.js'
    parts = [
        '/** Built runtime artifact: assemble with `python3 scripts/build-client.py`. */',
        'window.__ModuleLoader__.load({',
        f'  id: {json.dumps(PKG)},',
        '  factory(require) {',
        "    'use strict'",
        "    const React = require('react')",
        '    const h = React.createElement',
        f'    const CLIENT_STYLES = {json.dumps(css, ensure_ascii=False)}',
        '',
        locales,
        core,
        components,
        app,
        agent_tools,
        '',
        "    return { inject: ['slots', 'layout', 'locale'], apply: applyClient }",
        '  },',
        '})',
        '',
    ]
    out.write_text('\n'.join(parts), encoding='utf-8')
    print(f'built {out.relative_to(ROOT)} ({out.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
