import { getState, saveState } from './_lib/store.js'
import { collectDue } from './_lib/core.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  const { data, lark, companyName, reminderDaysBefore } = req.body || {}
  const state = await getState()
  if (data) state.snapshot = { customers: data.customers || [], invoices: data.invoices || [] }
  if (lark) state.lark = { ...state.lark, ...lark }
  if (companyName != null) state.companyName = companyName
  if (reminderDaysBefore != null) state.reminderDaysBefore = reminderDaysBefore
  await saveState(state)
  res.json({ ok: true, dueCount: collectDue(state).length })
}
