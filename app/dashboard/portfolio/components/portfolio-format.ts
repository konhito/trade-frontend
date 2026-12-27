export const tradeTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit',
})
export const marketDate = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' })
export const formatDay = (date: string) => marketDate.format(new Date(date + 'T00:00:00Z'))
export const percent = (amount: number | null | undefined, signed = true) =>
  amount == null ? '—' : (signed && amount >= 0.005 ? '+' : '') + (Math.abs(amount) < 0.005 ? 0 : amount).toFixed(2) + '%'
export const tone = (amount: number | null | undefined) => amount == null || Math.abs(amount) < 0.005
  ? 'text-slate-300' : amount > 0 ? 'text-emerald-300' : 'text-rose-300'
export const panel = 'min-w-0 rounded-2xl border border-[#263349] bg-[#111a2a]'
export const control = 'border-[#34445f] bg-[#101929] text-slate-100 placeholder:text-slate-400'
