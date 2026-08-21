import { internalMutation, internalQuery } from './_generated/server'
import { v } from 'convex/values'

const zone = v.union(
  v.literal('ready_to_fry'),
  v.literal('frozen'),
  v.literal('ambient')
)

const expiryKind = v.union(v.literal('use_by'), v.literal('best_before'))

export const addItem = internalMutation({
  args: {
    name: v.string(),
    brand: v.optional(v.string()),
    zone,
    quantity: v.number(),
    unit: v.string(),
    expiryDate: v.string(),
    expiryKind,
    storageTemperature: v.optional(v.string()),
    cookingDirections: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const now = Date.now()

    return await ctx.db.insert('inventoryItems', {
      ...args,
      createdAt: now,
      updatedAt: now
    })
  }
})

export const listReadyToFry = internalQuery({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db
      .query('inventoryItems')
      .withIndex('by_zone', q => q.eq('zone', 'ready_to_fry'))
      .collect()

    return items
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(item => ({
        name: item.name,
        ...(item.brand === undefined ? {} : { brand: item.brand }),
        quantity: item.quantity,
        unit: item.unit,
        expiryDate: item.expiryDate,
        expiryKind: item.expiryKind
      }))
  }
})

function parseDate(date: string) {
  const parsed = new Date(`${date}T00:00:00.000Z`)

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: ${date}`)
  }

  return parsed
}

function addDays(date: string, days: number) {
  const parsed = parseDate(date)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string) {
  const millisecondsPerDay = 86_400_000
  return Math.floor((parseDate(to).getTime() - parseDate(from).getTime()) / millisecondsPerDay)
}

export const listExpiring = internalQuery({
  args: {
    asOfDate: v.string(),
    withinDays: v.number()
  },
  handler: async (ctx, args) => {
    if (args.withinDays < 0) {
      throw new Error('withinDays must be zero or greater')
    }

    const latestDate = addDays(args.asOfDate, args.withinDays)
    const items = await ctx.db
      .query('inventoryItems')
      .withIndex('by_expiry_date', q => q.lte('expiryDate', latestDate))
      .collect()

    return items
      .map(item => ({
        name: item.name,
        zone: item.zone,
        quantity: item.quantity,
        unit: item.unit,
        expiryDate: item.expiryDate,
        expiryKind: item.expiryKind,
        daysRemaining: daysBetween(args.asOfDate, item.expiryDate)
      }))
      .sort((a, b) => a.daysRemaining - b.daysRemaining || a.name.localeCompare(b.name))
  }
})
