import { describe, expect, it } from 'vitest'

// Règles d'accessibilité que le lint (vuejs-accessibility) ne voit pas, cf. docs/spec/accessibilite.md.
describe('accessibilité des templates', () => {
  it('toute image (<img>, <v-img>) a un alt', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const root = `${process.cwd()}/src`
    const bad: string[] = []
    for (const entry of readdirSync(root, { recursive: true }) as string[]) {
      const rel = entry.replace(/\\/g, '/')
      if (!rel.endsWith('.vue')) continue
      // Commentaires vidés (mêmes retours à la ligne, pour garder les numéros de ligne).
      const source = readFileSync(`${root}/${rel}`, 'utf8').replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '))
      for (const m of source.matchAll(/<(img|v-img)\b[^>]*?>/gs)) {
        // alt="" (décorative) compte : l'image est alors ignorée par les lecteurs d'écran.
        if (!/\s:?alt=/.test(m[0])) bad.push(`${rel}:${source.slice(0, m.index).split('\n').length} <${m[1]}>`)
      }
    }
    expect(bad).toEqual([])
  })
})
