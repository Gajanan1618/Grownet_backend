import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { createRequirementSchema, updateRequirementSchema } from '../schemas/requirement.schema.js'
import { sendOfferSchema } from '../schemas/offer.schema.js'
import {
  listRequirementsHandler,
  createRequirementHandler,
  updateRequirementHandler,
  deleteRequirementHandler,
  sendRequirementOfferHandler,
} from '../controllers/requirements.controller.js'

const router = Router()

router.get('/', listRequirementsHandler)
router.post('/', requireAuth, validate(createRequirementSchema), createRequirementHandler)
router.patch('/:id', requireAuth, validate(updateRequirementSchema), updateRequirementHandler)
router.delete('/:id', requireAuth, deleteRequirementHandler)
router.post('/:id/offers', requireAuth, validate(sendOfferSchema), sendRequirementOfferHandler)

export default router
