import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export default defineSchema({
  inventoryItems: defineTable({
    name: v.string(),
    brand: v.optional(v.string()),
    zone: v.union(
      v.literal('ready_to_fry'),
      v.literal('frozen'),
      v.literal('ambient')
    ),
    quantity: v.number(),
    unit: v.string(),
    expiryDate: v.string(),
    expiryKind: v.union(v.literal('use_by'), v.literal('best_before')),
    storageTemperature: v.optional(v.string()),
    cookingDirections: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index('by_zone', ['zone'])
    .index('by_expiry_date', ['expiryDate'])
})
