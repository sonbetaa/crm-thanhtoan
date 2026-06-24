import { getState, saveState } from './_lib/store.js'
import { collectDue } from './_lib/core.js'
import { authUser } from './_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  if (!authUser(req)) return res.status(401).json({ ok: false, message: 'Chưa đăng nhập.' })
  const { data, lark, companyName, reminderDaysBefore, defaultBankId, baseUrl } = req.body || {}
  const state = await getState()
  if (data) state.snapshot = {
    customers: data.customers || [],
    invoices: data.invoices || [],
    bankAccounts: data.bankAccounts || [],
  }
  if (lark) state.lark = { ...state.lark, ...lark }
  if (companyName != null) state.companyName = companyName
  if (reminderDaysBefore != null) state.reminderDaysBefore = reminderDaysBefore
  if (defaultBankId !== undefined) state.defaultBankId = defaultBankId
  if (baseUrl) state.baseUrl = baseUrl
  await saveState(state)
  res.json({ ok: true, dueCount: collectDue(state).length })
}
