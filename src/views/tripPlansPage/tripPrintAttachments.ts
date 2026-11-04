import { tripPlansService, type ITripFileOwner } from '@/services/tripPlansService'
import type { ITripParticipant, ITripPlanDetail, ITripTicket, ITripTicketFile } from './interfaces/ITripPlan'
import { PALETTE } from '@/assets/styles/palette'

// Export PDF de l'aperçu (TripPlanPreviewPage.vue) : après l'itinéraire, tous les fichiers joints
// (billets, entrées, réservations), une page par page de PDF (rendue en image par pdf.js) ou par
// photo. Fichiers privés : récupérés avec la session (participants seulement).

interface IAttachment {
  kind: ITripFileOwner
  ownerId: number
  ownerLabel: string
  file: ITripTicketFile
}

const ticketLabel = (t: ITripTicket) =>
  t.departurePlace || t.arrivalPlace ? `${t.departurePlace || '?'} → ${t.arrivalPlace || '?'}` : 'Billet'

// Dans l'ordre de l'itinéraire : étapes / trajets, puis leurs adresses, billets et hébergements.
export const collectAttachments = (plan: ITripPlanDetail): IAttachment[] =>
  [...plan.items]
    .sort((a, b) => a.position - b.position)
    .flatMap((item) => [
      ...item.tickets.flatMap((t) => t.files.map((file) => ({ kind: 'ticket' as const, ownerId: t.id, ownerLabel: ticketLabel(t), file }))),
      ...item.places.flatMap((p) => p.files.map((file) => ({ kind: 'place' as const, ownerId: p.id, ownerLabel: p.title, file }))),
      ...item.stays.flatMap((s) => s.files.map((file) => ({ kind: 'stay' as const, ownerId: s.id, ownerLabel: s.title, file })))
    ])

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

// Pages d'un PDF en images (JPEG, net à l'impression).
const pdfPagesToImages = async (blob: Blob): Promise<string[]> => {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
  const images: string[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise
    images.push(canvas.toDataURL('image/jpeg', 0.88))
  }
  await doc.destroy()
  return images
}

// HTML des fichiers joints (vide s'il n'y en a pas) ; un fichier illisible est signalé, pas bloquant.
export const renderAttachmentsHtml = async (plan: ITripPlanDetail, participants: ITripParticipant[]): Promise<string> => {
  const attachments = collectAttachments(plan)
  if (!attachments.length) return ''
  const sections: string[] = []
  for (const att of attachments) {
    const owner = participants.find((p) => p.id === att.file.participantId)?.displayName
    const title = `${escapeHtml(att.ownerLabel)}${owner ? ` · ${escapeHtml(owner)}` : ''}`
    const head = `<p class="tp-att__head"><strong>${title}</strong><span>${escapeHtml(att.file.name)}</span></p>`
    try {
      const blob = await tripPlansService.getFile(plan.id, att.kind, att.ownerId, att.file.id)
      const images = att.file.type === 'application/pdf' ? await pdfPagesToImages(blob) : [await blobToDataUrl(blob)]
      sections.push(`<section class="tp-att">${head}${images.map((src) => `<img class="tp-att__page" src="${src}" alt="">`).join('')}</section>`)
    } catch {
      sections.push(`<section class="tp-att">${head}<p class="tp-att__error">Fichier illisible, non inclus.</p></section>`)
    }
  }
  return sections.join('')
}

// Mise en page des fichiers joints dans le document imprimé.
export const ATTACHMENTS_PRINT_CSS =
  `.tp-att{break-before:page;font-family:inherit;color:${PALETTE.pmInk}}` +
  `.tp-att__head{display:flex;justify-content:space-between;gap:12px;margin:0 0 8px;font-size:var(--pm-text-xs);border-bottom:1px solid ${PALETTE.pmMist};padding-bottom:4px}` +
  `.tp-att__head span{color:${PALETTE.pmSlate}}` +
  '.tp-att__page{display:block;max-width:100%;max-height:255mm;margin:0 auto;object-fit:contain}' +
  '.tp-att__page+.tp-att__page{break-before:page}' +
  `.tp-att__error{font-style:italic;color:${PALETTE.pmGray}}`
