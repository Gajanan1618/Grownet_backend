import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { sendOtpSchema, verifyOtpSchema, completeSignupSchema } from '../src/schemas/auth.schema.js'
import { createListingSchema, updateListingSchema } from '../src/schemas/listing.schema.js'
import { createRequirementSchema, updateRequirementSchema } from '../src/schemas/requirement.schema.js'
import { sendOfferSchema, updateOfferSchema } from '../src/schemas/offer.schema.js'
import { updateProfileSchema, sendEmailSchema } from '../src/schemas/user.schema.js'

describe('Auth Schemas', () => {
  it('accepts valid 10-digit Indian phone numbers', () => {
    const res = sendOtpSchema.safeParse({ phone: '9876543210' })
    assert.equal(res.success, true)
  })

  it('rejects invalid phone numbers', () => {
    assert.equal(sendOtpSchema.safeParse({ phone: '98765' }).success, false)
    assert.equal(sendOtpSchema.safeParse({ phone: '987654321a' }).success, false)
  })

  it('requires 6-digit OTP and valid roles on signup', () => {
    assert.equal(verifyOtpSchema.safeParse({ phone: '9876543210', code: '123456' }).success, true)
    assert.equal(verifyOtpSchema.safeParse({ phone: '9876543210', code: '123' }).success, false)
    assert.equal(
      completeSignupSchema.safeParse({ phone: '9876543210', name: 'Gurpreet Singh', roles: ['farmer'] }).success,
      true
    )
    assert.equal(
      completeSignupSchema.safeParse({ phone: '9876543210', name: 'G', roles: ['farmer'] }).success,
      false
    )
    assert.equal(
      completeSignupSchema.safeParse({ phone: '9876543210', name: 'Gurpreet', roles: [] }).success,
      false
    )
  })
})

describe('Listing & Requirement Schemas', () => {
  const validListing = {
    category: 'grains',
    name: 'Basmati Rice 1121',
    village: 'Amritsar',
    price: 62,
    unit: 'kg',
    qty: '500 kg available',
    grade: 'Premium',
  }

  it('accepts valid listing and safe video URLs', () => {
    assert.equal(createListingSchema.safeParse(validListing).success, true)
    assert.equal(
      createListingSchema.safeParse({ ...validListing, videoUrl: 'https://youtube.com/watch?v=12345678901' }).success,
      true
    )
    assert.equal(createListingSchema.safeParse({ ...validListing, videoUrl: '' }).success, true)
  })

  it('rejects javascript: or malformed videoUrl to prevent XSS', () => {
    assert.equal(
      createListingSchema.safeParse({ ...validListing, videoUrl: 'javascript:alert(1)' }).success,
      false
    )
    assert.equal(createListingSchema.safeParse({ ...validListing, videoUrl: 'not-a-url' }).success, false)
  })

  it('validates updateListingSchema requires at least one field', () => {
    assert.equal(updateListingSchema.safeParse({}).success, false)
    assert.equal(updateListingSchema.safeParse({ status: 'sold' }).success, true)
    assert.equal(updateListingSchema.safeParse({ price: 70, qty: '200 kg' }).success, true)
    assert.equal(updateListingSchema.safeParse({ price: -10 }).success, false)
  })

  it('validates requirement creation and update schemas', () => {
    const validReq = {
      category: 'vegetables',
      product: 'Desi Tomato',
      loc: 'Nashik',
      qty: 200,
      unit: 'kg',
      quality: 'Good',
      maxPrice: 32,
      urgency: 'urgent',
    }
    assert.equal(createRequirementSchema.safeParse(validReq).success, true)
    assert.equal(updateRequirementSchema.safeParse({}).success, false)
    assert.equal(updateRequirementSchema.safeParse({ status: 'fulfilled' }).success, true)
  })
})

describe('Offer & User Schemas', () => {
  it('validates offer payloads', () => {
    assert.equal(sendOfferSchema.safeParse({ price: 65, qty: '100 kg', message: 'Pickup tomorrow' }).success, true)
    assert.equal(sendOfferSchema.safeParse({ price: 0 }).success, false)
    assert.equal(updateOfferSchema.safeParse({ status: 'accepted' }).success, true)
    assert.equal(updateOfferSchema.safeParse({ status: 'pending' }).success, false)
  })

  it('validates profile updates including roles, Aadhaar, and UPI', () => {
    assert.equal(updateProfileSchema.safeParse({ roles: ['farmer', 'buyer'], upiId: 'kisan@sbi', aadhaarLast4: '4321' }).success, true)
    assert.equal(updateProfileSchema.safeParse({ aadhaarLast4: '12' }).success, false)
    assert.equal(updateProfileSchema.safeParse({ upiId: 'not-a-upi' }).success, false)
    assert.equal(sendEmailSchema.safeParse({ email: 'farmer@example.com' }).success, true)
    assert.equal(sendEmailSchema.safeParse({ email: 'bad-email' }).success, false)
  })
})
