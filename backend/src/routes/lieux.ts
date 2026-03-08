import type { Request, Response } from 'express'
import fs from 'fs'
import path from 'path'

const dataRoot = path.resolve(process.cwd())
const dataPath = path.join(dataRoot, 'data/lieux/dataLieux.json')

interface ILieuStats {
  population?: string
  superficie?: string
  ageMedian?: string
  plusHautSommet?: string
  climat?: string
  temperatureEteMax?: number
  temperatureEteMin?: number
  temperatureHiverMax?: number
  temperatureHiverMin?: number
  langue?: string
  religions?: { nom: string; pourcentage: number }[]
  systemePolitique?: string
}

interface ILieu {
  id: number
  nom: string
  nomNormalise: string
  latitude: number
  longitude: number
  pays?: string
  stats: ILieuStats
  titreAffiche?: string
  histoire?: string
  culture?: string
  interetsAVisiter?: string
}

const normalizeNom = (nom: string): string => {
  return nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

const loadLieux = (): ILieu[] => {
  try {
    if (!fs.existsSync(dataPath)) {
      return []
    }
    const data = fs.readFileSync(dataPath, 'utf-8')
    return JSON.parse(data)
  } catch (err) {
    console.error('[Lieux] Error loading lieux:', err)
    return []
  }
}

const saveLieux = (lieux: ILieu[]): void => {
  try {
    const dir = path.dirname(dataPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(dataPath, JSON.stringify(lieux, null, 2), 'utf-8')
  } catch (err) {
    console.error('[Lieux] Error saving lieux:', err)
  }
}

export const lieuxRoutes = {
  getAll: (req: Request, res: Response): void => {
    const lieux = loadLieux()
    res.json(lieux)
  },

  getByNom: (req: Request, res: Response): void => {
    const { nom } = req.params
    const lieux = loadLieux()
    const lieu = lieux.find((l) => l.nomNormalise === normalizeNom(nom))
    if (!lieu) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    res.json(lieu)
  },

  create: (req: Request, res: Response): void => {
    const lieux = loadLieux()
    const body = req.body as Omit<ILieu, 'id' | 'nomNormalise'>
    const nomNormalise = normalizeNom(body.nom)

    if (lieux.some((l) => l.nomNormalise === nomNormalise)) {
      res.status(409).json({ error: `Un lieu "${body.nom}" existe déjà` })
      return
    }

    const newLieu: ILieu = {
      id: Math.max(...lieux.map((l) => l.id), 0) + 1,
      ...body,
      nomNormalise
    }

    lieux.push(newLieu)
    saveLieux(lieux)
    console.log(`[Lieux] Created lieu: ${newLieu.nom} (id: ${newLieu.id})`)
    res.status(201).json(newLieu)
  },

  update: (req: Request, res: Response): void => {
    const { id } = req.params
    const lieux = loadLieux()
    const index = lieux.findIndex((l) => l.id === parseInt(id))

    if (index === -1) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }

    lieux[index] = {
      ...lieux[index],
      ...req.body,
      id: lieux[index].id,
      nomNormalise: normalizeNom(req.body.nom || lieux[index].nom)
    }
    saveLieux(lieux)
    console.log(`[Lieux] Updated lieu id: ${id}`)
    res.json(lieux[index])
  },

  delete: (req: Request, res: Response): void => {
    const { id } = req.params
    const lieux = loadLieux()
    const index = lieux.findIndex((l) => l.id === parseInt(id))

    if (index === -1) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }

    lieux.splice(index, 1)
    saveLieux(lieux)
    console.log(`[Lieux] Deleted lieu id: ${id}`)
    res.json({ success: true })
  }
}
