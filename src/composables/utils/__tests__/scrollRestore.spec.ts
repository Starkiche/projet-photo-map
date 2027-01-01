import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, type App } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'
import { isPreviousPage, trackPageScroll, useScrollRestore } from '../scrollRestore'

const at = (fullPath: string) => ({ fullPath, path: fullPath.split('?')[0] }) as RouteLocationNormalized

describe('scrollRestore', () => {
  let main: HTMLElement
  let app: App
  let restoreScroll: () => Promise<void>

  const mountPage = () => {
    app = createApp({
      setup() {
        restoreScroll = useScrollRestore().restoreScroll
        return () => null
      }
    })
    app.mount(document.createElement('div'))
  }
  // Nouvelle page : entrée d'historique vierge, page remise en haut (scrollBehavior du routeur).
  const visit = (to: string, from: string, state: unknown = {}) => {
    window.history.replaceState(state, '')
    trackPageScroll(at(to), at(from))
    main.scrollTop = 0
    return window.history.state
  }

  beforeEach(() => {
    document.body.innerHTML = '<div id="main"></div>'
    main = document.getElementById('main')!
    mountPage()
  })
  afterEach(() => app.unmount())

  it('reprend la position au retour arrière', async () => {
    const list = visit('/albums', '/')
    main.scrollTop = 800
    visit('/album/a', '/albums')
    visit('/albums', '/album/a', list)
    await restoreScroll()
    expect(main.scrollTop).toBe(800)
  })

  it('reste en haut quand la page est rouverte par un lien', async () => {
    visit('/albums', '/')
    main.scrollTop = 800
    visit('/album/a', '/albums')
    visit('/albums', '/album/a')
    await restoreScroll()
    expect(main.scrollTop).toBe(0)
  })

  it("ne bouge pas si l'utilisateur a déjà défilé", async () => {
    const list = visit('/albums', '/')
    main.scrollTop = 800
    visit('/album/a', '/albums')
    visit('/albums', '/album/a', list)
    main.scrollTop = 50
    await restoreScroll()
    expect(main.scrollTop).toBe(50)
  })

  it("ne touche à rien depuis une page déjà quittée", async () => {
    const list = visit('/albums', '/')
    main.scrollTop = 800
    visit('/album/a', '/albums')
    const stale = restoreScroll
    app.unmount()
    mountPage()
    visit('/albums', '/album/a', list)
    await stale()
    expect(main.scrollTop).toBe(0)
    await restoreScroll()
    expect(main.scrollTop).toBe(800)
  })

  it("« Voir l'album » depuis une photo : état recopié, mais page d'avant correcte", async () => {
    const photos = visit('/photos', '/albums')
    main.scrollTop = 4000
    visit('/album/a', '/photos', photos)
    expect(isPreviousPage('/photos')).toBe(true)
    expect(isPreviousPage('/albums')).toBe(false)
    visit('/photos', '/album/a', photos)
    await restoreScroll()
    expect(main.scrollTop).toBe(4000)
  })

  it('distingue les photos filtrées des photos non filtrées', async () => {
    const photos = visit('/photos', '/')
    main.scrollTop = 4000
    visit('/photos?tag=mer', '/photos', photos)
    await restoreScroll()
    expect(main.scrollTop).toBe(0)
  })

  it('remet les lignes horizontales à leur place', async () => {
    main.innerHTML = '<div data-scroll-row="2026"></div>'
    const row = main.firstElementChild as HTMLElement
    const list = visit('/albums', '/')
    row.scrollLeft = 300
    visit('/album/a', '/albums')
    row.scrollLeft = 0
    visit('/albums', '/album/a', list)
    await restoreScroll()
    expect(row.scrollLeft).toBe(300)
  })
})
