#!/usr/bin/env node
// Builds every consumer of the Kubuno Office icon set from its definitions.
//
//   node common/icons/build.mjs            write the generated files
//   node common/icons/build.mjs --check    fail when a generated file is stale
//
// Source of truth: src/sets/*.mjs (drawings), src/palette.mjs (colours),
// src/parts.mjs (shared objects), desktop.json (the desktop crates that embed
// icons; which ones is read from their views).
// Generated, committed, never edited by hand:
//   svg/16/<name>.svg                      one document per icon (light theme)
//   manifest.json                          names, families, masters, palette
//   preview/contact-sheet.html             the whole set, light and dark, 16/24/32 px
//   ../../web/src/icons/generated.tsx      the React components of the web editors
//   <desktop crate>/assets/icons/<theme>/<size>/<name>.svg
//                                          the icons a desktop crate embeds: light and
//                                          dark, 16 px and 32 px
//   <desktop crate>/src/resources/icons.kbres   their resource declarations

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PALETTE } from './src/palette.mjs'
import { hasCut, isCut, lint, parse, toJsx, toSvg, toThemedMarkup } from './src/dsl.mjs'
import { lintArrows } from './src/arrows.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

/** The size, in pixels, at which a large ribbon button shows its icon. */
const LARGE_BUTTON = 32
const REPO = join(HERE, '..', '..')
const CHECK = process.argv.includes('--check')
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

// ── Read the definitions ─────────────────────────────────────────────────────

const families = []
const icons = new Map()
const problems = []
for (const file of readdirSync(join(HERE, 'src', 'sets')).filter(f => f.endsWith('.mjs')).sort()) {
  const set = (await import(pathToFileURL(join(HERE, 'src', 'sets', file)).href)).default
  families.push({ id: set.family, title: set.title })
  for (const [name, def] of Object.entries(set.icons)) {
    if (!NAME.test(name)) problems.push(`${file}: "${name}" is not a kebab-case name`)
    if (icons.has(name)) problems.push(`${file}: "${name}" is defined twice`)
    try {
      const small = typeof def === 'string' ? def : def.s
      const large = typeof def === 'string' ? undefined : def.l
      const icon = { name, family: set.family, small: parse(small, name), large: large === undefined ? undefined : parse(large, `${name} (32)`) }
      problems.push(...lint(icon.small, name), ...lintArrows(icon.small.filter(s => !isCut(s)), name))
      if (icon.large) problems.push(...lint(icon.large, `${name} (32)`), ...lintArrows(icon.large.filter(s => !isCut(s)), `${name} (32)`, 2))
      icons.set(name, icon)
    } catch (error) {
      problems.push(error.message)
    }
  }
}
// Every icon a large ribbon button shows must state its large drawing (its own
// 32 px drawing), and a large button asks for the large size.
{
  const component = name => name.split('-').map(p => p[0].toUpperCase() + p.slice(1)).join('') + 'Icon'
  const byComponent = new Map([...icons.values()].map(icon => [component(icon.name), icon]))
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.tsx') && e.name !== 'generated.tsx' ? [join(dir, e.name)] : [])
  for (const file of walk(join(HERE, '..', '..', 'web', 'src'))) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((line, n) => {
      if (!line.includes("size: 'large'")) return
      const m = /icon: (?:[A-Za-z.]+ \?\? )?<([A-Za-z0-9]+Icon)[^>]*size=\{(\d+)\}/.exec(line + ' ' + (lines[n + 1] ?? ''))
      if (!m || !byComponent.has(m[1])) return
      const where = `${file.split(/[\\/]/).pop()}:${n + 1}`
      if (!byComponent.get(m[1]).large) problems.push(`${where}: ${m[1]} is shown by a large button but "${byComponent.get(m[1]).name}" has no 32 px drawing (l: '...')`)
      if (Number(m[2]) !== LARGE_BUTTON) problems.push(`${where}: a large button shows its icon at ${LARGE_BUTTON} px, not ${m[2]}`)
    })
  }
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
const all = [...icons.values()]

// ── Collect the outputs ──────────────────────────────────────────────────────

/** path (relative to the repository) -> content */
const outputs = new Map()
/** directories owned entirely by this build: stale files in them are removed */
const owned = new Set()

/** A drawing as a JSX expression; one with knock-outs is a function of its mask id. */
const jsx = (shapes, grid) => `${hasCut(shapes) ? 'id => ' : ''}<>${toJsx(shapes, grid)}</>`
const pascal = name => name.split('-').map(p => p[0].toUpperCase() + p.slice(1)).join('') + 'Icon'

owned.add('common/icons/svg/16')
owned.add('common/icons/svg/32')
for (const icon of all) {
  outputs.set(`common/icons/svg/16/${icon.name}.svg`, toSvg(icon.small, 16, 'light'))
  if (icon.large) outputs.set(`common/icons/svg/32/${icon.name}.svg`, toSvg(icon.large, 32, 'light'))
}

outputs.set('common/icons/manifest.json', JSON.stringify({
  version: 1,
  grid: 16,
  palette: Object.fromEntries(Object.entries(PALETTE).map(([token, [light, dark, meaning]]) => [token, { light, dark, meaning }])),
  families,
  icons: Object.fromEntries(all.map(icon => [icon.name, {
    family: icon.family,
    component: pascal(icon.name),
    small: `svg/16/${icon.name}.svg`,
  }])),
}, null, 2) + '\n')

// Web: one React component per icon.
{
  const lines = [
    '// GENERATED by common/icons/build.mjs from common/icons/src - do not edit.',
    '// Run `npm run icons` in web/ after changing a drawing.',
    "import { createIcon } from './Icon'",
    '',
  ]
  for (const icon of all) {
    lines.push(`export const ${pascal(icon.name)} = /*#__PURE__*/ createIcon('${icon.name}', ${jsx(icon.small, 16)}${icon.large ? `, ${jsx(icon.large, 32)}` : ''})`)
  }
  outputs.set('web/src/icons/generated.tsx', lines.join('\n') + '\n')
}

// Web: the colour tokens.
{
  const vars = Object.entries(PALETTE).filter(([token]) => token !== 'cur')
  const css = [
    '/* GENERATED by common/icons/build.mjs from common/icons/src/palette.mjs - do not edit. */',
    '/* The colour tokens of the Office icon set. The light values are the default; the dark',
    ' * values apply under [data-oi-theme="dark"], which icons/theme.ts keeps on the root element',
    ' * in step with the colour scheme of the host. The attribute also forces a theme on a subtree. */',
    ':root, [data-oi-theme="light"] {',
    ...vars.map(([token, [light]]) => `  --oi-${token}: ${light};`),
    '}',
    '[data-oi-theme="dark"] {',
    ...vars.filter(([, [l, d]]) => l !== d).map(([token, [, dark]]) => `  --oi-${token}: ${dark};`),
    '}',
    '',
  ]
  outputs.set('web/src/icons/tokens.css', css.join('\n'))
}

// Desktop: the icons each crate embeds - one SVG file per drawing (16 px, and 32 px where the icon
// has one) and per theme - and the resource file that declares them.
//
// A target of desktop.json names a crate, its resource set and the folders of its views. The icons
// it embeds are the ones its views name: `{Res paste, Source=icons}` (plus the `icons` it lists,
// for those only code names). The framework picks the drawing: an entry `paste` is the 16 px light
// drawing, `paste.theme-dark` the dark one, `paste.size-32` the one shown from 24 DIP
// (kubuno_desktop_resources::variant). A dark file is written only where it differs from the light
// one; `cur` stays `currentColor`, which the renderer resolves to the colour of the control.
{
  const desktop = JSON.parse(readFileSync(join(HERE, 'desktop.json'), 'utf8'))
  const desktopProblems = []
  for (const target of desktop.targets) {
    const set = target.set ?? 'icons'
    const reference = new RegExp(`\\{Res\\s+([^,}\\s]+)\\s*,\\s*Source=${set}\\s*\\}`, 'g')
    const names = new Set(target.icons ?? [])
    const views = (target.views ?? []).flatMap(dir => {
      const abs = join(REPO, target.crate, dir)
      return readdirSync(abs).filter(f => /\.(kbview|kbcontrol)$/.test(f)).sort().map(f => join(abs, f))
    })
    for (const file of views) {
      const where = relative(REPO, file).replace(/\\/g, '/')
      const text = readFileSync(file, 'utf8')
      const lineOf = index => text.slice(0, index).split('\n').length
      // What each command shows, for the elements that take their icon from a command.
      const commandIcon = new Map()
      for (const m of text.matchAll(/<Command\b[^>]*>/g)) {
        const name = /\bx:Name="([^"]+)"/.exec(m[0])
        const icon = /\b(?:Large|Small)Icon="([^"]+)"/.exec(m[0])
        if (name && icon) commandIcon.set(name[1], icon[1])
      }
      for (const m of text.matchAll(reference)) {
        if (icons.has(m[1])) names.add(m[1])
        else desktopProblems.push(`${where}:${lineOf(m.index)}: unknown icon "${m[1]}"`)
      }
      // The rule of the large ribbon buttons holds on the desktop too: a 32 px drawing of its own.
      for (const m of text.matchAll(/<Ribbon\w+\b[^>]*\bSize="Large"[^>]*>/g)) {
        const own = /\bLargeIcon="([^"]+)"/.exec(m[0]) ?? /\bSmallIcon="([^"]+)"/.exec(m[0])
        const command = /\bCommand="([^"]+)"/.exec(m[0])
        const value = own ? own[1] : command ? commandIcon.get(command[1]) : undefined
        const name = value === undefined ? undefined : new RegExp(reference.source).exec(value)?.[1]
        if (name && icons.has(name) && !icons.get(name).large) {
          desktopProblems.push(`${where}:${lineOf(m.index)}: "${name}" is shown by a large button but has no 32 px drawing (l: '...')`)
        }
      }
      // A group folded for lack of room is a button of the size of a large one: its icon too.
      for (const m of text.matchAll(/<RibbonGroup\b[^>]*\bIcon="([^"]+)"[^>]*>/g)) {
        const name = new RegExp(reference.source).exec(m[1])?.[1]
        if (name && icons.has(name) && !icons.get(name).large) {
          desktopProblems.push(`${where}:${lineOf(m.index)}: "${name}" is the icon of a ribbon group but has no 32 px drawing (l: '...')`)
        }
      }
    }
    for (const name of target.icons ?? []) {
      if (!icons.has(name)) desktopProblems.push(`desktop.json: ${target.crate} asks for the unknown icon "${name}"`)
    }
    const assets = `${target.crate}/assets/icons`
    const entries = []
    for (const [theme, size] of [['light', 16], ['dark', 16], ['light', 32], ['dark', 32]]) owned.add(`${assets}/${theme}/${size}`)
    for (const name of [...names].filter(n => icons.has(n)).sort()) {
      const icon = icons.get(name)
      for (const [shapes, size] of [[icon.small, 16], [icon.large, 32]]) {
        if (!shapes) continue
        const light = toSvg(shapes, size, 'light')
        for (const [theme, svg] of [['light', light], ['dark', toSvg(shapes, size, 'dark')]]) {
          if (theme === 'dark' && svg === light) continue
          const qualifiers = (size === 32 ? '.size-32' : '') + (theme === 'dark' ? '.theme-dark' : '')
          outputs.set(`${assets}/${theme}/${size}/${name}.svg`, svg)
          entries.push(`  <Image Name="${name}${qualifiers}" File="../../assets/icons/${theme}/${size}/${name}.svg"/>`)
        }
      }
    }
    outputs.set(`${target.crate}/src/resources/${set}.kbres`, [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<Resources Version="1">',
      '  <!-- GENERATED by common/icons/build.mjs from common/icons/src and the views of this crate - do not edit. -->',
      ...entries,
      '</Resources>',
      '',
    ].join('\n'))
  }
  if (desktopProblems.length) {
    console.error(desktopProblems.join('\n'))
    process.exit(1)
  }
}

// Preview: the contact sheet.
{
  const symbols = all.map(icon =>
    `<symbol id="s-${icon.name}" viewBox="0 0 16 16">${toThemedMarkup(icon.small, 16, `cut-${icon.name}`)}</symbol>`).join('\n')
  const use = (icon, size) => {
    return `<svg width="${size}" height="${size}" fill="none" aria-hidden="true"><use href="#s-${icon.name}"/></svg>`
  }
  const cell = icon => `<figure>${[16, 24, 32].map(size => use(icon, size)).join('')}<figcaption>${icon.name}</figcaption></figure>`
  const sheet = theme => `<section data-oi-theme="${theme}" class="${theme}">` + families.map(family =>
    `<h2>${family.title}</h2><div class="grid">${all.filter(i => i.family === family.id).map(cell).join('')}</div>`).join('') + '</section>'
  const tokens = outputs.get('web/src/icons/tokens.css')
  outputs.set('common/icons/preview/contact-sheet.html', `<!DOCTYPE html>
<!-- GENERATED by common/icons/build.mjs - do not edit. -->
<html lang="en"><head><meta charset="utf-8"><title>Kubuno Office icons</title>
<style>
${tokens}
body { margin: 0; font: 11px/1.3 "Segoe UI", system-ui, sans-serif; }
section { padding: 16px 20px 28px; }
section.light { background: #ffffff; color: #201f1e; }
section.dark { background: #1f1f1f; color: #f3f2f1; }
h1 { font-size: 18px; margin: 0; padding: 16px 20px 0; }
h2 { font-size: 13px; margin: 18px 0 8px; font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, 118px); gap: 6px; }
figure { margin: 0; padding: 8px 4px 6px; border-radius: 4px; display: grid; grid-template-columns: 16px 24px 32px; column-gap: 10px; justify-content: center; align-items: end; }
section.light figure { background: #faf9f8; } section.dark figure { background: #292929; }
figcaption { grid-column: 1 / -1; text-align: center; margin-top: 6px; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
svg { display: block; }
</style></head><body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${symbols}
</defs></svg>
<h1>Kubuno Office icons - ${all.length} icons, 16 / 24 / 32 px</h1>
${sheet('light')}
${sheet('dark')}
</body></html>
`)
}

// ── Write, or check ──────────────────────────────────────────────────────────

let stale = 0
for (const [path, content] of outputs) {
  const file = join(REPO, path)
  const current = existsSync(file) ? readFileSync(file, 'utf8') : undefined
  if (current === content) continue
  stale += 1
  if (CHECK) {
    console.error(`stale: ${path}`)
  } else {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
}
for (const dir of owned) {
  const abs = join(REPO, dir)
  if (!existsSync(abs)) continue
  for (const file of readdirSync(abs)) {
    const path = relative(REPO, join(abs, file)).replace(/\\/g, '/')
    if (outputs.has(path)) continue
    stale += 1
    if (CHECK) console.error(`orphan: ${path}`)
    else rmSync(join(abs, file))
  }
}
if (CHECK && stale) {
  console.error(`${stale} generated file(s) out of date: run "node common/icons/build.mjs"`)
  process.exit(1)
}
console.log(`${all.length} icons, ${CHECK ? 'up to date' : `${stale} file(s) written`}`)
