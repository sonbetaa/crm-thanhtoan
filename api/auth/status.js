import { getAuth } from '../_lib/store.js'
import { setupRequired, hasEnvAdmin, authUser } from '../_lib/auth.js'

export default async function handler(req, res) {
  const auth = await getAuth()
  const me = authUser(req)
  res.json({
    ok: true,
    setupRequired: setupRequired(auth),
    hasEnvAdmin,
    authed: !!me,
    user: me?.username || null,
  })
}
