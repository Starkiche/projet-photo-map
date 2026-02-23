/**
 * Routes Cloudinary pour le backend
 * Gère les uploads signés, les transformations et les opérations sécurisées
 */

import { Router, Request, Response } from 'express'
import { v2 as cloudinary } from 'cloudinary'

// Configuration Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

export const cloudinaryRouter = Router()

/**
 * Génère une signature pour les uploads Cloudinary signés
 * POST /api/cloudinary/signature
 *
 * Les uploads signés sont plus sécurisés car ils nécessitent une signature du backend
 */
cloudinaryRouter.post('/signature', (req: Request, res: Response) => {
  try {
    if (!process.env.CLOUDINARY_API_SECRET) {
      return res.status(500).json({
        error: 'Cloudinary API secret not configured'
      })
    }

    const timestamp = Math.floor(Date.now() / 1000)

    // Créer la signature avec le SDK Cloudinary
    const signature = cloudinary.utils.api_sign_request({ timestamp }, process.env.CLOUDINARY_API_SECRET)

    res.json({
      signature,
      timestamp,
      apiKey: process.env.CLOUDINARY_API_KEY,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME
    })
  } catch (error) {
    console.error('Error generating Cloudinary signature:', error)
    res.status(500).json({ error: 'Failed to generate signature' })
  }
})

/**
 * Supprime une image Cloudinary
 * POST /api/cloudinary/delete
 */
cloudinaryRouter.post('/delete', async (req: Request, res: Response) => {
  try {
    const { publicId } = req.body

    if (!publicId) {
      return res.status(400).json({ error: 'publicId is required' })
    }

    // Utiliser le SDK Cloudinary pour la suppression
    const result = await cloudinary.uploader.destroy(publicId)

    res.json(result)
  } catch (error) {
    console.error('Error deleting image:', error)
    res.status(500).json({
      error: 'Failed to delete image',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

/**
 * Récupère les informations détaillées d'une image
 * GET /api/cloudinary/:publicId
 */
cloudinaryRouter.get('/:publicId', async (req: Request, res: Response) => {
  try {
    const { publicId } = req.params

    const result = await cloudinary.api.resource(publicId)

    res.json(result)
  } catch (error) {
    console.error('Error fetching resource:', error)
    res.status(404).json({
      error: 'Resource not found',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

/**
 * Génère une URL optimisée avec transformations
 * POST /api/cloudinary/generate-url
 */
cloudinaryRouter.post('/generate-url', (req: Request, res: Response) => {
  try {
    const { publicId, transformations } = req.body

    if (!publicId) {
      return res.status(400).json({ error: 'publicId is required' })
    }

    // Générer l'URL avec les transformations
    const url = cloudinary.url(
      publicId,
      transformations || {
        fetch_format: 'auto',
        quality: 'auto'
      }
    )

    res.json({
      url,
      publicId,
      transformations
    })
  } catch (error) {
    console.error('Error generating URL:', error)
    res.status(500).json({
      error: 'Failed to generate URL',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

/**
 * Liste les ressources avec un tag spécifique
 * GET /api/cloudinary/resources/:tag
 */
cloudinaryRouter.get('/resources/:tag', async (req: Request, res: Response) => {
  try {
    const { tag } = req.params

    const result = await cloudinary.api.resources_by_tag(tag)

    res.json(result)
  } catch (error) {
    console.error('Error fetching resources:', error)
    res.status(500).json({
      error: 'Failed to fetch resources',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

export default cloudinaryRouter
