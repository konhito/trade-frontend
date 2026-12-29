'use client'

import { Area, Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import SnapshotActions, { SnapshotBrand } from '@/components/snapshot-actions'

export type MarketRow = Record<string, string | number | null>
type Series = { key: string; color: string; label?: string; type?: 'line' | 'area' | 'bar'; signed?: boolean; dashed?: boolean }

const axis = '#94a3b8'
const grid = '#26364b'
const format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })

export function MarketChart({ title, subtitle, rows, x, series, centered = false, truncateAxis = false, suffix = '', controls, precise = false, tall = false, showLegend = true, live = false }: {
  title: string; subtitle?: string; rows: MarketRow[]; x: string; series: Series[]; centered?: boolean; truncateAxis?: boolean; suffix?: string
  controls?: React.ReactNode; precise?: boolean; tall?: boolean; showLegend?: boolean; live?: boolean
}) {
  if (!rows.some(row => series.some(item => typeof row[item.key] === 'number'))) return null
  const clearTooltip = { background: '#0c1423', border: '1px solid #334155', borderRadius: 8, color: '#f1f5f9', fontSize: 12 }
  return (
    <figure aria-label={title} className="min-w-0 rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f]">
      <figcaption className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
        <div>
        <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2"><SnapshotBrand status={live ? 'Live' : undefined} />{controls}</div>
      </figcaption>
      <div className={'h-[17rem] min-w-0 px-2 py-3 sm:px-3 ' + (tall ? 'sm:h-[22rem]' : 'sm:h-[19rem]')}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={rows} margin={{ top: 10, right: 18, bottom: 6, left: 0 }}>
            <CartesianGrid vertical={false} stroke={grid} strokeDasharray="3 4" />
            <XAxis dataKey={x} tick={{ fill: axis, fontSize: 10 }} tickLine={false} axisLine={{ stroke: grid }}
              minTickGap={18} tickFormatter={(label) => String(label).slice(0, 16)} />
            <YAxis domain={truncateAxis ? ['dataMin - 1', 'dataMax + 1']
              : centered ? [(minimum: number) => Math.min(0, minimum), (maximum: number) => Math.max(0, maximum)] : ['auto', 'auto']}
              tick={{ fill: axis, fontSize: 10 }} tickLine={false} axisLine={false} width={58}
              tickFormatter={(value) => (precise ? format : compact).format(Number(value)) + suffix} />
            {centered && <ReferenceLine y={0} stroke="#64748b" />}
            <Tooltip contentStyle={clearTooltip} labelStyle={{ color: '#e2e8f0' }} itemStyle={{ color: '#e2e8f0' }}
              cursor={{ fill: '#94a3b81a', stroke: '#64748b' }}
              formatter={(value) => typeof value === 'number' ? format.format(value) + suffix : String(value ?? '—')} />
            {showLegend && series.length > 1 && <Legend wrapperStyle={{ fontSize: 11, color: '#cbd5e1' }} />}
            {series.map(({ key, color, label, type, signed, dashed }) => type === 'bar'
              ? <Bar key={key} dataKey={key} name={label ?? key} fill={color} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                {signed && rows.map((row, index) => <Cell key={index} fill={Number(row[key]) < 0 ? '#fb7185' : '#34d399'} />)}
              </Bar>
              : type === 'area' ? <Area key={key} dataKey={key} name={label ?? key} stroke={color} fill={color} fillOpacity={0.13}
                strokeWidth={2} dot={false} isAnimationActive={false} baseValue="dataMin" />
                : <Line key={key} dataKey={key} name={label ?? key} stroke={color} strokeWidth={dashed ? 1 : 2} strokeDasharray={dashed ? '5 4' : undefined}
                  dot={false} activeDot={dashed ? false : { r: 4 }} isAnimationActive={false} />)}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <SnapshotActions compact title={title} date={subtitle ?? 'India Market Pulse'} quoteStatus={live ? 'Live' : undefined}
        file={title.toLowerCase().replace(/[^a-z0-9]+/g, '-')} chart={{ rows, x, series, suffix }} />
    </figure>
  )
}
