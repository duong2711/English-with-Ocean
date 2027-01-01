import { grade } from '../grade.mjs'
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const result = grade(body?.id, body?.answer)
  if (!result) throw createError({ statusCode: 400, statusMessage: 'Invalid practice answer' })
  return result
})
