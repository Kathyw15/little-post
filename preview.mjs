import schema from './migrations/0001.sql'

// Bootstrap only the first schema on the dedicated sandbox, never accept SQL from callers.
export async function initializePreview(env) {
  const db = env.DB
  const statements = schema.split(';').map(s => s.trim()).filter(Boolean)
  const queries = statements.map(s => db.prepare(s.replace(/^CREATE (TABLE|INDEX) /, 'CREATE $1 IF NOT EXISTS ')))
  await db.batch(queries)
  const {n} = await db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('orders','gifts','access','assets','mail_limits')").first()
  await env.MEDIA.head('preview-storage-check')
  return Response.json({tables:n, storage:true}, {headers:{'Cache-Control':'no-store'}})
}
