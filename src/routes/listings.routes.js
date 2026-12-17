import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { createListingSchema, updateListingSchema } from '../schemas/listing.schema.js'
import { sendOfferSchema } from '../schemas/offer.schema.js'
import {
  listListingsHandler,
  createListingHandler,
  updateListingHandler,
  deleteListingHandler,
  sendListingOfferHandler,
} from '../controllers/listings.controller.js'

const router = Router()

router.get('/', listListingsHandler) // public — anyone can browse without logging in
router.post('/', requireAuth, validate(createListingSchema), createListingHandler)
router.patch('/:id', requireAuth, validate(updateListingSchema), updateListingHandler)
router.delete('/:id', requireAuth, deleteListingHandler)
router.post('/:id/offers', requireAuth, validate(sendOfferSchema), sendListingOfferHandler)

export default router
