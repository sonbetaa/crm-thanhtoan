import { getState, storeKind, kvDiagnostics } from './_lib/store.js'
import { collectDue } from './_lib/core.js'

export default async function handler(req, res) {
  const state = await getState()
  res.json({
    ok: true,
    timezone: process.env.TZ || 'Asia/Ho_Chi_Minh',
    larkConfigured: !!(state.lark.enabled && state.lark.webhookUrl),
    sendTime: state.lark.sendTime,
    lastRunDate: state.lastRunDate,
    lastResult: state.lastResult,
    dueCount: collectDue(state).length,
    store: storeKind,
    kv: kvDiagnostics(),
  })
}
