import { httpRouter } from 'convex/server'
import { internal } from './_generated/api'
import { httpAction } from './_generated/server'

const http = httpRouter()

type AddItemArgs = {
  name: string
  brand?: string
  zone: 'ready_to_fry' | 'frozen' | 'ambient'
  quantity: number
  unit: string
  expiryDate: string
  expiryKind: 'use_by' | 'best_before'
  storageTemperature?: string
  cookingDirections?: string
}

type ExpiryQueryArgs = {
  asOfDate: string
  withinDays: number
}

type RuntimeWithEnv = typeof globalThis & {
  process?: {
    env?: Record<string, string | undefined>
  }
}

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

function isAuthorized(request: Request) {
  const runtime = globalThis as RuntimeWithEnv
  const expectedToken = runtime.process?.env?.PANTRY_API_TOKEN
  const authorization = request.headers.get('Authorization')

  return Boolean(expectedToken) && authorization === `Bearer ${expectedToken}`
}

async function readJson(request: Request) {
  try {
    const value: unknown = await request.json()
    return value !== null && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

const listReadyToFry = httpAction(async (ctx, request) => {
  if (!isAuthorized(request)) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const items = await ctx.runQuery(internal.inventory.listReadyToFry, {})
  return json(items)
})

const addItem = httpAction(async (ctx, request) => {
  if (!isAuthorized(request)) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const body = await readJson(request)

  if (body === null) {
    return json({ error: 'A JSON object is required' }, 400)
  }

  try {
    const id = await ctx.runMutation(internal.inventory.addItem, body as AddItemArgs)
    return json({ id })
  } catch {
    return json({ error: 'Invalid pantry item' }, 400)
  }
})

const listExpiring = httpAction(async (ctx, request) => {
  if (!isAuthorized(request)) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const body = await readJson(request)

  if (body === null) {
    return json({ error: 'A JSON object is required' }, 400)
  }

  try {
    const items = await ctx.runQuery(internal.inventory.listExpiring, body as ExpiryQueryArgs)
    return json(items)
  } catch {
    return json({ error: 'Invalid expiry query' }, 400)
  }
})

http.route({
  path: '/pantry/ready-to-fry',
  method: 'POST',
  handler: listReadyToFry
})

http.route({
  path: '/pantry/items',
  method: 'POST',
  handler: addItem
})

http.route({
  path: '/pantry/expiring',
  method: 'POST',
  handler: listExpiring
})

export default http
