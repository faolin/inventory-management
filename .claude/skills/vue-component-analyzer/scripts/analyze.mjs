#!/usr/bin/env node
// Measures Vue 3 single-file components and reports structural signals for
// performance and code reuse. Plain Node (>=18), no dependencies.
//
// Usage: node analyze.mjs [srcDir] [--json] [--router <file>]
//   srcDir   defaults to client/src (relative to the current directory)
//   --json   print machine-readable JSON instead of Markdown
//   --router file that defines routes (default: <srcDir>/main.js, then router/index.js)
//
// Everything here is a regex heuristic. It finds candidates quickly and
// consistently; the person or model reading the output decides what is real.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const args = process.argv.slice(2)
const asJson = args.includes('--json')
const routerIdx = args.indexOf('--router')
const routerArg = routerIdx >= 0 ? args[routerIdx + 1] : null
const srcDir = path.resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--router') || 'client/src')

// Thresholds from client/CLAUDE.md ("When to extract component").
const TEMPLATE_LINES_LIMIT = 100
const SCRIPT_LINES_LIMIT = 150
const DUP_WINDOW = 6 // lines per window for duplicate-code detection

if (!fs.existsSync(srcDir)) {
  console.error(`Source directory not found: ${srcDir}`)
  process.exit(1)
}

function walk(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.(vue|js|mjs|ts)$/.test(entry.name)) out.push(full)
  }
  return out
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length

// Returns { content, startLine } for the first top-level <tag ...>...</tag>.
function section(source, tag) {
  const open = new RegExp(`<${tag}(\\s[^>]*)?>`, 'm').exec(source)
  if (!open) return null
  const start = open.index + open[0].length
  // The template may contain nested <template> tags: close on the LAST </template>.
  const closeIdx = tag === 'template' ? source.lastIndexOf(`</${tag}>`) : source.indexOf(`</${tag}>`, start)
  if (closeIdx < 0) return null
  return { content: source.slice(start, closeIdx), startLine: lineOf(source, start), attrs: open[1] || '' }
}

const countLines = (s) => (s ? s.split('\n').filter((l) => l.trim()).length : 0)
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12)

// Normalise a code line for duplicate detection: trim, collapse spaces, drop comments.
const norm = (l) => l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim()
const trivial = (l) => !l || /^[{}()[\];,]*$/.test(l) || /^(return|else|try|} catch.*|} finally.*|break;?)\s*[{]?$/.test(l) || /^import\s/.test(l)

// Extract named function bodies defined as `const name = (...) => {...}` / `function name(...) {...}`.
function functions(code) {
  const found = []
  const re = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>\s*{|function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*{/g
  let m
  while ((m = re.exec(code))) {
    const name = m[1] || m[3]
    let depth = 1
    let i = re.lastIndex
    while (i < code.length && depth > 0) {
      if (code[i] === '{') depth++
      else if (code[i] === '}') depth--
      i++
    }
    const body = code.slice(re.lastIndex, i - 1)
    found.push({ name, index: m.index, body, lines: countLines(body) })
  }
  return found
}

const files = walk(srcDir)
const components = []
const scripts = [] // { file, code, offset } for cross-file analysis
const fnIndex = new Map() // name -> [{file, line, hash, lines}]
const cssIndex = new Map() // selector+body hash -> [{file, selector}]

for (const file of files) {
  const rel = path.relative(process.cwd(), file)
  const source = fs.readFileSync(file, 'utf8')
  const isVue = file.endsWith('.vue')
  const tpl = isVue ? section(source, 'template') : null
  const scr = isVue ? section(source, 'script') : { content: source, startLine: 1, attrs: '' }
  const sty = isVue ? section(source, 'style') : null
  const code = scr?.content || ''
  const scriptLine = (idx) => (scr ? scr.startLine + lineOf(code, idx) - 1 : 0)

  if (scr) scripts.push({ rel, code, startLine: scr.startLine })

  for (const f of functions(code)) {
    if (f.lines < 2) continue
    const list = fnIndex.get(f.name) || []
    list.push({ file: rel, line: scriptLine(f.index), hash: hash(f.body.split('\n').map(norm).join('\n')), lines: f.lines })
    fnIndex.set(f.name, list)
  }

  if (!isVue) continue

  const t = tpl?.content || ''
  const tLine = (idx) => (tpl ? tpl.startLine + lineOf(t, idx) - 1 : 0)
  const findings = []
  const add = (kind, line, detail) => findings.push({ kind, line, detail })

  // API style
  let apiStyle = 'unknown'
  if (/\bsetup\b/.test(scr?.attrs || '')) apiStyle = '<script setup>'
  else if (/\bsetup\s*\(/.test(code)) apiStyle = 'setup()'
  if (/\b(data\s*\(\s*\)\s*{|methods\s*:\s*{|computed\s*:\s*{|mounted\s*\(\s*\)\s*{)/.test(code)) {
    apiStyle = apiStyle === 'setup()' ? 'mixed' : 'options'
    const m = /\b(data\s*\(\s*\)|methods\s*:|computed\s*:|mounted\s*\()/.exec(code)
    add('options-api', scriptLine(m.index), 'Options API in use (project standard is Composition API with setup())')
  }

  // v-for checks
  const vforRe = /<([\w-]+)([^>]*?)\sv-for="([^"]+)"([^>]*)>/g
  let m
  while ((m = vforRe.exec(t))) {
    const attrs = m[2] + m[4]
    const expr = m[3]
    const keyM = /:key="([^"]+)"/.exec(attrs)
    const idxVar = /^\(\s*[\w$]+\s*,\s*([\w$]+)/.exec(expr)?.[1]
    if (!keyM) add('vfor-no-key', tLine(m.index), `v-for="${expr}" has no :key`)
    else if (idxVar && new RegExp(`^\\s*${idxVar}\\s*$`).test(keyM[1])) add('vfor-index-key', tLine(m.index), `:key="${keyM[1]}" is the loop index`)
    if (/\sv-if=/.test(attrs)) add('vfor-with-vif', tLine(m.index), `v-if on the same element as v-for="${expr}"`)
    if (/\(\s*[^)]*\)\s*$|\.(filter|map|sort|slice|reverse)\(/.test(expr.split(/\s+in\s+|\s+of\s+/)[1] || '')) {
      add('vfor-computed-source', tLine(m.index), `v-for iterates a call/expression ("${expr}") that re-runs every render`)
    }
  }

  // Function calls in the template that are defined in the script (re-run on every render).
  const fnByName = new Map(functions(code).map((f) => [f.name, f]))
  const defined = new Set(fnByName.keys())
  const calls = new Map()
  const callRe = /(?:{{[^}]*?|:[\w.-]+="[^"]*?|v-(?:if|show|else-if)="[^"]*?)\b([a-zA-Z_$][\w$]*)\(/g
  while ((m = callRe.exec(t))) {
    const name = m[1]
    if (!defined.has(name) || name === 't') continue
    const c = calls.get(name) || { count: 0, line: tLine(m.index) }
    c.count++
    calls.set(name, c)
  }
  for (const [name, c] of calls) {
    if (c.count < 3) continue
    const body = fnByName.get(name)?.body || ''
    const iterates = /\.(filter|map|reduce|sort|find|forEach|some|every)\(|\bfor\s*\(/.test(body)
    add(iterates ? 'template-method-calls-iterating' : 'template-method-calls', c.line,
      `${name}() is called ${c.count}x from the template and re-runs on every render` +
      (iterates ? ' -- it loops over data, so a computed would cache it' : ' -- cheap formatting is usually fine; check before changing'))
  }

  // Inline object/array literals in bindings create a new object on every render.
  const inlineRe = /:(style|class)="\s*[{[][^"]{40,}"/g
  let inlineCount = 0
  let firstInline = null
  while ((m = inlineRe.exec(t))) {
    inlineCount++
    firstInline ??= tLine(m.index)
  }
  if (inlineCount >= 5) add('inline-bindings', firstInline, `${inlineCount} long inline :style/:class objects in the template`)

  // Watchers
  const deep = [...code.matchAll(/deep\s*:\s*true/g)]
  for (const d of deep) add('deep-watch', scriptLine(d.index), 'deep watcher (walks the whole object on every change)')
  const watchCount = (code.match(/\bwatch(Effect)?\s*\(/g) || []).length

  // Misc smells
  for (const x of code.matchAll(/console\.log\(/g)) add('console-log', scriptLine(x.index), 'console.log left in the component')
  for (const x of code.matchAll(/\baxios\.(get|post|put|patch|delete)\(/g)) add('direct-axios', scriptLine(x.index), 'calls axios directly instead of going through api.js')
  for (const x of code.matchAll(/https?:\/\/localhost:\d+/g)) add('hardcoded-url', scriptLine(x.index), `hard-coded ${x[0]}`)
  for (const x of (code + '\n' + t).matchAll(/\.toLocaleString\(/g)) add('to-locale-string', null, 'toLocaleString() in a component (money should go through utils/currency.js)')
  const listeners = (code.match(/addEventListener\(/g) || []).length
  const removed = (code.match(/removeEventListener\(/g) || []).length
  if (listeners > removed) add('listener-leak', null, `${listeners} addEventListener vs ${removed} removeEventListener`)
  const timers = (code.match(/\bset(Interval|Timeout)\(/g) || []).length
  if (/setInterval\(/.test(code) && !/clearInterval\(/.test(code)) add('interval-leak', null, 'setInterval without clearInterval')

  // Size thresholds
  const templateLines = countLines(t)
  const scriptLines = countLines(code)
  const styleLines = countLines(sty?.content)
  if (templateLines > TEMPLATE_LINES_LIMIT) add('large-template', tpl.startLine, `template is ${templateLines} lines (> ${TEMPLATE_LINES_LIMIT})`)
  if (scriptLines > SCRIPT_LINES_LIMIT) add('large-script', scr.startLine, `script is ${scriptLines} lines (> ${SCRIPT_LINES_LIMIT})`)

  // Repeated table/card blocks in the template (candidates for a child component).
  const tables = (t.match(/<table\b/g) || []).length
  const cards = (t.match(/class="[^"]*\bcard\b/g) || []).length

  // Scoped CSS rules, for cross-file duplication.
  if (sty) {
    for (const r of sty.content.matchAll(/([^{}]+){([^{}]+)}/g)) {
      const selector = r[1].trim().replace(/\s+/g, ' ')
      const body = r[2].split(';').map((d) => d.trim()).filter(Boolean).sort().join(';')
      if (body.split(';').length < 3 || selector.startsWith('@')) continue
      const key = hash(selector + '|' + body)
      const list = cssIndex.get(key) || []
      list.push({ file: rel, selector })
      cssIndex.set(key, list)
    }
  }

  components.push({
    file: rel,
    lines: source.split('\n').length,
    templateLines,
    scriptLines,
    styleLines,
    apiStyle,
    refs: (code.match(/\bref\(/g) || []).length,
    reactives: (code.match(/\breactive\(/g) || []).length,
    computeds: (code.match(/\bcomputed\(/g) || []).length,
    watchers: watchCount,
    timers,
    tables,
    cards,
    childComponents: (code.match(/components\s*:\s*{([^}]*)}/)?.[1] || '').split(',').filter((s) => s.trim()).length,
    findings,
  })
}

// Cross-file: functions with the same name defined in several files.
const duplicateFunctions = []
for (const [name, list] of fnIndex) {
  const filesWith = new Set(list.map((l) => l.file))
  if (filesWith.size < 2) continue
  const byHash = new Map()
  for (const l of list) byHash.set(l.hash, [...(byHash.get(l.hash) || []), l])
  duplicateFunctions.push({
    name,
    files: list.map((l) => `${l.file}:${l.line}`),
    identicalGroups: [...byHash.values()].filter((g) => g.length > 1).map((g) => g.map((l) => `${l.file}:${l.line}`)),
    variants: byHash.size,
  })
}
duplicateFunctions.sort((a, b) => b.files.length - a.files.length)

// Cross-file: identical windows of script code.
const windows = new Map()
for (const s of scripts) {
  const lines = s.code.split('\n')
  const normed = lines.map(norm)
  for (let i = 0; i + DUP_WINDOW <= lines.length; i++) {
    const chunk = normed.slice(i, i + DUP_WINDOW)
    if (chunk.filter((l) => !trivial(l)).length < DUP_WINDOW - 1) continue
    const key = hash(chunk.join('\n'))
    const list = windows.get(key) || []
    if (!list.some((x) => x.file === s.rel)) list.push({ file: s.rel, line: s.startLine + i, preview: chunk.find((l) => !trivial(l)) || chunk[0] })
    windows.set(key, list)
  }
}
// Merge overlapping windows into ranges: group by the set of files, then join
// windows whose start lines are contiguous in every file.
const bySig = new Map()
for (const list of windows.values()) {
  if (list.length < 2) continue
  const sorted = [...list].sort((a, b) => a.file.localeCompare(b.file))
  const sig = sorted.map((x) => x.file).join('|')
  bySig.set(sig, [...(bySig.get(sig) || []), sorted])
}
const dupBlocks = []
for (const groups of bySig.values()) {
  groups.sort((a, b) => a[0].line - b[0].line)
  let cur = null
  for (const g of groups) {
    const contiguous = cur && g.every((x, i) => x.line >= cur.starts[i] && x.line <= cur.ends[i] + 1)
    if (contiguous) cur.ends = g.map((x, i) => Math.max(cur.ends[i], x.line))
    else {
      if (cur) dupBlocks.push(cur)
      cur = { files: g.map((x) => x.file), starts: g.map((x) => x.line), ends: g.map((x) => x.line), preview: g[0].preview }
    }
  }
  if (cur) dupBlocks.push(cur)
}
for (const b of dupBlocks) {
  b.lines = b.ends[0] - b.starts[0] + DUP_WINDOW
  b.locations = b.files.map((f, i) => `${f}:${b.starts[i]}-${b.ends[i] + DUP_WINDOW - 1}`)
}
dupBlocks.sort((a, b) => b.lines * b.files.length - a.lines * a.files.length)

const duplicateCss = [...cssIndex.values()].filter((l) => new Set(l.map((x) => x.file)).size > 1)
  .map((l) => ({ selector: l[0].selector, files: [...new Set(l.map((x) => x.file))] }))
  .sort((a, b) => b.files.length - a.files.length)

// Router: eagerly imported route components.
const routerCandidates = routerArg ? [path.resolve(routerArg)] : [path.join(srcDir, 'main.js'), path.join(srcDir, 'router/index.js'), path.join(srcDir, 'router.js')]
let router = null
for (const rf of routerCandidates) {
  if (!fs.existsSync(rf)) continue
  const src = fs.readFileSync(rf, 'utf8')
  if (!/createRouter|routes\s*:/.test(src)) continue
  const eager = [...src.matchAll(/^import\s+(\w+)\s+from\s+['"]([^'"]+\.vue)['"]/gm)].map((x) => ({ name: x[1], path: x[2] }))
  const routed = eager.filter((e) => new RegExp(`component\\s*:\\s*${e.name}\\b`).test(src))
  const lazy = (src.match(/component\s*:\s*\(\)\s*=>\s*import\(/g) || []).length
  router = { file: path.relative(process.cwd(), rf), eagerRouteComponents: routed.map((r) => r.name), lazyRoutes: lazy }
  break
}

const result = { srcDir: path.relative(process.cwd(), srcDir) || '.', thresholds: { TEMPLATE_LINES_LIMIT, SCRIPT_LINES_LIMIT }, components, duplicateFunctions, duplicateBlocks: dupBlocks, duplicateCss, router }

if (asJson) {
  console.log(JSON.stringify(result, null, 2))
  process.exit(0)
}

// Markdown output
const out = []
out.push(`# Vue component scan: ${result.srcDir}`, '')
out.push(`${components.length} .vue files. Heuristic scan: every item is a candidate to verify by reading the code.`, '')
out.push('## Components by size', '', '| File | Lines | Template | Script | Style | API | ref | computed | watch | Findings |', '|---|---:|---:|---:|---:|---|---:|---:|---:|---:|')
for (const c of [...components].sort((a, b) => b.lines - a.lines)) {
  out.push(`| ${c.file} | ${c.lines} | ${c.templateLines} | ${c.scriptLines} | ${c.styleLines} | ${c.apiStyle} | ${c.refs} | ${c.computeds} | ${c.watchers} | ${c.findings.length} |`)
}
out.push('', '## Findings per component', '')
for (const c of components.filter((c) => c.findings.length)) {
  out.push(`### ${c.file}`)
  const grouped = new Map()
  for (const f of c.findings) grouped.set(f.kind, [...(grouped.get(f.kind) || []), f])
  for (const [kind, list] of grouped) {
    const where = list.map((f) => f.line).filter(Boolean)
    out.push(`- **${kind}** (${list.length})${where.length ? ` at line ${where.slice(0, 8).join(', ')}${where.length > 8 ? ', ...' : ''}` : ''}: ${list[0].detail}`)
  }
  out.push('')
}
out.push('## Same function defined in several files', '')
if (!duplicateFunctions.length) out.push('None found.')
for (const d of duplicateFunctions) {
  const ident = d.identicalGroups.length ? `; identical bodies: ${d.identicalGroups.map((g) => g.length).join(' + ')} copies` : ''
  out.push(`- \`${d.name}\`: ${d.files.length} definitions, ${d.variants} distinct bodies${ident}`)
  out.push(`  - ${d.files.join(', ')}`)
}
out.push('', `## Identical code blocks across files (${DUP_WINDOW}+ lines)`, '')
if (!dupBlocks.length) out.push('None found.')
for (const b of dupBlocks.slice(0, 25)) out.push(`- ~${b.lines} lines in ${b.files.length} files: ${b.locations.join(', ')} -- starts \`${b.preview.slice(0, 80)}\``)
if (dupBlocks.length > 25) out.push(`- ... ${dupBlocks.length - 25} more`)
out.push('', '## Identical CSS rules in several components', '')
if (!duplicateCss.length) out.push('None found.')
for (const d of duplicateCss.slice(0, 20)) out.push(`- \`${d.selector}\` in ${d.files.length} files: ${d.files.join(', ')}`)
if (duplicateCss.length > 20) out.push(`- ... ${duplicateCss.length - 20} more`)
out.push('', '## Router', '')
if (!router) out.push('No router file found.')
else out.push(`${router.file}: ${router.eagerRouteComponents.length} route components imported eagerly (${router.eagerRouteComponents.join(', ') || 'none'}), ${router.lazyRoutes} lazy.`)
console.log(out.join('\n'))
