/* Parse recovered text with a trusted parser; never import or execute it. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '..');
const recovered = path.join(root, 'recovered', 'engine-sources');
const source = path.join(root, 'source');
const trustedRequire = createRequire('C:/Users/Drakksz/AppData/Roaming/npm/node_modules/rea-agents/package.json');
const parser = trustedRequire('@babel/parser');
const parserFile = trustedRequire.resolve('@babel/parser');
const reportFile = path.join(root, 'analysis', 'engine-recovery.json');
const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const git = args => cp.execFileSync('git', ['-C', source, ...args], { maxBuffer: 32 * 1024 * 1024 });

function parse(text, filename) {
  const typed = /\.[cm]?tsx?$/.test(filename);
  const plugins = ['importAttributes', 'explicitResourceManagement'];
  if (/\.[cm]?[jt]sx$/.test(filename) || !typed) plugins.push('jsx');
  if (typed) plugins.push('typescript');
  return parser.parse(text, { sourceType: 'unambiguous', plugins,
    allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true });
}

const ignored = new Set(['start', 'end', 'loc', 'extra', 'leadingComments', 'trailingComments',
  'innerComments', 'comments', 'tokens', 'errors']);
function cleanAst(node) {
  if (Array.isArray(node)) return node.map(cleanAst);
  if (node && typeof node === 'object') {
    const output = {};
    for (const key of Object.keys(node).sort()) if (!ignored.has(key)) output[key] = cleanAst(node[key]);
    return output;
  }
  return node;
}
function containsJsx(node) {
  if (!node || typeof node !== 'object') return false;
  if (['JSXElement', 'JSXFragment'].includes(node.type)) return true;
  return Object.entries(node).some(([key, value]) => !ignored.has(key) &&
    (Array.isArray(value) ? value.some(containsJsx) : containsJsx(value)));
}

const groups = {};
const failures = [];
function verifyGroup(group, text, filename) {
  groups[group] ??= { examined: 0, parsed: 0, failed: 0 };
  groups[group].examined++;
  try {
    const ast = parse(text, filename);
    groups[group].parsed++;
    return ast;
  } catch (error) {
    groups[group].failed++;
    failures.push({ group, path: filename, reason: error.reasonCode ?? error.code ?? error.name,
      line: error.loc?.line ?? null, column: error.loc?.column ?? null });
    return null;
  }
}

for (const item of report.sources) {
  const typedOrJs = /\.[cm]?[jt]sx?$/.test(item.source_name) || item.public_path === null;
  if (!typedOrJs) continue;
  const buffer = fs.readFileSync(path.join(recovered, ...item.recovered_path.split('/')));
  if (digest(buffer) !== item.output_sha256) throw new Error('Recovered source hash mismatch');
  const text = buffer.toString('utf8');
  const group = item.public_path?.startsWith('node_modules/') ? 'dependency_sourcemap_text' : 'application_sourcemap_text';
  const ast = verifyGroup(group, text, item.source_name);
  item.syntax_check = ast ? 'parsed_without_execution' : 'parser_rejected';
  if (item.public_path === null) item.source_representation = 'generated_virtual_build_source';
  else if (group === 'dependency_sourcemap_text') item.source_representation = 'dependency_distributed_source_text';
  else item.source_representation = 'stored_source_text';
  if (item.comparison.status === 'different' && ast) {
    const original = git(['show', `${report.public_comparison.commit}:${item.public_path}`]).toString('utf8');
    let publicAst;
    try { publicAst = parse(original, item.public_path); }
    catch (error) {
      item.comparison.ast_comparison = 'public_parser_rejected';
      continue;
    }
    const equivalent = digest(JSON.stringify(cleanAst(ast))) === digest(JSON.stringify(cleanAst(publicAst)));
    item.comparison.ast_comparison = equivalent ? 'same_syntax_without_comments_or_locations' : 'different_syntax';
    if (containsJsx(publicAst) && !containsJsx(ast) && /@opentui\/solid/.test(text)) {
      item.source_representation = 'jsx_transformed_build_source';
      item.comparison.semantic_equivalence = 'not_established_by_static_comparison';
    } else if (['packages/plugin/src/runtime-modules.ts',
      'packages/core/src/filesystem/watcher-binding.ts',
      'packages/core/src/persistent-pty/pty-binding.ts'].includes(item.public_path)) {
      item.source_representation = 'build_plugin_replacement_source';
    }
  }
}
for (const item of report.modules) {
  if (!item.has_readable_js) continue;
  const region = item.regions.find(row => row.region === 'contents');
  const bytes = fs.readFileSync(path.join(recovered, ...region.recovered_path.split('/')));
  if (digest(bytes) !== region.output_sha256) throw new Error('Bundled JS hash mismatch');
  verifyGroup('bundled_javascript_module', bytes.toString('utf8'), item.source_name + '.js');
}
for (const item of report.nested_app_archive?.files ?? []) {
  if (!item.path.endsWith('.js')) continue;
  const bytes = fs.readFileSync(path.join(recovered, ...item.path.split('/')));
  if (digest(bytes) !== item.output_sha256) throw new Error('Web asset hash mismatch');
  verifyGroup('deployed_web_javascript', bytes.toString('utf8'), item.path);
}
const counts = rows => rows.reduce((out, key) => (out[key] = (out[key] ?? 0) + 1, out), {});
const result = {
  method: 'Babel parser syntax-only validation; AST comparison excludes comments, positions and literal raw formatting',
  parser_path: parserFile,
  parser_sha256: digest(fs.readFileSync(parserFile)),
  groups,
  failures,
  source_representation_counts: counts(report.sources.filter(row => row.public_path?.startsWith('packages/')).map(row => row.source_representation)),
  differing_public_source_ast_counts: counts(report.sources.filter(row => row.comparison.status === 'different').map(row => row.comparison.ast_comparison ?? 'not_examined')),
  no_target_execution: true,
  no_dependency_resolution: true,
  no_semantic_equivalence_claim: true,
};
report.static_validation = result;
report.summary.sourcemap_texts ??= report.summary.original_source_texts;
report.summary.sourcemap_text_bytes ??= report.summary.original_source_bytes;
delete report.summary.original_source_texts;
delete report.summary.original_source_bytes;
report.summary.jsx_transformed_source_texts = result.source_representation_counts.jsx_transformed_build_source ?? 0;
report.summary.build_plugin_replacement_source_texts = result.source_representation_counts.build_plugin_replacement_source ?? 0;
report.summary.application_source_texts_without_detected_build_rewrites = report.summary.application_source_texts -
  report.summary.jsx_transformed_source_texts - report.summary.build_plugin_replacement_source_texts;
delete report.summary.application_source_texts_before_detected_build_rewrites;
report.summary.source_text_fidelity_note = 'Sourcemap texts are embedded source representations; some were transformed or replaced by build plugins. Byte-exact public matches are counted separately.';
fs.writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'analysis', 'engine-static-checks.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ...result, failures: result.failures.length }));
