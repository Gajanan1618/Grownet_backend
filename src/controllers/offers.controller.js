import { randomUUID } from 'node:crypto'
import { desc, eq, inArray } from 'drizzle-orm'
import { db } from '../lib/db.js'
import { offers, users } from '../db/schema.js'

function serializeOffer(o, extra = {}) {
  return {
    ...o,
    ...extra,
    createdAt: o.createdAt.toISOString(),
  }
}

/** Shared by listings.controller.js and requirements.controller.js. */
export async function recordOffer({ targetType, targetId, targetTitle, fromUser, toUserId, body }, tx = db) {
  const [offer] = await tx
    .insert(offers)
    .values({
      id: randomUUID(),
      targetType,
      targetId,
      targetTitle,
      fromUserId: fromUser.id,
      fromUserName: fromUser.name,
      toUserId,
      price: body.price ?? null,
      qty: body.qty ?? null,
      message: body.message ?? null,
      status: 'pending',
      createdAt: new Date(),
    })
    .returning()
  return offer
}

async function fetchUserLookup(ids) {
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return new Map()
  const rows = await db
    .select({ id: users.id, name: users.name, phone: users.phone, village: users.village })
    .from(users)
    .where(inArray(users.id, unique))
  return new Map(rows.map((u) => [u.id, u]))
}

// Offers received and sent by the logged-in user. Counterparty phone/village
// are revealed only once an offer is accepted so privacy is preserved.
export async function listReceivedOffersHandler(req, res) {
  const [receivedRows, sentRows] = await Promise.all([
    db.select().from(offers).where(eq(offers.toUserId, req.user.id)).orderBy(desc(offers.createdAt)),
    db.select().from(offers).where(eq(offers.fromUserId, req.user.id)).orderBy(desc(offers.createdAt)),
  ])

  const userIds = [
    ...receivedRows.filter((o) => o.status === 'accepted').map((o) => o.fromUserId),
    ...sentRows.map((o) => o.toUserId),
  ]
  const userMap = await fetchUserLookup(userIds)

  const received = receivedRows.map((o) => {
    const sender = o.status === 'accepted' ? userMap.get(o.fromUserId) : null
    return serializeOffer(o, {
      ...(sender ? { counterpartyPhone: sender.phone, counterpartyVillage: sender.village } : {}),
    })
  })

  const sentOffers = sentRows.map((o) => {
    const recipient = userMap.get(o.toUserId)
    return serializeOffer(o, {
      toUserName: recipient?.name || 'GrowNet User',
      ...(o.status === 'accepted' && recipient
        ? { counterpartyPhone: recipient.phone, counterpartyVillage: recipient.village }
        : {}),
    })
  })

  res.json({ offers: received, sentOffers })
}

export async function updateOfferStatusHandler(req, res) {
  const current = await db.select().from(offers).where(eq(offers.id, req.params.id)).then((r) => r[0])
  if (!current) return res.status(404).json({ error: 'Offer not found' })
  if (current.toUserId !== req.user.id) {
    return res.status(403).json({ error: 'Only the recipient can respond to this offer' })
  }
  if (current.status !== 'pending') {
    return res.status(400).json({ error: `This offer has already been ${current.status}` })
  }

  const [updated] = await db
    .update(offers)
    .set({ status: req.body.status })
    .where(eq(offers.id, current.id))
    .returning()

  let extra = {}
  if (updated.status === 'accepted') {
    const sender = await db
      .select({ phone: users.phone, village: users.village })
      .from(users)
      .where(eq(users.id, updated.fromUserId))
      .then((r) => r[0])
    if (sender) {
      extra = { counterpartyPhone: sender.phone, counterpartyVillage: sender.village }
    }
  }

  res.json({ offer: serializeOffer(updated, extra) })
}
