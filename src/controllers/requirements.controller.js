import { randomUUID } from 'node:crypto'
import { desc, eq, sql } from 'drizzle-orm'
import { db } from '../lib/db.js'
import { requirements } from '../db/schema.js'
import { recordOffer } from './offers.controller.js'

function serializeRequirement(r) {
  const { category, buyerName, createdAt, ...rest } = r
  return { ...rest, cat: category, buyer: buyerName, createdAt: createdAt.toISOString() }
}

export async function listRequirementsHandler(req, res) {
  const rows = await db.select().from(requirements).orderBy(desc(requirements.createdAt))
  res.json({ requirements: rows.map(serializeRequirement) })
}

export async function createRequirementHandler(req, res) {
  if (!req.user.roles.includes('buyer')) {
    return res.status(403).json({ error: 'Only buyer accounts can post requirements' })
  }
  const [row] = await db
    .insert(requirements)
    .values({
      id: randomUUID(),
      ...req.body,
      buyerId: req.user.id,
      buyerName: req.user.name,
      status: 'open',
      createdAt: new Date(),
    })
    .returning()
  res.status(201).json({ requirement: serializeRequirement(row) })
}

export async function updateRequirementHandler(req, res) {
  const current = await db.select().from(requirements).where(eq(requirements.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Requirement not found' })
  if (current.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own requirements' })
  }

  const [updated] = await db
    .update(requirements)
    .set(req.body)
    .where(eq(requirements.id, current.id))
    .returning()

  res.json({ requirement: serializeRequirement(updated) })
}

export async function deleteRequirementHandler(req, res) {
  const current = await db.select().from(requirements).where(eq(requirements.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Requirement not found' })
  if (current.buyerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own requirements' })
  }

  await db.delete(requirements).where(eq(requirements.id, current.id))
  res.json({ deleted: true, id: current.id })
}

export async function sendRequirementOfferHandler(req, res) {
  const current = await db.select().from(requirements).where(eq(requirements.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Requirement not found' })
  if (current.buyerId === req.user.id) {
    return res.status(400).json({ error: "You can't send an offer on your own requirement" })
  }
  if (current.status === 'fulfilled') {
    return res.status(400).json({ error: 'This requirement has already been fulfilled' })
  }

  const { updated, offer } = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(requirements)
      .set({ offers: sql`${requirements.offers} + 1` })
      .where(eq(requirements.id, current.id))
      .returning()

    const createdOffer = await recordOffer(
      {
        targetType: 'requirement',
        targetId: current.id,
        targetTitle: current.product,
        fromUser: req.user,
        toUserId: current.buyerId,
        body: req.body,
      },
      tx
    )
    return { updated: row, offer: createdOffer }
  })

  res.json({ requirement: serializeRequirement(updated), offer: { ...offer, createdAt: offer.createdAt.toISOString() } })
}
