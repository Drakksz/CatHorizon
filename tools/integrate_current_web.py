#!/usr/bin/env python3
"""Integra os assets atuais em CatHorizon com backup, origem e validação estática.

Não executa o aplicativo recuperado, não lê perfis e não atualiza provenance.json.
O diretório de trabalho contém o backup integral e os arquivos preparados. Sem
--apply, apenas prepara o resultado para revisão. Uma repetição reutiliza o mesmo
backup imutável; alterações posteriores no destino causam erro antes da escrita.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def inventory(root: Path) -> dict[str, dict]:
    result = {}
    for parent, dirs, files in os.walk(root, followlinks=False):
        for name in [*dirs, *files]:
            item = Path(parent) / name
            info = item.lstat()
            if item.is_symlink() or getattr(info, "st_file_attributes", 0) & 0x400:
                raise ValueError(f"Link/junction recusado: {item}")
        for name in files:
            item = Path(parent) / name
            data = item.read_bytes()
            result[item.relative_to(root).as_posix()] = {"sha256": sha(data), "bytes": len(data)}
    return result


NODE = r'''
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { createRequire } = require('module');
const [root, reference, baseline, backup, stage, infoPath] = process.argv.slice(2);
const requireBabel = createRequire(path.join(path.dirname(fs.realpathSync(path.join(root, 'source/packages/tui/node_modules/@opentui/solid/package.json'))), 'package.json'));
const parser = requireBabel('@babel/parser'), generate = requireBabel('@babel/generator').default;
const traverse = requireBabel('@babel/traverse').default, t = requireBabel('@babel/types');
const parse = source => parser.parse(source, { sourceType: 'unambiguous', plugins: ['importAttributes', 'explicitResourceManagement'] });
const code = ast => generate(ast, { comments: true, compact: false, jsescOption: { minimal: true } }).code + '\n';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const read = (dir, name) => fs.readFileSync(path.join(dir, name), 'utf8');
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)).map(n => e.name + '/' + n) : [e.name]);
}
function write(name, value) {
  const file = path.join(stage, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, value);
}
const sourceFiles = files(reference), localFiles = files(backup);
const productVersion = fs.readFileSync(path.join(root, 'source/VERSION'), 'utf8').trim();
if (!/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(productVersion)) throw Error('Invalid CatHorizon version');
if (sourceFiles.length !== 2878) throw Error('Expected 2878 reference assets, found ' + sourceFiles.length);
const changes = [], transplanted = [];
const rename = value => value.replace(/(?:https?:\/\/|github\.com\/)[^\s<>"']+|(?:GambiarraInfinite|Gambiarra Infinite)(?: V[45](?:\.\d+)?)?|LarpCode/g,
  token => /^(?:https?:|github\.)/.test(token) ? token : 'CatHorizon');
function brand(ast) {
  traverse(ast, {
    StringLiteral(p) {
      if (p.parent.type.startsWith('Import') || p.parent.type.startsWith('Export') || /^[A-Za-z]:[\\/]/.test(p.node.value)) return;
      const value = rename(p.node.value).replaceAll('https://discord.gg/gambiarra', 'https://github.com/Drakksz/CatHorizon/issues');
      if (value !== p.node.value) { p.node.value = value; delete p.node.extra; }
    },
    TemplateElement(p) {
      if (/^[A-Za-z]:[\\/]/.test(p.node.value.raw)) return;
      p.node.value.raw = rename(p.node.value.raw).replaceAll('https://discord.gg/gambiarra', 'https://github.com/Drakksz/CatHorizon/issues');
      if (p.node.value.cooked !== null) p.node.value.cooked = rename(p.node.value.cooked).replaceAll('https://discord.gg/gambiarra', 'https://github.com/Drakksz/CatHorizon/issues');
    },
  });
}
const moduleMap = {
  'index-DQ8o4doe.js': 'index-DwT3m3xH.js', 'logo-C5YwOsu_.js': 'logo-_3Tz97HL.js',
  'shell-CmccDd-N.js': 'shell-LvijhyD3.js', 'current-CVmUuhob.js': 'current-BIhNefvl.js',
  'health-Dl7rgX9b.js': 'health-B_M5r_k4.js', 'language-B_v-O6-g.js': 'language-BrHO2Rsk.js',
  'host-apis-k2WfHA0x.js': 'host-apis-CxL00Ts6.js', 'dist-ChKk3hqX.js': 'dist-B9YgRPxJ.js',
  'gambiarra-glitch-fx-C27E4U0G.js': 'gambiarra-glitch-fx-BstKj5Fg.js',
  'models-BUAMkQrC.js': 'models-CNcsiO2r.js', 'search-FCuzevSa.js': 'search-DjiAABzJ.js',
  'textarea-Cr1rsGOm.js': 'textarea-CIBMZI2J.js', 'row-bjb2OIaN.js': 'row-CCchnG4P.js',
};
function importedFile(name) {
  const base = path.basename(name);
  if (moduleMap[base]) return './' + moduleMap[base];
  if (fs.existsSync(path.join(reference, '_assets', base))) return name;
  throw Error('Explicit import mapping required: ' + name);
}
function lift(oldName, roots, destination) {
  const ast = parse(read(backup, '_assets/' + oldName)); let scope;
  traverse(ast, { Program(p) { scope = p.scope; p.stop(); } });
  const selected = new Set(), imports = new Set();
  function visit(name) {
    if (selected.has(name) || imports.has(name)) return;
    const binding = scope.getBinding(name);
    if (!binding) throw Error('Legacy binding missing: ' + name);
    if (binding.path.isImportSpecifier() || binding.path.isImportDefaultSpecifier()) { imports.add(name); return; }
    selected.add(name);
    binding.path.traverse({ ReferencedIdentifier(p) {
      const dep = p.scope.getBinding(p.node.name);
      if (dep && dep.scope === scope) visit(p.node.name);
    }});
  }
  roots.forEach(visit);
  const all = [...selected, ...imports], importNodes = [];
  for (const node of ast.program.body.filter(n => n.type === 'ImportDeclaration')) {
    const specs = node.specifiers.filter(s => imports.has(s.local.name));
    if (!specs.length) continue;
    const next = t.cloneNode(node, true); next.specifiers = specs.map(s => t.cloneNode(s, true));
    next.source.value = importedFile(node.source.value);
    importNodes.push(next);
  }
  // Rename resolved top-level bindings, including their references inside nested scopes.
  for (const name of all) scope.rename(name, '__ch_' + name);
  const nodes = [];
  for (const node of ast.program.body) {
    if (node.type === 'FunctionDeclaration' && selected.has(node.id.name.slice(5))) nodes.push(t.cloneNode(node, true));
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
      if (d.id.type === 'Identifier' && selected.has(d.id.name.slice(5))) nodes.push(t.variableDeclaration(node.kind, [t.cloneNode(d, true)]));
    }
  }
  for (const node of importNodes) for (const s of node.specifiers) s.local.name = '__ch_' + s.local.name;
  transplanted.push({ source: oldName, destination, roots, definitions: selected.size,
    imports: importNodes.map(n => ({ source: n.source.value, specifiers: n.specifiers.map(s => ({ local: s.local.name, imported: s.imported?.name })) })) });
  return { nodes, imports: importNodes };
}
const liftedShell = lift('shell-CmccDd-N.js', ['ca', 'ga'], 'shell-LvijhyD3.js');
const liftedJb = lift('logo-C5YwOsu_.js', ['au'], 'logo-_3Tz97HL.js');
function assign(ast, name, expression) {
  let count = 0;
  traverse(ast, { VariableDeclarator(p) { if (t.isIdentifier(p.node.id, { name })) { p.node.init = typeof expression === 'string' ? parser.parseExpression(expression) : expression; count++; } } });
  if (count !== 1) throw Error('Expected one initializer for ' + name + ', found ' + count);
}
function fn(ast, name, replacement) {
  let count = 0;
  traverse(ast, { FunctionDeclaration(p) { if (p.node.id.name === name) { p.replaceWith(parse(replacement).program.body[0]); count++; p.skip(); } } });
  if (count !== 1) throw Error('Expected one function ' + name);
}
function inject(ast, lifted) {
  const at = ast.program.body.findIndex(n => n.type !== 'ImportDeclaration');
  ast.program.body.splice(at, 0, ...lifted.imports, ...lifted.nodes);
}
function editFunction(ast, name, edits) {
  let matched = 0;
  traverse(ast, { FunctionDeclaration(p) {
    if (p.node.id.name !== name) return;
    let text = generate(p.node).code;
    for (const [old, next] of edits) {
      if (text.split(old).length !== 2) throw Error('Non-unique function edit: ' + name + ' / ' + old);
      text = text.replace(old, next);
    }
    p.replaceWith(parse(text).program.body[0]); p.skip(); matched++;
  }});
  if (matched !== 1) throw Error('Function not found: ' + name);
}
function editArrow(ast, name, edits) {
  let matched = 0;
  traverse(ast, { VariableDeclarator(p) {
    if (!t.isIdentifier(p.node.id, { name })) return;
    let text = generate(p.node.init).code;
    for (const [old, next] of edits) {
      if (text.split(old).length !== 2) throw Error('Non-unique arrow edit: ' + name + ' / ' + old);
      text = text.replace(old, next);
    }
    p.node.init = parser.parseExpression(text); matched++;
  }});
  if (matched !== 1) throw Error('Arrow not found: ' + name);
}
for (const name of sourceFiles) {
  const input = fs.readFileSync(path.join(reference, name)); let output = input, adaptation = 'byte-preserved';
  if (name.endsWith('.js')) {
    const ast = parse(input.toString('utf8'));
    if (name === '_assets/shell-LvijhyD3.js') {
      inject(ast, liftedShell);
      ast.program.body.push(...parse(`function __ch_keyPoolCard(props) {
        const box = document.createElement('label'); box.className = 'flex flex-col gap-2 text-[12px]';
        const title = document.createElement('span'); title.textContent = 'Chaves adicionais para rotação';
        const area = document.createElement('textarea'); area.rows = 3; area.value = props.value;
        area.setAttribute('data-cathorizon-provider-field', 'apiKeys'); area.autocomplete = 'off'; area.spellcheck = false;
        area.setAttribute('aria-label', 'Chaves adicionais para rotação'); area.style.cssText = 'font:inherit;min-height:60px;padding:8px;background:transparent;border:1px solid var(--v2-border-border-muted);border-radius:6px;-webkit-text-security:disc';
        area.placeholder = 'Uma chave por linha'; area.addEventListener('input', () => props.onChange(area.value));
        const reveal = document.createElement('button'); reveal.type = 'button'; reveal.textContent = 'Mostrar chaves adicionais';
        reveal.addEventListener('click', () => { const hidden = area.style.webkitTextSecurity !== 'none'; area.style.webkitTextSecurity = hidden ? 'none' : 'disc'; reveal.textContent = hidden ? 'Ocultar chaves adicionais' : 'Mostrar chaves adicionais'; });
        const count = document.createElement('span');
        __ch_m(() => { area.disabled = props.disabled(); reveal.disabled = props.disabled(); count.textContent = props.count() + ' chave(s) no pool; a chave principal permanece no campo acima.'; });
        box.append(title, area, reveal, count); return box;
      }`).program.body);
      editArrow(ast, '__ch_sa', [
        ['[_, b] = __ch_o(e.initial?.apiKey ?? ``),', '[_, b] = __ch_o(e.initial?.apiKeys?.[0] ?? e.initial?.apiKey ?? ``), [extraKeys, setExtraKeys] = __ch_o((e.initial?.apiKeys ?? []).slice(1).join("\\n")),'],
        ['return __ch_u(__ch_Tt, {', 'const keyPool = () => Array.from(new Set([_().trim(), ...extraKeys().split(/[\\r\\n,;]+/).map(key => key.trim())].filter(Boolean))); return __ch_u(__ch_Tt, {'],
        ['apiKey: _().trim(),\n              package:', 'apiKey: keyPool().join("\\n"), apiKeys: keyPool(),\n              package:'],
        ['return [__ch_u(__ch_c, {', 'return [__ch_keyPoolCard({ value: extraKeys(), onChange: setExtraKeys, disabled: () => O(), count: () => keyPool().length }), __ch_u(__ch_c, {'],
      ]);
      editArrow(ast, 'Ms', [
        ['e.configured && (Ve(), He(1), Ue(1)), We();', 'e.configured && (Ve(), He(1)), Ue(1), !e.configured && ee(`jailbreaks`), We();'],
        ['t.configured && (Ve(), He(1), Ue(1));', 't.configured && (Ve(), He(1)), Ue(1);'],
        ['return d() || I() === `installed`;', 'return d() || I() === `jailbreaks` || I() === `installed`;'],
      ]);
      let publicJb = 0;
      traverse(ast, { VariableDeclarator(p) {
        if (!t.isIdentifier(p.node.id, { name: 'Ms' })) return;
        p.traverse({ VariableDeclarator(q) {
          if (!t.isIdentifier(q.node.id, { name: 'Ue' }) || !t.isArrowFunctionExpression(q.node.init)) return;
          const body = q.node.init.body.body;
          if (body.length !== 1 || !t.isIfStatement(body[0]) || generate(body[0].test).code !== 'd()') throw Error('Public JB loading guard changed');
          q.node.init.body.body = body[0].consequent.body; publicJb++;
        }});
      }});
      if (publicJb !== 1) throw Error('Public JB loading function missing');
      // Keep the manual Marketplace key form; discard the unavailable account promotion.
      traverse(ast, { VariableDeclarator(p) {
        if (!t.isIdentifier(p.node.id, { name: 'gs' }) || !t.isCallExpression(p.node.init)) return;
        const template = p.node.init.arguments[0];
        if (!t.isTemplateLiteral(template) || template.expressions.length) throw Error('Marketplace gate template changed');
        const old = template.quasis[0].value.raw;
        const next = old.replace(/<div class=gb-market-auto-key>[\s\S]*?<\/button><\/div>/, '<div hidden aria-hidden=true><div></div><button type=button hidden></button></div>');
        if (old === next) throw Error('Marketplace account promotion missing');
        template.quasis[0].value.raw = next; template.quasis[0].value.cooked = next;
      }});
      assign(ast, 'Ia', '__ch_ca');
      assign(ast, 'Wa', '__ch_ga');
      // The account integration is absent; ordinary pairing/provider authentication stays intact.
      assign(ast, 'Ys', '() => null');
      assign(ast, 'cp', '[]');
      // The CatHorizon updater is verified by the native host and exposed by Studio.
      assign(ast, 'kc', `() => { const box = document.createElement('div'); box.className = 'settings-section'; const button = document.createElement('button'); button.type = 'button'; button.className = 'ch-st-btn'; button.textContent = 'Abrir atualizações CatHorizon no Studio'; button.onclick = () => window.__CATHORIZON_STUDIO__?.open('system'); box.append(button); return box; }`);
      fn(ast, 'Gd', `function Gd() { const node = Wd(); const logo = document.createElement('img'); logo.src = '/gambiarra-logo.png'; logo.alt = 'CatHorizon'; logo.width = 112; logo.height = 112; node.prepend(logo); return node; }`);
    }
    if (name === '_assets/logo-_3Tz97HL.js') {
      inject(ast, liftedJb);
      ast.program.body.unshift(...parse(`import { createLocalComposerActions } from './cathorizon-composer-actions.js'; import { parseLocalAction } from '../cathorizon-local-actions.js'; import { O as __ch_notify } from './current-BIhNefvl.js';`).program.body);
      let petHost = 0;
      traverse(ast, { VariableDeclarator(p) {
        if (!t.isIdentifier(p.node.id, { name: 'np' }) || !t.isCallExpression(p.node.init)) return;
        const template = p.node.init.arguments[0];
        if (!t.isTemplateLiteral(template) || template.expressions.length || !template.quasis[0].value.raw.includes('relative flex flex-col gap-3')) throw Error('Pet composer host changed');
        const markup = template.quasis[0].value.raw.replace('<div ', '<div data-cathorizon-pet-host ');
        template.quasis[0].value.raw = markup; template.quasis[0].value.cooked = markup; petHost++;
      }});
      if (petHost !== 1) throw Error('Pet composer host missing');
      editFunction(ast, 'gs', [
        ['S = e.state;', 'S = e.state; const localActions = createLocalComposerActions(S, __ch_notify, t?.queue);'],
        ['available: a,\n          stopping:', 'available: () => a() || localActions.matches(),\n          stopping:'],
        ['canSubmit: () => ue().canSubmit,', 'canSubmit: () => ue().canSubmit || localActions.matches(),'],
        ['onSubmit: n => {\n            if (!a())', 'onSubmit: n => {\n            if (localActions.submit()) return;\n            if (!a())'],
      ]);
      // Local PC/YouTube commands must keep their text and user activation.
      let localBypass = 0;
      traverse(ast, { ArrowFunctionExpression(p) {
        if (p.node.params.length !== 1 || !t.isIdentifier(p.node.params[0], { name: 't' })) return;
        const src = generate(p.node).code;
        if (!src.includes('let n = k();') || !src.includes('Lu(i, {') || !src.includes('r = e.controller.value().trim()')) return;
        p.node.body.body.unshift(...parser.parseExpression(`() => { if (K() === 'normal' && parseLocalAction(e.controller.value())) { e.controller.submit(t); return; } }`).body.body);
        localBypass++; p.skip();
      }});
      if (localBypass !== 1) throw Error('Local action enhancer bypass not found');
      // Retain local generation, custom profiles and user edits in the existing Auto JB editor.
      fn(ast, 'su', 'function su(e) { return __ch_au(e); }');
    }
    if (name === '_assets/index-DwT3m3xH.js') {
      assign(ast, 'ov', `e => S(iv.Provider, { value: { status: () => 'disabled', profile: () => undefined, siteUrl: () => '', error: () => undefined, syncing: () => false, generatingKey: () => false, refresh: async () => {}, syncRoles: async () => ({ok:false}), generateMarketplaceKey: async () => ({ok:false}), logout: async () => {}, startDiscordLogin: async () => ({ok:false,error:'Login Discord indisponível no CatHorizon.'}), pollDiscordLogin: async () => ({ok:false,status:'disabled'}) }, get children() { return e.children; } })`);
      assign(ast, 'cv', '() => null');
      assign(ast, '$X', '() => null');
      fn(ast, 'lX', 'function lX() { return null; }');
      fn(ast, 'dX', 'function dX() { return null; }');
      assign(ast, 'TZ', `aZ(${JSON.stringify(productVersion)})`);
    }
    if (name === '_assets/image-studio-C7X_PFT9.js') {
      ast.program.body.push(...parse(`function __ch_catFrame(mode, frame, devil) {
        const grid = ['..#..........#..','..##........##..','..############..','..############..','..##o######o##..','..##o######o##..','..############..','...##########...','..############..','..############..','...#.#....#.#...','...#.#....#.#...','................'].map(row => row.split(''));
        const sleep = mode === 'sleeping';
        if (sleep || frame % 7 === 6) { grid[4][4] = '#'; grid[4][11] = '#'; grid[5][4] = 's'; grid[5][11] = 's'; }
        if (sleep) { grid[10].fill('.'); grid[11].fill('.'); }
        else if (mode === 'walking' && frame % 2) { grid[11][3] = '.'; grid[11][12] = '.'; }
        grid[6][14] = '#'; grid[5][15] = '#';
        const pal = { '#': devil ? '#ef4444' : '#c4b5fd', s: devil ? '#991b1b' : '#7c3aed', o: '#141413' }, body = [];
        grid.forEach((row, y) => row.forEach((ch, x) => { if (pal[ch]) for (let dy=0;dy<2;dy++) body.push({x:4+x*2,y:4+y*2+dy,w:2,fill:pal[ch]}); }));
        return { halo: [], body };
      }`).program.body);
      editFunction(ast, 'le', [
        ['let t = e.devil ? ce.devil : ce.angel;', 'if (e.kind === "cat") return __ch_catFrame(e.mode, e.frame, e.devil); let t = e.devil ? ce.devil : ce.angel;'],
        ['a = e.devil ? `drop-shadow', 'a = e.glow === false ? `none` : e.devil ? `drop-shadow'],
      ]);
      editFunction(ast, 'ue', [
        ['ie();', `ie(); const readPet = () => window.__CATHORIZON_STUDIO__?.getState()?.mascot ?? {enabled:false,primary:'cat',duo:false,position:'right',scale:1,glow:true}; const [pet, setPet] = n(readPet()); const refreshPet = () => setPet(readPet()); window.addEventListener('cathorizon:pet-changed', refreshPet); t(() => window.removeEventListener('cathorizon:pet-changed', refreshPet));`],
        ['get devil() {\n        return l();', 'get kind() { return pet().primary; }, get glow() { return pet().glow; }, get devil() {\n        return l();'],
        ['return d(t, a(le, {', `s(() => { const pref=pet(); e.dataset.cathorizonPet=pref.primary; e.dataset.petMode=S(); e.style.display=pref.enabled && !pref.duo && ['cat','dog'].includes(pref.primary) ? 'block':'none'; e.style.transform='scale('+pref.scale+')'; e.style.transformOrigin='center bottom'; e.style.left=pref.position==='left'?'16px':pref.position==='center'?'calc(50% - 59px)':'auto'; e.style.right=pref.position==='right'?'16px':'auto'; }); return d(t, a(le, {`],
      ]);
    }
    traverse(ast, { NewExpression(p) {
      if (!t.isIdentifier(p.node.callee, { name: 'Set' }) || !t.isArrayExpression(p.node.arguments[0])) return;
      const values = p.node.arguments[0].elements.map(e => t.isStringLiteral(e) ? e.value : t.isTemplateLiteral(e) && !e.expressions.length ? e.quasis[0].value.cooked : undefined);
      if (!['opencode', 'ovhcloud', 'kilo-free'].every(value => values.includes(value))) return;
      p.node.arguments[0] = t.arrayExpression(['opencode', 'pollinations', 'beaverai', 'ovhcloud', 'kilo-free', 'vireonix', 'jarvisclaw', 'apisfreellm', 'miklium'].map(value => t.stringLiteral(value)));
    }});
    if (name === '_assets/dist-B9YgRPxJ.js') {
      traverse(ast, { ObjectProperty(p) {
        if (t.isIdentifier(p.node.key, { name: 'VITE_OPENCODE_VERSION' })) p.node.value = t.stringLiteral(productVersion);
      }});
    }
    brand(ast);
    output = Buffer.from(code(ast)); adaptation = 'generated JavaScript, display rebranding and explicit CatHorizon integration';
  } else if (name === 'index.html') {
    let html = input.toString('utf8').replace(/(<title\b[^>]*>)[^<]*(<\/title>)/, '$1CatHorizon$2');
    html = html.replace('</head>', '  <link rel="stylesheet" href="/_assets/cathorizon-studio.css">\n    <script type="module" src="/_assets/cathorizon-studio.js"></script>\n  </head>');
    output = Buffer.from(html); adaptation = 'current entry graph, own brand and external Studio script';
  } else if (name.endsWith('.webmanifest')) {
    const obj = JSON.parse(input); obj.name = obj.short_name = 'CatHorizon'; output = Buffer.from(JSON.stringify(obj, null, 2) + '\n'); adaptation = 'own product display names';
  }
  // Preserve the exact existing cat artwork, including its Auto JB variant.
  if (localFiles.includes(name) && /(?:gambiarra-logo.*\.png|favicon.*\.(?:png|ico|svg)|apple-touch-icon.*\.png|web-app-manifest.*\.png)$/i.test(name)) {
    output = fs.readFileSync(path.join(backup, name)); adaptation = 'existing CatHorizon artwork preserved';
  }
  write(name, output);
  changes.push({ path: name, sourceSha256: hash(input), sha256: hash(output), bytes: output.length, adaptation });
}
// Keep all existing Studio code and adapt its updater and pet settings.
{
  const name = '_assets/cathorizon-studio.js';
  let text = read(backup, name);
  const edits = [
    ['const downloadedPath = u.downloadedPath || u.installerPath || "";', 'const downloadedPath = u.stagedPath || u.downloadedPath || u.installerPath || "";'],
    ['const downloadedSha = u.downloadedSha256 || u.sha256 || "";', 'const updateAvailable = u.available ?? u.updateAvailable;'],
    ['u.updateAvailable', 'updateAvailable'],
    ['launchVerifiedInstaller({ path: downloadedPath, sha256: downloadedSha })', 'launchVerifiedInstaller(u.latestVersion || u.verified?.version)'],
  ];
  for (let [old, next] of edits) {
    // The compatibility initializer must retain its fallback property.
    if (old === 'u.updateAvailable') { text = text.replaceAll(old, next).replace('const updateAvailable = u.available ?? updateAvailable;', 'const updateAvailable = u.available ?? u.updateAvailable;'); continue; }
    if (text.split(old).length !== 2) throw Error('Studio updater patch not unique: ' + old);
    text = text.replace(old, next);
  }
  const petEdits = [
    ['{ id: "cat", label: "CatHorizon Cat" },', '{ id: "cat", label: "Gato CatHorizon" },\n    { id: "dog", label: "Cachorro" },'],
    ['cat:    { "#": "#a78bfa", s: "#7c3aed", o: "#141413", a: "#f472b6", h: "#e9d5ff" },', 'cat:    { "#": "#a78bfa", s: "#7c3aed", o: "#141413", a: "#f472b6", h: "#e9d5ff" },\n    dog: { "#": "#d6b28a", s: "#8d6145", o: "#141413", a: "#f472b6", h: "#f5e6cf" },'],
    ['} else if (kind === "dragon") {', '} else if (kind === "dog") {\n      for (let y=1;y<=5;y++) { g[y][1]="s"; g[y][2]="s"; g[y][13]="s"; g[y][14]="s"; }\n      g[6][7]="o"; g[6][8]="o"; g[7][7]="a"; g[5][15]="#";\n    } else if (kind === "dragon") {'],
    ['const r = comp.getBoundingClientRect();\n    if (r.width <= 0', 'if (!state.mascot.duo && ["cat", "dog"].includes(state.mascot.primary) && comp.closest("[data-cathorizon-pet-host]")?.querySelector(".gb-dog-pet-stage")) { mascotDock.style.display = "none"; return; }\n    const r = comp.getBoundingClientRect();\n    if (r.width <= 0'],
    ['const cv = el("canvas");', 'const cv = el("canvas", { "data-cathorizon-pet": kind });'],
    ['type: "checkbox", checked: state.mascot.enabled,', 'type: "checkbox", "aria-label": "Ativar pet", "data-cathorizon-pet-control": "enabled", checked: state.mascot.enabled,'],
    ['type: "checkbox", checked: state.mascot.duo,', 'type: "checkbox", "aria-label": "Dupla de pets", "data-cathorizon-pet-control": "duo", checked: state.mascot.duo,'],
    ['type: "checkbox", checked: state.mascot.glow,', 'type: "checkbox", "aria-label": "Aura do pet", "data-cathorizon-pet-control": "glow", checked: state.mascot.glow,'],
    ['className: "ch-st-select", onChange: (e) => patchStudioState({ mascot: { primary:', 'className: "ch-st-select", "aria-label": "Pet principal", "data-cathorizon-pet-control": "primary", onChange: (e) => patchStudioState({ mascot: { primary:'],
    ['className: "ch-st-select", disabled: !state.mascot.duo,', 'className: "ch-st-select", "aria-label": "Pet secundário", "data-cathorizon-pet-control": "secondary", disabled: !state.mascot.duo,'],
    ['className: "ch-st-select", onChange: (e) => patchStudioState({ mascot: { position:', 'className: "ch-st-select", "aria-label": "Posição do pet", "data-cathorizon-pet-control": "position", onChange: (e) => patchStudioState({ mascot: { position:'],
    ['type: "range", min: "0.7",', 'type: "range", "aria-label": "Escala do pet", "data-cathorizon-pet-control": "scale", min: "0.7",'],
    ['\n    syncMascots();\n', '\n    syncMascots();\n    window.dispatchEvent(new CustomEvent("cathorizon:pet-changed"));\n'],
  ];
  for (const [old, next] of petEdits) {
    if (text.split(old).length !== 2) throw Error('Studio pet patch not unique: ' + old);
    text = text.replace(old, next);
  }
  parse(text); write(name, text);
}
// Parse all prepared JavaScript and verify real relative imports and exports.
const modules = new Map(), unresolved = [], importErrors = [];
function declaredNames(node, names) {
  if (!node) return;
  if (t.isIdentifier(node)) names.add(node.name);
  else if (t.isObjectPattern(node)) node.properties.forEach(p => declaredNames(p.value || p.argument, names));
  else if (t.isArrayPattern(node)) node.elements.forEach(p => declaredNames(p, names));
}
for (const name of files(stage).filter(name => name.endsWith('.js'))) {
  const ast = parse(read(stage, name)), exports = new Set(), imports = [];
  for (const node of ast.program.body) {
    if (node.type === 'ExportDefaultDeclaration') exports.add('default');
    if (node.type === 'ExportNamedDeclaration') {
      node.specifiers.forEach(s => exports.add(s.exported.name || s.exported.value));
      if (node.declaration?.id) declaredNames(node.declaration.id, exports);
      if (node.declaration?.declarations) node.declaration.declarations.forEach(d => declaredNames(d.id, exports));
    }
    if (node.type === 'ImportDeclaration') imports.push({ source: node.source.value, names: node.specifiers.filter(s => s.type === 'ImportSpecifier').map(s => s.imported.name || s.imported.value) });
  }
  traverse(ast, { ReferencedIdentifier(p) { if (p.node.name.startsWith('__ch_') && !p.scope.getBinding(p.node.name)) unresolved.push({ file: name, name: p.node.name }); } });
  modules.set(name, { exports, imports });
}
for (const [name, mod] of modules) for (const imp of mod.imports) {
  if (!imp.source.startsWith('.')) continue;
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(name), imp.source));
  if (!modules.has(target)) { importErrors.push({ file: name, source: imp.source, missing: 'module' }); continue; }
  for (const token of imp.names) if (!modules.get(target).exports.has(token)) importErrors.push({ file: name, source: imp.source, missing: token });
}
const validation = { parsedJavaScript: modules.size, relativeImports: [...modules.values()].reduce((n, m) => n + m.imports.filter(i => i.source.startsWith('.')).length, 0), importErrors, unresolvedIntegrationBindings: unresolved };
if (importErrors.length || unresolved.length) throw Error('Prepared JavaScript graph invalid: ' + JSON.stringify(validation));
fs.writeFileSync(infoPath, JSON.stringify({ inputs: changes, transplanted, validation }, null, 2) + '\n');
console.log(JSON.stringify({ imported: changes.length, transplanted }));
'''


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, default=ROOT.parent / "gambiarra source/source/packages/current-web/assets")
    parser.add_argument("--baseline", type=Path, default=ROOT.parent / "gambiarra source/reconstruction/source/packages/v5-web/assets")
    parser.add_argument("--work", type=Path, default=ROOT / "analysis/current-web-integration")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    destination = ROOT / "source/packages/v5-web/assets"
    reference, baseline, work = args.reference.resolve(), args.baseline.resolve(), args.work.resolve()
    if reference == destination.resolve() or not work.is_relative_to(ROOT / "analysis"):
        raise ValueError("Diretórios de referência/destino/trabalho inválidos")
    current, incoming, original = inventory(destination), inventory(reference), inventory(baseline)
    work.mkdir(parents=True, exist_ok=True)
    snapshot_path = work / "before.json"
    backup = work / "before"
    if snapshot_path.exists():
        before = json.loads(snapshot_path.read_text(encoding="utf-8"))
        if inventory(backup) != before:
            raise ValueError("Backup alterado após captura")
    else:
        before = current
        for name in before:
            file = backup / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes((destination / name).read_bytes())
        snapshot_path.write_text(json.dumps(before, indent=2) + "\n", encoding="utf-8")
    stage = work / "staged"
    stage.mkdir(exist_ok=True)
    # Keep every existing file, including custom helpers and previous chunks. No broad deletes.
    for name in before:
        file = stage / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes((backup / name).read_bytes())
    node_file = work / "transform.cjs"
    node_file.write_text(NODE, encoding="utf-8")
    previous_path = work / "report.json"
    previous = json.loads(previous_path.read_text(encoding="utf-8")) if previous_path.exists() else {}
    previous_inputs_path = work / "inputs.json"
    previous_inputs = json.loads(previous_inputs_path.read_text(encoding="utf-8")) if previous_inputs_path.exists() and previous.get("applied") else {}
    result = subprocess.run(["node", str(node_file), str(ROOT), str(reference), str(baseline), str(backup), str(stage), str(work / "inputs.json")], text=True, encoding="utf-8", capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr)
    report = {
        "reference": str(reference), "baseline": str(baseline), "referenceCount": len(incoming),
        "backup": "analysis/" + backup.relative_to(ROOT / "analysis").as_posix(),
        "threeWayLocalOnly": sorted(before.keys() - original.keys()),
        "threeWayModified": sorted(name for name in before.keys() & original.keys() if before[name] != original[name]),
        "sourcesUnchanged": inventory(reference) == incoming,
        "provenanceUpdated": False, "applicationExecuted": False, "applied": args.apply,
        "files": [],
    }
    prepared = inventory(stage)
    # Reject concurrent edits. An idempotent rerun may start from the previous output.
    previous_outputs = {
        item["path"].removeprefix("source/packages/v5-web/assets/"): {"sha256": item["sha256"], "bytes": item["bytes"]}
        for item in previous.get("files", [])
    } if previous.get("applied") else {}
    previous_outputs.update({item["path"]: {"sha256": item["sha256"], "bytes": item["bytes"]} for item in previous_inputs.get("inputs", [])})
    applied_path = work / "applied-inventory.json"
    if applied_path.exists():
        previous_outputs.update(json.loads(applied_path.read_text(encoding="utf-8")))
    for name, identity in current.items():
        if identity != before.get(name) and identity != prepared.get(name) and identity != previous_outputs.get(name):
            raise ValueError(f"Arquivo alterado por outra execução: {name}")
    for name, identity in prepared.items():
        if identity == current.get(name):
            continue
        report["files"].append({"path": "source/packages/v5-web/assets/" + name, "before": current.get(name), **identity})
    if inventory(destination) != current:
        raise ValueError("Destino mudou durante preparação")
    if args.apply:
        for item in report["files"]:
            name = item["path"].removeprefix("source/packages/v5-web/assets/")
            file = destination / name
            file.parent.mkdir(parents=True, exist_ok=True)
            temporary = file.with_name(file.name + ".current-web-new")
            with temporary.open("xb") as output:
                output.write((stage / name).read_bytes())
            os.replace(temporary, file)
        applied_path.write_text(json.dumps(prepared, indent=2) + "\n", encoding="utf-8")
    report["allChangesFromBackup"] = [
        {"path": "source/packages/v5-web/assets/" + name, "before": before.get(name), **identity}
        for name, identity in sorted(prepared.items()) if identity != before.get(name)
    ]
    report["preparedAssetCount"] = len(prepared)
    report["scriptSha256"] = sha(Path(__file__).read_bytes())
    (work / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"applied": args.apply, "imported": len(incoming), "changed": len(report["files"]), "localEdits": report["threeWayModified"], "report": str(work / "report.json")}, ensure_ascii=False))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
