import { randomUUID } from 'node:crypto'
import { desc, eq, sql } from 'drizzle-orm'
import { db } from '../lib/db.js'
import { listings } from '../db/schema.js'
import { recordOffer } from './offers.controller.js'

function serializeListing(l) {
  const { category, farmerName, createdAt, ...rest } = l
  return { ...rest, cat: category, farmer: farmerName, createdAt: createdAt.toISOString() }
}

export async function listListingsHandler(req, res) {
  const rows = await db.select().from(listings).orderBy(desc(listings.createdAt))
  res.json({ listings: rows.map(serializeListing) })
}

export async function createListingHandler(req, res) {
  if (!req.user.roles.includes('farmer')) {
    return res.status(403).json({ error: 'Only farmer accounts can create listings' })
  }
  const [listing] = await db
    .insert(listings)
    .values({
      id: randomUUID(),
      ...req.body,
      farmerId: req.user.id,
      farmerName: req.user.name,
      status: 'active',
      createdAt: new Date(),
    })
    .returning()
  res.status(201).json({ listing: serializeListing(listing) })
}

export async function updateListingHandler(req, res) {
  const current = await db.select().from(listings).where(eq(listings.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Listing not found' })
  if (current.farmerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own listings' })
  }

  const [updated] = await db
    .update(listings)
    .set(req.body)
    .where(eq(listings.id, current.id))
    .returning()

  res.json({ listing: serializeListing(updated) })
}

export async function deleteListingHandler(req, res) {
  const current = await db.select().from(listings).where(eq(listings.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Listing not found' })
  if (current.farmerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own listings' })
  }

  await db.delete(listings).where(eq(listings.id, current.id))
  res.json({ deleted: true, id: current.id })
}

export async function sendListingOfferHandler(req, res) {
  const current = await db.select().from(listings).where(eq(listings.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Listing not found' })
  if (current.farmerId === req.user.id) {
    return res.status(400).json({ error: "You can't send an offer on your own listing" })
  }
  if (current.status === 'sold') {
    return res.status(400).json({ error: 'This listing has already been marked as sold' })
  }

  const { updated, offer } = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(listings)
      .set({ offers: sql`${listings.offers} + 1` })
      .where(eq(listings.id, current.id))
      .returning()

    const createdOffer = await recordOffer(
      {
        targetType: 'listing',
        targetId: current.id,
        targetTitle: current.name,
        fromUser: req.user,
        toUserId: current.farmerId,
        body: req.body,
      },
      tx
    )
    return { updated: row, offer: createdOffer }
  })

  res.json({ listing: serializeListing(updated), offer: { ...offer, createdAt: offer.createdAt.toISOString() } })
}
