import { z } from 'zod'

const safeHttpUrl = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true
      try {
        const parsed = new URL(val)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      } catch {
        return false
      }
    },
    { message: 'Video URL must start with http:// or https://' }
  )

export const createListingSchema = z.object({
  category: z.enum(['grains', 'vegetables', 'fruits', 'pulses', 'spices', 'dairy', 'organic']),
  name: z.string().trim().min(2).max(120),
  village: z.string().trim().min(2).max(120),
  price: z.number().positive(),
  unit: z.enum(['kg', 'quintal', 'tonne', 'litre']),
  qty: z.string().trim().min(1).max(120),
  grade: z.enum(['Standard', 'Good', 'Premium', 'Organic']),
  harvested: z.string().trim().max(80).default('Freshly listed'),
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
  photoUrl: z.string().optional(),
  photos: z.array(z.string()).max(5).default([]),
  videoUrl: safeHttpUrl.optional(),
  desc: z.string().trim().max(1000).optional(),
})

export const updateListingSchema = z
  .object({
    price: z.number().positive().optional(),
    qty: z.string().trim().min(1).max(120).optional(),
    grade: z.enum(['Standard', 'Good', 'Premium', 'Organic']).optional(),
    desc: z.string().trim().max(1000).optional(),
    status: z.enum(['active', 'sold']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  })
