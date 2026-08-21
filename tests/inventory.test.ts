import { convexTest } from 'convex-test'
import { describe, expect, it, vi } from 'vitest'
import schema from '../convex/schema'
import { addItem, listExpiring, listReadyToFry } from '../convex/inventory'

const modules = import.meta.glob('../convex/**/*.ts')

describe('inventory', () => {
  it('adds an item and returns it in the ready-to-fry list', async () => {
    const t = convexTest(schema, modules)

    await t.mutation(addItem, {
      name: 'Mini Samosa',
      brand: 'Test Kitchen',
      zone: 'ready_to_fry',
      quantity: 12,
      unit: 'pieces',
      expiryDate: '2026-08-24',
      expiryKind: 'best_before'
    })

    const readyToFry = await t.query(listReadyToFry, {})

    expect(readyToFry).toEqual([
      {
        name: 'Mini Samosa',
        brand: 'Test Kitchen',
        quantity: 12,
        unit: 'pieces',
        expiryDate: '2026-08-24',
        expiryKind: 'best_before'
      }
    ])
  })

  it('returns expired and soon-to-expire items ordered by urgency', async () => {
    const t = convexTest(schema, modules)

    await t.mutation(addItem, {
      name: 'Expired Spring Rolls',
      zone: 'ready_to_fry',
      quantity: 4,
      unit: 'pieces',
      expiryDate: '2026-08-19',
      expiryKind: 'use_by'
    })
    await t.mutation(addItem, {
      name: 'Paneer Cubes',
      zone: 'frozen',
      quantity: 500,
      unit: 'g',
      expiryDate: '2026-08-24',
      expiryKind: 'best_before'
    })
    await t.mutation(addItem, {
      name: 'Good Rice',
      zone: 'ambient',
      quantity: 2,
      unit: 'kg',
      expiryDate: '2026-09-10',
      expiryKind: 'best_before'
    })

    const expiring = await t.query(listExpiring, {
      asOfDate: '2026-08-21',
      withinDays: 3
    })

    expect(expiring).toEqual([
      {
        name: 'Expired Spring Rolls',
        zone: 'ready_to_fry',
        quantity: 4,
        unit: 'pieces',
        expiryDate: '2026-08-19',
        expiryKind: 'use_by',
        daysRemaining: -2
      },
      {
        name: 'Paneer Cubes',
        zone: 'frozen',
        quantity: 500,
        unit: 'g',
        expiryDate: '2026-08-24',
        expiryKind: 'best_before',
        daysRemaining: 3
      }
    ])
  })

  it('rejects pantry API requests without the shared token', async () => {
    const t = convexTest(schema, modules)

    const response = await t.fetch('/pantry/ready-to-fry', {
      method: 'POST'
    })

    expect(response.status).toBe(401)
  })

  it('returns ready-to-fry items through the authenticated pantry API', async () => {
    const t = convexTest(schema, modules)
    vi.stubEnv('PANTRY_API_TOKEN', 'test-pantry-token')

    await t.mutation(addItem, {
      name: 'Test Nuggets',
      zone: 'ready_to_fry',
      quantity: 8,
      unit: 'pieces',
      expiryDate: '2026-08-25',
      expiryKind: 'best_before'
    })

    const response = await t.fetch('/pantry/ready-to-fry', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-pantry-token'
      }
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual([
      {
        name: 'Test Nuggets',
        quantity: 8,
        unit: 'pieces',
        expiryDate: '2026-08-25',
        expiryKind: 'best_before'
      }
    ])
  })

  it('adds an item through the authenticated pantry API', async () => {
    const t = convexTest(schema, modules)
    vi.stubEnv('PANTRY_API_TOKEN', 'test-pantry-token')

    const response = await t.fetch('/pantry/items', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer test-pantry-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: 'Test Fries',
        zone: 'ready_to_fry',
        quantity: 1,
        unit: 'bag',
        expiryDate: '2026-08-30',
        expiryKind: 'best_before'
      })
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      id: expect.any(String)
    })
  })

  it('lists expiring items through the authenticated pantry API', async () => {
    const t = convexTest(schema, modules)
    vi.stubEnv('PANTRY_API_TOKEN', 'test-pantry-token')

    const response = await t.fetch('/pantry/expiring', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer test-pantry-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        asOfDate: '2026-08-21',
        withinDays: 3
      })
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual([])
  })
})
