import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({
  default: { query: (...args: unknown[]) => queryMock(...args), connect: async () => ({ query: (...args: unknown[]) => queryMock(...args), release: () => undefined }) }
}))
const putMock = vi.fn().mockResolvedValue(undefined)
const deleteMock = vi.fn().mockResolvedValue(undefined)
vi.mock('../lib/storage.js', () => ({ putR2Object: (...a: unknown[]) => putMock(...a), deleteR2Object: (...a: unknown[]) => deleteMock(...a), getR2Object: vi.fn() }))

const { tripPlansRoutes, ensureExamplePlan } = await import('./tripPlans.js')

const res = () => {
  const r = { status: vi.fn(), json: vi.fn() }
  r.status.mockReturnValue(r)
  return r
}

describe('tripPlans', () => {
  beforeEach(() => queryMock.mockReset())

  it('crée un voyage par son nom, sans étape (les lieux viennent ensuite)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 12 }] }).mockResolvedValue({ rows: [{ display_name: 'Martin', username: 'martin' }] })
    const r = res()
    await tripPlansRoutes.create({ userId: '1', body: { title: ' Italie 2027 ', startDate: '07/07/2027' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(201)
    const params = queryMock.mock.calls[0]![1] as unknown[]
    expect(params.slice(0, 5)).toEqual([1, 'Italie 2027', 'Italie 2027', '07/07/2027', null])
    // Identifiant aléatoire des adresses des pages (pas le numéro).
    expect(params[5]).toMatch(/^[A-Za-z0-9_-]{16}$/)
    expect(queryMock.mock.calls.some((c) => String(c[0]).includes('INSERT INTO trip_items'))).toBe(false)
  })

  it("adresse d'une page : slug → numéro pour un participant, 404 sinon", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 3, slug: 'Xy7_aBc-dEf0GhIj' }] })
    access()
    const r = res()
    await tripPlansRoutes.resolve({ userId: '1', params: { key: 'Xy7_aBc-dEf0GhIj' } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ id: 3, slug: 'Xy7_aBc-dEf0GhIj' })
    queryMock.mockResolvedValueOnce({ rows: [{ id: 3, slug: 'Xy7_aBc-dEf0GhIj' }] })
    access()
    const r2 = res()
    await tripPlansRoutes.resolve({ userId: '99', params: { key: '3' } } as never, r2 as never)
    expect(r2.status).toHaveBeenCalledWith(404)
  })

  it("plan d'exemple : copie du modèle (une seule fois), le compte créateur et Jean Dupont", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, user_id: 1, title: 'Week-end à Turin', slug: 'WhLbqWbDKVaUAXB1', share_token: 'x', is_example: false }] }) // modèle
      .mockResolvedValueOnce({ rows: [{ display_name: 'Julie', username: 'julie' }] }) // drapeau posé
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 50 }] }) // copie
      .mockResolvedValueOnce({ rows: [{ id: 60 }] }) // Julie
      .mockResolvedValueOnce({ rows: [{ id: 61 }] }) // Jean Dupont
      .mockResolvedValueOnce({ rows: [{ id: 5, role: 'owner' }, { id: 7, role: 'participant' }, { id: 8, role: 'collaborator' }] })
      .mockResolvedValueOnce({ rows: [{ id: 20, trip_plan_id: 9, type: 'block', payer_participant_ids: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 21 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, trip_item_id: 20, title: 'Musée', payer_participant_ids: '[5,7,8]' }] })
      .mockResolvedValue({ rows: [] })
    await ensureExamplePlan(2)
    const planInsert = queryMock.mock.calls.find((c) => String(c[0]).startsWith('INSERT INTO trip_plans'))!
    expect(planInsert[1]).toContain('Week-end à Turin')
    expect(planInsert[1]).toContain(true)
    expect(planInsert[1]).not.toContain('x')
    expect(queryMock.mock.calls.find((c) => (c[1] as unknown[] | undefined)?.includes('Jean Dupont'))).toBeTruthy()
    const placeInsert = queryMock.mock.calls.find((c) => String(c[0]).startsWith('INSERT INTO trip_places'))!
    expect(placeInsert[1]).toEqual([21, 'Musée', '[60,61]'])
  })

  it("modèle du plan d'exemple : son créateur ne peut pas le supprimer, un admin si", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, user_id: 1, title: 'Modèle', destination: 'x', start_date: null, end_date: null, slug: 'WhLbqWbDKVaUAXB1' }] })
      .mockResolvedValueOnce({ rows: participantsRows })
    const r = res()
    await tripPlansRoutes.remove({ userId: '1', params: { id: '9' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(403)
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, user_id: 1, title: 'Modèle', destination: 'x', start_date: null, end_date: null, slug: 'WhLbqWbDKVaUAXB1' }] })
      .mockResolvedValueOnce({ rows: participantsRows })
      .mockResolvedValue({ rows: [] })
    const r2 = res()
    await tripPlansRoutes.remove({ userId: '1', isAdmin: true, params: { id: '9' } } as never, r2 as never)
    expect(r2.json).toHaveBeenCalledWith({ success: true })
  })

  it("plan d'exemple : déjà donné → rien", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 9, user_id: 1, slug: 'WhLbqWbDKVaUAXB1' }] }).mockResolvedValueOnce({ rows: [] })
    await ensureExamplePlan(2)
    expect(queryMock.mock.calls.some((c) => String(c[0]).startsWith('INSERT'))).toBe(false)
  })

  it('refuse un voyage sans nom', async () => {
    const r = res()
    await tripPlansRoutes.create({ userId: '1', body: { title: '  ' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(400)
  })

  it('liste : étapes et participants de chaque voyage', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [] }) // pas de modèle de plan d'exemple
      .mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', destination: 'Turin', start_date: '07/07/2027', end_date: null, item_count: '3', place_count: '8' }] })
      .mockResolvedValueOnce({ rows: [{ trip_plan_id: 3, title: 'Turin', start_date: '07/07/2027', end_date: '09/07/2027' }, { trip_plan_id: 3, title: ' ', start_date: null, end_date: null }, { trip_plan_id: 3, title: 'Florence', start_date: null, end_date: null }] })
      .mockResolvedValueOnce({ rows: [{ trip_plan_id: 3, display_name: 'Martin', role: 'owner', username: 'martin', avatar_url: null }, { trip_plan_id: 3, display_name: 'Louise', role: 'participant', username: null, avatar_url: null }] })
    const r = res()
    await tripPlansRoutes.browse({ userId: '1', query: {} } as never, r as never)
    const [plan] = r.json.mock.calls[0]![0]
    expect(plan.stops.map((s: { title: string }) => s.title)).toEqual(['Turin', 'Florence'])
    expect(plan.participants.map((p: { displayName: string }) => p.displayName)).toEqual(['Martin', 'Louise'])
  })

  // Accès au voyage : propriétaire (loadPlanAccess lit le plan puis la participation).
  const ownerAccess = () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', start_date: null, end_date: null }] }).mockResolvedValueOnce({ rows: [] })
  }

  it('fichier de billet : refuse un format autre que PDF / image', async () => {
    ownerAccess()
    queryMock.mockResolvedValueOnce({ rows: [{ id: 8 }] })
    const r = res()
    await tripPlansRoutes.uploadTicketFile(
      { userId: '1', params: { id: '3', ticketId: '8' }, body: {}, file: { mimetype: 'application/zip', size: 10, buffer: Buffer.from('x'), originalname: 'a.zip' } } as never,
      r as never
    )
    expect(r.status).toHaveBeenCalledWith(400)
    expect(putMock).not.toHaveBeenCalled()
  })

  it('fichiers de billet : plusieurs, rattachés à un participant du voyage', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', start_date: null, end_date: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 5, user_id: 1 }, { id: 6, user_id: 2 }] })
      .mockResolvedValueOnce({ rows: [{ id: 8 }] })
      .mockResolvedValueOnce({ rows: [{ count: '1' }] })
      .mockResolvedValueOnce({ rows: [{ id: 41, ticket_id: 8, participant_id: 6, r2_key: 'k', name: 'julie.pdf', type: 'application/pdf' }] })
    const r = res()
    await tripPlansRoutes.uploadTicketFile(
      { userId: '1', params: { id: '3', ticketId: '8' }, body: { participantId: '6' }, file: { mimetype: 'application/pdf', size: 1000, buffer: Buffer.from('%PDF'), originalname: 'julie.pdf' } } as never,
      r as never
    )
    expect(putMock.mock.calls[0]![0]).toMatch(/^trip-tickets\/3\/8-.+\.pdf$/)
    const insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_ticket_files'))!
    expect(insert[1]!.slice(0, 2)).toEqual([8, 6])
    expect(r.json).toHaveBeenCalledWith({ id: 41, name: 'julie.pdf', type: 'application/pdf', participantId: 6 })
  })

  it('fichiers de billet : 10 maximum', async () => {
    ownerAccess()
    queryMock.mockResolvedValueOnce({ rows: [{ id: 8 }] }).mockResolvedValueOnce({ rows: [{ count: '10' }] })
    const r = res()
    await tripPlansRoutes.uploadTicketFile(
      { userId: '1', params: { id: '3', ticketId: '8' }, body: {}, file: { mimetype: 'application/pdf', size: 1000, buffer: Buffer.from('%PDF'), originalname: 'x.pdf' } } as never,
      r as never
    )
    expect(r.status).toHaveBeenCalledWith(400)
  })
// ─── Prix par personne / total, inscriptions ───
  const participantsRows = [
    { id: 5, trip_plan_id: 3, user_id: 1, display_name: 'Martin', role: 'owner', username: 'martin', avatar_url: null },
    { id: 6, trip_plan_id: 3, user_id: 2, display_name: 'Julie', role: 'collaborator', username: 'julie', avatar_url: null },
    { id: 7, trip_plan_id: 3, user_id: null, display_name: 'Louise', role: 'participant', username: null, avatar_url: null }
  ]
  const access = () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', destination: 'Turin', start_date: null, end_date: null }] }).mockResolvedValueOnce({ rows: participantsRows })
  }
  const placeRow = (extra: Record<string, unknown>) => ({
    id: 1, trip_item_id: 20, position: 0, address_id: null, title: 'Musée', latitude: 1, longitude: 1, photo_url: null, note_text: null,
    amount: '15', currency: 'EUR', payer_participant_ids: null, typeOfAdress: '[]', day_date: null, time_of_day: null, price_mode: null, ...extra
  })

  it('budget : prix par personne × inscrits, prix total partagé, billets comptés', async () => {
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 20, trip_plan_id: 3, type: 'block', position: 0, title: 'Turin', start_date: null, end_date: null, note_text: null, transport_type: null, latitude: null, longitude: null, amount: null, currency: 'EUR', payer_participant_ids: null }] })
      .mockResolvedValueOnce({
        rows: [
          placeRow({ id: 1, amount: '15', price_mode: 'per_person', payer_participant_ids: '[5,6]' }),
          placeRow({ id: 2, amount: '30', price_mode: 'per_person', payer_participant_ids: null }),
          placeRow({ id: 3, amount: '90', price_mode: null, payer_participant_ids: null })
        ]
      })
      .mockResolvedValueOnce({ rows: [{ id: 9, trip_item_id: 20, day_date: null, position: 0, transport_type: 'train', departure_place: null, arrival_place: null, departure_time: null, arrival_time: null, note_text: null, amount: '20', currency: 'EUR', payer_participant_ids: '[7]', price_mode: 'per_person' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 1, trip_item_id: 20, title: 'Hôtel', latitude: null, longitude: null, check_in_date: '2027-07-07', check_out_date: '2027-07-09', check_in_time: null, check_out_time: null, link: null, note_text: null, amount: '200', currency: 'EUR', price_mode: 'total', payer_participant_ids: '[5,6]' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, owner_id: 1, participant_id: null, r2_key: 'trip-stays/x.pdf', name: 'reservation.pdf', type: 'application/pdf' }] })
    const r = res()
    await tripPlansRoutes.getById({ userId: '2', params: { id: '3' } } as never, r as never)
    const body = r.json.mock.calls[0]![0]
    expect(body.meParticipantId).toBe(6)
    // Réservation jointe à l'hébergement.
    expect(body.items[0].stays[0].files).toEqual([{ id: 3, name: 'reservation.pdf', type: 'application/pdf', participantId: undefined }])
    const eur = body.budget.byCurrency[0]
    // 15 × 2 (Martin, Julie) + 30 × 0 + 90 partagé à 3 + billet 20 × 1 (Louise) + hébergement 200 partagé à 2
    expect(eur.total).toBe(340)
    expect(Object.fromEntries(eur.byParticipant.map((l: { displayName: string; amount: number }) => [l.displayName, l.amount]))).toEqual({ Martin: 145, Julie: 145, Louise: 50 })
  })

  it('nouvelle adresse : prix par personne, tous les participants inscrits', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ max_position: 2 }] }).mockResolvedValueOnce({ rows: [{ id: 40 }] })
    const r = res()
    await tripPlansRoutes.addPlace({ userId: '2', params: { id: '3', itemId: '20' }, body: { title: 'Musée', latitude: 1, longitude: 2 } } as never, r as never)
    const insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_places'))!
    expect(String(insert[0])).toContain("'per_person'")
    expect(insert[1]![10]).toBe('[5,6,7]')
  })

  it('adresse ajoutée à la main : nom + catégorie, adresse en texte, sans position', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ max_position: 0 }] }).mockResolvedValueOnce({ rows: [{ id: 41 }] })
    const r = res()
    await tripPlansRoutes.addPlace(
      { userId: '2', params: { id: '3', itemId: '20' }, body: { title: 'Chez Mario', typeOfAdress: ['restaurant'], addressText: ' Via Roma 12 ' } } as never,
      r as never
    )
    const insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_places'))!
    expect(insert[1]!.slice(3, 6)).toEqual(['Chez Mario', null, null])
    expect(insert[1]![11]).toBe('Via Roma 12')
    expect(r.status).toHaveBeenCalledWith(201)
  })

  it("heures d'une adresse : « HH:MM » gardées, valeur invalide ou vide → effacée", async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ max_position: 0 }] }).mockResolvedValueOnce({ rows: [{ id: 42 }] })
    await tripPlansRoutes.addPlace(
      { userId: '2', params: { id: '3', itemId: '20' }, body: { title: 'Musée', startTime: '09:30', endTime: '25:00' } } as never,
      res() as never
    )
    const insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_places'))!
    expect(insert[1]!.slice(12, 14)).toEqual(['09:30', null])

    queryMock.mockReset()
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 42, trip_item_id: 20, currency: 'EUR', typeOfAdress: '[]', start_time: '09:30', end_time: '11:00', time_of_day: 'morning' }] })
      .mockResolvedValueOnce({ rows: [] })
    await tripPlansRoutes.updatePlace({ userId: '2', params: { id: '3', placeId: '42' }, body: { endTime: null } } as never, res() as never)
    const update = queryMock.mock.calls.find((c) => String(c[0]).includes('UPDATE trip_places'))!
    expect((update[1] as unknown[]).slice(9, 11)).toEqual(['09:30', null])
  })

  it("« Je n'y vais plus », puis inscrire Louise (sans compte)", async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ payer_participant_ids: '[5,6]' }] }).mockResolvedValueOnce({ rows: [] })
    let r = res()
    await tripPlansRoutes.joinPlace({ userId: '2', params: { id: '3', placeId: '1' }, body: { join: false } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ participantIds: [5] })

    access()
    queryMock.mockResolvedValueOnce({ rows: [{ payer_participant_ids: '[5]' }] }).mockResolvedValueOnce({ rows: [] })
    r = res()
    await tripPlansRoutes.joinPlace({ userId: '2', params: { id: '3', placeId: '1' }, body: { join: true, participantId: 7 } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ participantIds: [5, 7] })
  })

  it('« Tout le monde » puis « Personne »', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ payer_participant_ids: '[5]' }] }).mockResolvedValueOnce({ rows: [] })
    let r = res()
    await tripPlansRoutes.joinTicket({ userId: '2', params: { id: '3', ticketId: '9' }, body: { everyone: true } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ participantIds: [5, 6, 7] })

    access()
    queryMock.mockResolvedValueOnce({ rows: [{ payer_participant_ids: '[5,6,7]' }] }).mockResolvedValueOnce({ rows: [] })
    r = res()
    await tripPlansRoutes.joinTicket({ userId: '2', params: { id: '3', ticketId: '9' }, body: { everyone: false } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ participantIds: [] })
  })

  it('trajet entre deux étapes : élément « transfer » et son billet (tout le monde inscrit)', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ max_position: 1 }] }).mockResolvedValueOnce({ rows: [{ id: 30 }] }).mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.addItem(
      { userId: '1', params: { id: '3' }, body: { type: 'transfer', departurePlace: 'Turin', arrivalPlace: 'Florence', dayDate: '2027-07-09', transportType: 'car' } } as never,
      r as never
    )
    const ticket = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_tickets'))!
    expect(ticket[1]).toEqual([30, '2027-07-09', 'car', 'Turin', 'Florence', '[5,6,7]'])
    expect(String(queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_items'))![1]![1])).toBe('transfer')
  })

  it('voiture : prix = location + carburant estimé + péages', async () => {
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, trip_item_id: 30, day_date: null, position: 0, transport_type: 'car', departure_place: null, arrival_place: null, departure_time: null, arrival_time: null, note_text: null, amount: null, currency: 'EUR', payer_participant_ids: null, time_of_day: null, price_mode: 'total', fuel_amount: null, toll_amount: null }] })
      .mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.updateTicket({ userId: '1', params: { id: '3', ticketId: '9' }, body: { fuelAmount: 62.5, tollAmount: 24, rentalAmount: 250 } } as never, r as never)
    const update = queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_tickets'))!
    expect(update[1]![7]).toBe(336.5)
    expect(update[1]!.slice(-3)).toEqual([62.5, 24, 250])
  })

  it('train : le prix saisi est gardé (carburant / péages effacés à null)', async () => {
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 9, trip_item_id: 30, day_date: null, position: 0, transport_type: 'train', departure_place: null, arrival_place: null, departure_time: null, arrival_time: null, note_text: null, amount: null, currency: 'EUR', payer_participant_ids: null, time_of_day: null, price_mode: 'per_person', fuel_amount: null, toll_amount: null }] })
      .mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.updateTicket(
      { userId: '1', params: { id: '3', ticketId: '9' }, body: { transportType: 'train', amount: 39, fuelAmount: null, tollAmount: null, priceMode: 'per_person' } } as never,
      r as never
    )
    const update = queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_tickets'))!
    expect(update[1]![7]).toBe(39)
  })

  it('lien public : jeton aléatoire créé une fois, puis réutilisé', async () => {
    access()
    queryMock.mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.createPublicLink({ userId: '1', params: { id: '3' } } as never, r as never)
    const token = r.json.mock.calls[0]![0].token as string
    expect(token).toMatch(/^[A-Za-z0-9_-]{24}$/)
    const update = queryMock.mock.calls.find((c) => String(c[0]).includes('SET share_token'))!
    expect(update[1]).toEqual([token, 3])
  })

  it('dupliquer : copie « (copie) », soi + participants sans compte, inscrits suivis', async () => {
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', destination: 'Turin', start_date: null, end_date: null, share_token: 'abc' }] })
      .mockResolvedValueOnce({ rows: [{ id: 50 }] }) // nouveau voyage
      .mockResolvedValueOnce({ rows: [{ display_name: null, username: 'julie' }] })
      .mockResolvedValueOnce({ rows: [{ id: 60 }] }) // soi
      .mockResolvedValueOnce({ rows: [{ id: 61 }] }) // Louise (sans compte)
      .mockResolvedValueOnce({ rows: [{ id: 20, trip_plan_id: 3, type: 'block', title: 'Turin', payer_participant_ids: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 21 }] }) // étape copiée
      .mockResolvedValueOnce({ rows: [{ id: 1, trip_item_id: 20, title: 'Musée', payer_participant_ids: '[5,6,7]' }] }) // adresses
      .mockResolvedValueOnce({ rows: [{ id: 41 }] })
      .mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.duplicate({ userId: '2', params: { id: '3' } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ id: 50 })
    const planInsert = queryMock.mock.calls.find((c) => String(c[0]).startsWith('INSERT INTO trip_plans'))!
    expect(planInsert[1]).toContain('Turin (copie)')
    expect(planInsert[1]).toContain(2)
    expect(planInsert[1]).not.toContain('abc')
    const placeInsert = queryMock.mock.calls.find((c) => String(c[0]).startsWith('INSERT INTO trip_places'))!
    expect(placeInsert[1]).toEqual([21, 'Musée', '[60,61]'])
    const louise = queryMock.mock.calls.find((c) => String(c[0]).includes('VALUES ($1, NULL, $2, $3)'))!
    expect(louise[1]).toEqual([50, 'Louise', 'participant'])
    expect(queryMock.mock.calls.some((c) => c[0] === 'COMMIT')).toBe(true)
  })

  it('renommer : participant sans compte seulement', async () => {
    access()
    queryMock.mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.renameParticipant({ userId: '1', params: { id: '3', participantId: '7' }, body: { displayName: '  Lou  ' } } as never, r as never)
    const update = queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_participants'))!
    expect(update[1]).toEqual(['Lou', 7, 3])
    access()
    const r2 = res()
    await tripPlansRoutes.renameParticipant({ userId: '1', params: { id: '3', participantId: '6' }, body: { displayName: 'X' } } as never, r2 as never)
    expect(r2.status).toHaveBeenCalledWith(400)
  })

  it("refus d'une invitation : désinscrit partout, ses fichiers supprimés, puis retiré", async () => {
    // Julie (participant 6, compte 2) en attente.
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', destination: 'Turin', start_date: null, end_date: null, slug: 'abc' }] })
      .mockResolvedValueOnce({ rows: participantsRows.map((p) => (p.id === 6 ? { ...p, invite_status: 'pending' } : p)) })
      .mockResolvedValueOnce({ rows: [{ id: 90, r2_key: 'trip-tickets/julie.pdf' }] }) // fichiers de billets
      .mockResolvedValueOnce({ rows: [] }) // DELETE fichiers
      .mockResolvedValueOnce({ rows: [] }) // fichiers d'adresses
      .mockResolvedValueOnce({ rows: [] }) // fichiers d'hébergements
      .mockResolvedValueOnce({ rows: [{ id: 1, payer_participant_ids: '[5,6]' }, { id: 2, payer_participant_ids: '[6]' }, { id: 3, payer_participant_ids: '[5]' }] }) // adresses
      .mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.respondInvitation({ userId: '2', params: { id: '3' }, body: { accept: false } } as never, r as never)
    expect(r.json).toHaveBeenCalledWith({ success: true })
    expect(deleteMock).toHaveBeenCalledWith('trip-tickets/julie.pdf')
    const updates = queryMock.mock.calls.filter((c) => String(c[0]).startsWith('UPDATE trip_places SET payer_participant_ids'))
    expect(updates.map((c) => c[1])).toEqual([['[5]', 1], [null, 2]])
    expect(queryMock.mock.calls.some((c) => String(c[0]).startsWith('DELETE FROM trip_participants') && (c[1] as unknown[])[0] === 6)).toBe(true)
    expect(queryMock.mock.calls.some((c) => String(c[0]).includes("type = 'trip_invite'"))).toBe(true)
  })

  it('invitation en attente : voyage visible mais pas modifiable ; accepter le rend modifiable', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', destination: 'Turin', start_date: null, end_date: null }] })
      .mockResolvedValueOnce({ rows: participantsRows.map((p) => (p.id === 6 ? { ...p, invite_status: 'pending' } : p)) })
    const r = res()
    await tripPlansRoutes.addPlace({ userId: '2', params: { id: '3', itemId: '20' }, body: { title: 'Musée' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(403)
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 3, user_id: 1, title: 'Turin', destination: 'Turin', start_date: null, end_date: null }] })
      .mockResolvedValueOnce({ rows: participantsRows.map((p) => (p.id === 6 ? { ...p, invite_status: 'pending' } : p)) })
      .mockResolvedValue({ rows: [] })
    const r2 = res()
    await tripPlansRoutes.respondInvitation({ userId: '2', params: { id: '3' }, body: { accept: true } } as never, r2 as never)
    expect(queryMock.mock.calls.some((c) => String(c[0]).startsWith('UPDATE trip_participants SET invite_status = NULL'))).toBe(true)
  })

  it('hébergement : lien de réservation effacé (null), le reste inchangé', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ id: 1, check_in_date: '2027-07-07', check_out_date: '2027-07-09' }] }).mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.updateStay({ userId: '1', params: { id: '3', stayId: '1' }, body: { link: null, noteText: null } } as never, r as never)
    const update = queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_stays'))!
    expect(String(update[0])).toContain('link = $1, note_text = $2')
    expect(update[1]).toEqual([null, null, 1])
  })

  it('archiver : pour soi seulement (sa ligne de participant), puis désarchiver', async () => {
    access()
    queryMock.mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.archive({ userId: '2', params: { id: '3' }, body: { archived: true } } as never, r as never)
    const update = queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_participants SET archived_at'))!
    expect(String(update[0])).toContain('NOW()')
    expect(update[1]).toEqual([6])
    expect(r.json).toHaveBeenCalledWith({ archived: true })
    queryMock.mockClear()
    access()
    queryMock.mockResolvedValue({ rows: [] })
    const r2 = res()
    await tripPlansRoutes.archive({ userId: '2', params: { id: '3' }, body: { archived: false } } as never, r2 as never)
    expect(String(queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_participants'))![0])).toContain('NULL')
  })

  it('le créateur ne peut pas quitter son voyage', async () => {
    access()
    const r = res()
    await tripPlansRoutes.leave({ userId: '1', params: { id: '3' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(400)
  })

  it('aperçu public : jeton inconnu → 404', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] })
    const r = res()
    await tripPlansRoutes.getPublic({ params: { token: 'inconnu' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(404)
  })

  it('note de journée : au midi ou « À caler » (sans moment)', async () => {
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ '?column?': 1 }] })
      .mockResolvedValueOnce({ rows: [{ max_position: 4 }] })
      .mockResolvedValueOnce({ rows: [{ id: 70 }] })
    let r = res()
    await tripPlansRoutes.addDayNote({ userId: '1', params: { id: '3', itemId: '20' }, body: { dayDate: '2027-07-07', timeOfDay: 'noon', text: ' Réserver la table ' } } as never, r as never)
    let insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_day_notes'))!
    // En fin de liste de l'étape (après les adresses et billets), sans horaire.
    expect(insert[1]).toEqual([20, '2027-07-07', 'noon', 'Réserver la table', 5, null, null, null, 'EUR', null])

    queryMock.mockReset()
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ '?column?': 1 }] })
      .mockResolvedValueOnce({ rows: [{ max_position: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 71 }] })
    r = res()
    await tripPlansRoutes.addDayNote({ userId: '1', params: { id: '3', itemId: '20' }, body: { dayDate: '2027-07-07', text: 'Acheter des cartes' } } as never, r as never)
    insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_day_notes'))!
    expect(insert[1]![2]).toBeNull()
    expect(r.status).toHaveBeenCalledWith(201)
  })

  it('note de journée : déplacée à un autre jour, horaire et prix', async () => {
    access()
    queryMock
      .mockResolvedValueOnce({
        rows: [{ id: 70, trip_item_id: 20, day_date: '2027-07-07', time_of_day: 'noon', text: 'Table', position: 2, start_time: null, end_time: null, amount: null, currency: 'EUR', price_mode: null }]
      })
      .mockResolvedValueOnce({ rows: [] })
    const r = res()
    await tripPlansRoutes.updateDayNote(
      { userId: '1', params: { id: '3', noteId: '70' }, body: { dayDate: '2027-07-08', timeOfDay: 'evening', startTime: '20:00', amount: 45, priceMode: 'per_person' } } as never,
      r as never
    )
    const update = queryMock.mock.calls.find((c) => String(c[0]).includes('UPDATE trip_day_notes'))!
    expect(update[1]).toEqual(['Table', 'evening', '2027-07-08', '20:00', null, 45, 'EUR', 'per_person', 70])
    expect(r.json).toHaveBeenCalledWith({ success: true })
  })

  it('note de journée vide : refusée', async () => {
    access()
    const r = res()
    await tripPlansRoutes.addDayNote({ userId: '1', params: { id: '3', itemId: '20' }, body: { dayDate: '2027-07-07', text: '   ' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(400)
  })

  it('hébergement : créé avec ses nuits, son auteur y dort', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }).mockResolvedValueOnce({ rows: [{ id: 50 }] })
    const r = res()
    await tripPlansRoutes.addStay(
      { userId: '1', params: { id: '3', itemId: '20' }, body: { title: ' Hotel Dock Milano ', checkInDate: '2027-07-07', checkOutDate: '2027-07-10', amount: 300, link: 'https://booking.com/x' } } as never,
      r as never
    )
    expect(r.status).toHaveBeenCalledWith(201)
    const insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_stays'))!
    const sql = String(insert[0])
    const values = insert[1] as unknown[]
    const valueOf = (column: string) => values[sql.slice(sql.indexOf('(') + 1, sql.indexOf(')')).split(', ').indexOf(column)]
    expect(valueOf('title')).toBe('Hotel Dock Milano')
    expect(valueOf('price_mode')).toBe('total')
    expect(valueOf('payer_participant_ids')).toBe('[5]')
  })

  it("hébergement : départ avant l'arrivée refusé", async () => {
    access()
    const r = res()
    await tripPlansRoutes.addStay({ userId: '1', params: { id: '3', itemId: '20' }, body: { title: 'Hôtel', checkInDate: '2027-07-09', checkOutDate: '2027-07-09' } } as never, r as never)
    expect(r.status).toHaveBeenCalledWith(400)
  })

  it('ordre d’un moment : adresses et billets mêlés', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }).mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.reorderAgenda(
      { userId: '1', params: { id: '3', itemId: '20' }, body: { entries: [{ kind: 'ticket', id: 9 }, { kind: 'place', id: 1 }, { kind: 'ticket', id: 10 }] } } as never,
      r as never
    )
    const updates = queryMock.mock.calls.filter((c) => String(c[0]).startsWith('UPDATE')).map((c) => [String(c[0]).split(' ')[1], c[1]])
    expect(updates).toEqual([
      ['trip_tickets', [0, 9, 20]],
      ['trip_places', [1, 1, 20]],
      ['trip_tickets', [2, 10, 20]]
    ])
  })

  it('trajet avant la 1re étape : inséré en tête', async () => {
    access()
    queryMock.mockResolvedValueOnce({ rows: [{ max_position: 3 }] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: 31 }] }).mockResolvedValue({ rows: [] })
    const r = res()
    await tripPlansRoutes.addItem({ userId: '1', params: { id: '3' }, body: { type: 'transfer', atStart: true, arrivalPlace: 'Turin' } } as never, r as never)
    expect(String(queryMock.mock.calls.find((c) => String(c[0]).startsWith('UPDATE trip_items SET position'))![0])).not.toContain('>=')
    expect(queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_items'))![1]![2]).toBe(0)
  })

  it('billet joint à une adresse (entrée de musée)', async () => {
    putMock.mockClear()
    access()
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })
      .mockResolvedValueOnce({ rows: [{ id: 60, owner_id: 1, participant_id: 5, r2_key: 'k', name: 'musee.pdf', type: 'application/pdf' }] })
    const r = res()
    await tripPlansRoutes.uploadPlaceFile(
      { userId: '1', params: { id: '3', placeId: '1' }, body: { participantId: '5' }, file: { mimetype: 'application/pdf', size: 100, buffer: Buffer.from('%PDF'), originalname: 'musee.pdf' } } as never,
      r as never
    )
    expect(String(putMock.mock.calls[0]![0])).toMatch(/^trip-places\/3\/1-/)
    const insert = queryMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO trip_place_files'))!
    expect(insert[1]!.slice(0, 2)).toEqual([1, 5])
    expect(r.json).toHaveBeenCalledWith({ id: 60, name: 'musee.pdf', type: 'application/pdf', participantId: 5 })
  })
})
