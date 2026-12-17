import { z } from 'zod'

export const createRequirementSchema = z.object({
  category: z.enum(['grains', 'vegetables', 'fruits', 'pulses', 'spices', 'dairy', 'organic']),
  product: z.string().trim().min(2).max(120),
  loc: z.string().trim().min(2).max(120),
  qty: z.number().positive(),
  unit: z.enum(['kg', 'quintal', 'tonne', 'litre']),
  quality: z.enum(['Standard', 'Good', 'Premium', 'Organic']),
  maxPrice: z.number().positive(),
  needBy: z.string().trim().max(40).optional(),
  urgency: z.enum(['normal', 'soon', 'urgent']),
  desc: z.string().trim().max(1000).optional(),
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
})

export const updateRequirementSchema = z
  .object({
    maxPrice: z.number().positive().optional(),
    qty: z.number().positive().optional(),
    urgency: z.enum(['normal', 'soon', 'urgent']).optional(),
    desc: z.string().trim().max(1000).optional(),
    status: z.enum(['open', 'fulfilled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  })
