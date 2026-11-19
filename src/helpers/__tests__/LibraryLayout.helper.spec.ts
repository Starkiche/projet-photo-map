import { describe, expect, it } from 'vitest'
import type { BadgeCatalogEntry } from '@/services/usersService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  albumCount,
  defaultLibraryLayout,
  libraryObjectsFrom,
  moveAlbumsToShelf,
  resolveLibrary,
  toLibraryLayout
} from '../LibraryLayout.helper'

const voyage = (id: number, endDate: string): IVoyage =>
  ({ id, folder: `f${id}`, title: `Album ${id}`, picture: '', resume: '', countries: [], locations: [], startDate: endDate, endDate, tags: [] }) as IVoyage

const VOYAGES = [voyage(1, '10-06-2026'), voyage(2, '01-02-2026'), voyage(3, '05-05-2025'), voyage(4, '05-05-2024')]

const entry = (category: BadgeCatalogEntry['category'], tier: BadgeCatalogEntry['tier'], threshold: number, count: number): BadgeCatalogEntry => ({
  category,
  tier,
  label: `${category}-${tier}`,
  threshold,
  count,
  unlocked: count >= threshold
})
const CATALOG = [
  entry('voyages', 'bronze', 1, 12),
  entry('voyages', 'silver', 10, 12),
  entry('voyages', 'gold', 100, 12),
  entry('addresses', 'bronze', 10, 3),
  entry('addresses', 'silver', 50, 3),
  entry('addresses', 'gold', 500, 3)
]
const OBJECTS = libraryObjectsFrom(CATALOG, [
  { key: 'perfect_score', label: 'Score parfait', description: '5000 points', unlocked: true },
  { key: 'streak_7', label: 'Série', description: '7 jours', unlocked: false }
])

describe('LibraryLayout.helper', () => {
  it('range par défaut un étage par année, la plus récente en haut', () => {
    const layout = defaultLibraryLayout(VOYAGES)
    expect(layout.shelves.map((s) => s.label)).toEqual(['2026', '2025', '2024'])
    expect(layout.shelves[0]!.items).toEqual([1, 2])
  })

  it('met les objets sur un premier étage « Trophées » dans le rangement par défaut', () => {
    const layout = defaultLibraryLayout(VOYAGES, OBJECTS)
    expect(layout.shelves[0]).toEqual({ id: 'e-trophees', label: 'Trophées', items: ['badge:voyages', 'cup:perfect_score'] })
  })

  it('tire des badges une médaille par catégorie obtenue (plus haut palier) et une coupe par succès', () => {
    expect(OBJECTS).toEqual([
      { key: 'badge:voyages', type: 'medal', category: 'voyages', tier: 'silver', label: 'voyages-silver', count: 12, nextThreshold: 100 },
      { key: 'cup:perfect_score', type: 'cup', achievement: 'perfect_score', label: 'Score parfait', description: '5000 points' }
    ])
  })

  it('ignore les albums et objets inconnus, retire les étages vides, met de côté les non rangés', () => {
    const resolved = resolveLibrary(
      { shelves: [{ id: 'e1', label: 'A', items: [99, 3, 'badge:addresses'] }, { id: 'e2', label: 'Vide', items: [] }] },
      VOYAGES,
      { objects: OBJECTS }
    )
    expect(resolved.shelves.map((s) => [s.label, s.items.length])).toEqual([['A', 1]])
    expect(resolved.unsorted.map((i) => i.key)).toEqual(['a:1', 'a:2', 'a:4'])
    expect(resolved.drawer.map((i) => i.key)).toEqual(['badge:voyages', 'cup:perfect_score'])
  })

  it('garde les étages vides en mode « Ranger »', () => {
    const resolved = resolveLibrary({ shelves: [{ id: 'e1', label: 'Vide', items: [] }] }, VOYAGES, { keepEmpty: true })
    expect(resolved.shelves).toHaveLength(1)
  })

  it('repasse du brouillon au document enregistré, objets compris', () => {
    const resolved = resolveLibrary({ shelves: [{ id: 'e1', label: ' A ', items: [1, 'cup:perfect_score', 2] }] }, VOYAGES, { objects: OBJECTS, keepEmpty: true })
    expect(toLibraryLayout(resolved)).toEqual({ shelves: [{ id: 'e1', label: 'A', items: [1, 'cup:perfect_score', 2] }] })
    expect(albumCount(resolved.shelves[0]!)).toBe(2)
  })

  it('déplace des albums à la fin d’un étage, ou hors du rangement, sans toucher aux objets', () => {
    const layout = { shelves: [{ id: 'e1', label: 'A', items: [1, 'badge:voyages', 2] }, { id: 'e2', label: 'B', items: [3, 4] }] }
    expect(moveAlbumsToShelf(layout, [1], 'e2').shelves.map((s) => s.items)).toEqual([['badge:voyages', 2], [3, 4, 1]])
    expect(resolveLibrary(moveAlbumsToShelf(layout, [1], null), VOYAGES).unsorted.map((i) => i.key)).toEqual(['a:1'])
  })

  it('tire des statistiques le globe, l’appareil photo et la valise (dès 3 pays)', () => {
    const stats = {
      totalCountriesVisited: 2,
      topCountries: [{ name: 'France', photoCount: 10 }],
      topCameraModels: [{ model: 'Canon EOS R6', count: 40 }]
    }
    expect(libraryObjectsFrom([], [], stats).map((o) => o.key)).toEqual(['earn:globe', 'earn:camera'])
    expect(libraryObjectsFrom([], [], { ...stats, totalCountriesVisited: 3 }).map((o) => o.key)).toContain('earn:suitcase')
    expect(libraryObjectsFrom([], [], { totalCountriesVisited: 0, topCountries: [], topCameraModels: [] })).toEqual([])
  })

  it('lit la déco et les cadres depuis leur clé (cadre ignoré sans photo connue)', () => {
    const resolved = resolveLibrary(
      { shelves: [{ id: 'e1', label: 'A', items: ['deco:plant-ab12', 'frame:5-cd34', 'frame:6-ef56', 'deco:robot-gh78'] }] },
      VOYAGES,
      { photos: { 5: 'https://x/5.webp' } }
    )
    expect(resolved.shelves[0]!.items.map((i) => (i.kind === 'object' ? i.object : null))).toEqual([
      { key: 'deco:plant-ab12', type: 'deco', deco: 'plant' },
      { key: 'frame:5-cd34', type: 'frame', photoId: 5, url: 'https://x/5.webp' }
    ])
    expect(resolved.drawer).toEqual([])
  })
})
