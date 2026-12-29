'use client'

import { useRef, useState } from "react"
import { ScreenshotButton, ScreenshotSection } from "@/components/screenshot-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp, TrendingDown, DollarSign, Percent, Target, Award, Calendar, BarChart3, Activity, Zap, AlertTriangle } from "lucide-react"
import { AreaChart, Area, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, ComposedChart } from "recharts"
import { format } from 'date-fns'
import SnapshotActions, { SnapshotBrand } from '@/components/snapshot-actions'
import { dashboardReport, indiaToday } from '@/lib/dashboard-report'
import { Overview, Performance, YearSummary } from './report-statistics'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const dailyColor = (value: number) => value > 0 ? 'text-emerald-600 dark:text-emerald-300' :
  value < 0 ? 'text-red-600 dark:text-red-300' : 'text-muted-foreground'

function DailyPerformance({ name, series, days }: {
  name: string
  series: 'Live' | 'Backtest'
  days: ReturnType<typeof dashboardReport>['curve']
}) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const filtered = days.filter(day => (!from || day.name >= from) && (!to || day.name <= to)).reverse()
  const net = filtered.reduce((sum, day) => sum + Math.round(day.pnl * 100), 0) / 100
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-3" data-html2canvas-ignore>
      <label className="grid gap-1 text-sm">From date
        <input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)}
          className="rounded-md border bg-background px-2 py-1" />
      </label>
      <label className="grid gap-1 text-sm">To date
        <input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)}
          className="rounded-md border bg-background px-2 py-1" />
      </label>
      {(from || to) && <button type="button" className="px-2 py-1 text-sm underline" onClick={() => { setFrom(''); setTo('') }}>
        Clear dates
      </button>}
    </div>
    <ScreenshotSection title={name + ' · ' + series + ' Daily P&L'} live={series === 'Live' && filtered.length > 0}
      share={filtered.length > 0} className="rounded-lg border bg-card p-3 sm:p-4">
      <h2 className="text-base font-semibold">Daily P&L</h2>
      {filtered.length ? <>
        <p className="mt-1 text-sm text-muted-foreground">
          {from || filtered.at(-1)?.name} to {to || filtered[0].name} · {filtered.length} reporting days ·{' '}
          Net <strong className={dailyColor(net)}>{rupees.format(net)}</strong>
        </p>
        <div className="mt-3 overflow-x-auto">
          <table aria-label={series + ' daily strategy performance'} className="w-full text-left text-sm tabular-nums">
            <thead><tr className="border-b text-muted-foreground">
              <th scope="col" className="px-2 py-2">Date (IST)</th>
              <th scope="col" className="px-2 py-2 text-right">Daily P&L</th>
              <th scope="col" className="px-2 py-2 text-right">Cumulative P&L</th>
            </tr></thead>
            <tbody>{filtered.map(day => <tr key={day.name} className="border-b last:border-b-0">
              <th scope="row" className="px-2 py-2 font-medium">
                <span className="whitespace-nowrap">{day.name}</span>
                {day.includesPositionsSnapshot && <span className="block text-xs font-normal text-muted-foreground">Positions snapshot</span>}
              </th>
              <td className={'px-2 py-2 text-right ' + dailyColor(day.pnl)}>{rupees.format(day.pnl)}</td>
              <td className={'px-2 py-2 text-right ' + dailyColor(day.balance)}>{rupees.format(day.balance)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Cumulative P&L includes reported days before the selected range.</p>
        {filtered.some(day => day.includesPositionsSnapshot) && <p className="mt-1 text-xs text-muted-foreground">Positions snapshots can include open-position P&L.</p>}
      </> : <p className="mt-2 text-sm text-muted-foreground">No reported results in this date range.</p>}
    </ScreenshotSection>
  </div>
}

interface StrategyAnalyticsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSeriesChange?: (series: "live" | "backtest") => void
  series?: "live" | "backtest"
  strategy: any
}

export function StrategyAnalyticsModal({ open, onOpenChange, strategy, series = "live", onSeriesChange }: StrategyAnalyticsModalProps) {
  const captureTarget = useRef<HTMLDivElement>(null)
  // Early return if no strategy to prevent rendering issues
  if (!strategy) return null

  const report = dashboardReport([], [strategy], indiaToday(), series)
  const quoteStatus = series === 'live' ? 'Live' : 'Backtest'
  const chartData = report.curve.map(day => ({ date: day.name, cumulative: day.balance, daily: day.pnl }))

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Breakout': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      case 'Trend': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
      case 'Mean Reversion': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
      case 'Scalping': return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
      case 'Swing': return 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200'
      case 'Directional Strategy': return 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200'
      case 'Non-Directional Strategy': return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200'
      case 'Reversal': return 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-4xl lg:max-w-7xl max-h-[95vh] overflow-y-auto bg-background border-border p-2 sm:p-4 lg:p-6">
        <div ref={captureTarget} className="grid gap-4 rounded-lg bg-background p-2 sm:p-4">
        <DialogHeader className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <DialogTitle className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2 sm:gap-3">
              <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
              <span className="truncate">{strategy.name}</span>
            </DialogTitle>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <SnapshotBrand status={chartData.length ? quoteStatus : undefined} />
            {chartData.length > 0 && <ScreenshotButton target={captureTarget}
              filename={strategy.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + series + '-analytics'} />}
            {onSeriesChange && <select aria-label="Analytics data series" value={series} onChange={event => onSeriesChange(event.target.value === 'live' ? 'live' : 'backtest')}
              className="rounded-md border bg-background px-2 py-1 text-sm">
              <option value="live">Live</option>
              <option value="backtest">Backtest</option>
            </select>}
            <Badge className={getCategoryColor(strategy.category)}>
              {strategy.category}
            </Badge>
            {strategy.description && (
              <p className="text-sm text-muted-foreground truncate">{strategy.description}</p>
            )}
          </div>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">{series === 'live' ? 'Live' : 'Backtest'} results through {report.today}. Win rate excludes flat days.</p>
        {open && chartData.length > 0 && <SnapshotActions
          title={strategy.name + ' · Strategy Analytics'} date={quoteStatus + ' results through ' + report.today}
          file={strategy.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + series + '-analytics'} quoteStatus={quoteStatus}
          chart={{ rows: chartData, x: 'date', series: [{ key: 'cumulative', label: 'Cumulative P&L (₹)', color: report.net >= 0 ? '#4ade80' : '#fb7185' }] }}
          blocks={[{ label: 'Performance', lines: ['Net P&L · ₹' + report.net.toLocaleString('en-IN', { maximumFractionDigits: 2 })] }]} />}
        {report.skipped > 0 && <p role="alert">{report.skipped} invalid records excluded.</p>}
        {!chartData.length ? <p className="py-8 text-center">No {series} history through this date.</p> : <Tabs defaultValue="overview" className="mt-4 sm:mt-6">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto">
            <TabsTrigger value="overview" className="text-xs sm:text-sm py-2">Overview</TabsTrigger>
            <TabsTrigger value="summary" className="text-xs sm:text-sm py-2">Year Summary</TabsTrigger>
            <TabsTrigger value="metrics" className="text-xs sm:text-sm py-2">Performance</TabsTrigger>
            <TabsTrigger value="daily" className="text-xs sm:text-sm py-2">Daily P&L</TabsTrigger>
            <TabsTrigger value="charts" className="text-xs sm:text-sm py-2">Charts</TabsTrigger>
          </TabsList>

          <TabsContent value="overview"><Overview report={report}/></TabsContent>
          <TabsContent value="summary"><YearSummary report={report}/></TabsContent>
          <TabsContent value="metrics"><Performance report={report}/></TabsContent>
          <TabsContent value="daily"><DailyPerformance name={strategy.name} series={quoteStatus} days={report.curve} /></TabsContent>
          <TabsContent value="charts">
            {(() => {
              const isPositive = report.net >= 0
              
              // Add a starting point at zero, then all actual data points
              const startingPoint = {
                date: chartData[0]?.date ? (() => {
                  try {
                    const firstDate = new Date(chartData[0].date)
                    firstDate.setUTCDate(firstDate.getUTCDate() - 1) // One day before first trade
                    return firstDate.toISOString().split('T')[0]
                  } catch {
                    return 'Start'
                  }
                })() : 'Start',
                cumulative: 0,
                daily: 0,
                areaPositive: 0,
                areaNegative: 0
              }
              
              // Build chart with continuous cumulative line and dynamic coloring
              const dataWithSegments = [startingPoint, ...chartData.map((item: any) => {
                const cumulative = typeof item.cumulative === 'number' ? item.cumulative : Number(item.cumulative) || 0
                return {
                  ...item,
                  cumulative,
                  // Calculate areaPositive and areaNegative for gradient fill only (not shown in tooltip)
                  areaPositive: cumulative > 0 ? cumulative : 0,
                  areaNegative: cumulative < 0 ? cumulative : 0,
                }
              })]
              
              // Compute Y-axis domain with proper padding
              const allValues = [0, ...chartData.map((d: any) => Number(d.cumulative) || 0)]
              const yMin = Math.min(...allValues, 0)
              const yMax = Math.max(...allValues, 0)
              const range = yMax - yMin
              const padding = range * 0.1 || Math.max(Math.abs(yMax), Math.abs(yMin)) * 0.1 || 100
              const yPadMin = yMin - padding
              const yPadMax = yMax + padding

              return (
                <Card className="bg-card border-border">
                  <CardHeader className="p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2 gap-2">
                      <div>
                        <CardTitle className="text-lg mb-1">Equity Curve - Total MTM</CardTitle>
                        <div className="flex items-center gap-2 text-sm">
                          <div className={`w-2 h-2 rounded-full ${isPositive ? 'bg-green-500' : 'bg-red-500'}`}></div>
                          <span className={`font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                            Current: {report.net >= 0 ? '+' : ''}₹{report.net.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-xs sm:text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500"></div>
                          <span className="text-muted-foreground">Profit Zone</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-red-500"></div>
                          <span className="text-muted-foreground">Loss Zone</span>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 sm:p-6 pt-0">
                    <ResponsiveContainer width="100%" height={400}>
                      <ComposedChart data={dataWithSegments} margin={{ top: 10, right: 30, left: 10, bottom: 50 }}>
                        <defs>
                          <linearGradient id="positiveGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#22c55e" stopOpacity={0.4}/>
                            <stop offset="100%" stopColor="#22c55e" stopOpacity={0.05}/>
                          </linearGradient>
                          <linearGradient id="negativeGradient" x1="0" y1="1" x2="0" y2="0">
                            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.4}/>
                            <stop offset="100%" stopColor="#ef4444" stopOpacity={0.05}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.2} />
                        <XAxis 
                          dataKey="date" 
                          tick={{fontSize: 10, fill: '#9ca3af'}}
                          tickFormatter={(value) => {
                            try {
                              return format(new Date(value + 'T00:00:00'), 'dd MMM')
                            } catch {
                              return value
                            }
                          }}
                          angle={-45}
                          textAnchor="end"
                          height={70}
                        />
                        <YAxis 
                          label={{ value: 'Total MTM (₹)', angle: -90, position: 'insideLeft', style: { fill: '#9ca3af', fontSize: 12 } }}
                          domain={[yPadMin, yPadMax]}
                          tick={{fontSize: 10, fill: '#9ca3af'}}
                          tickFormatter={(value) => {
                            if (Math.abs(value) >= 1000000) return `₹${(value/1000000).toFixed(1)}M`
                            if (Math.abs(value) >= 1000) return `₹${(value/1000).toFixed(1)}K`
                            return `₹${value.toFixed(0)}`
                          }}
                        />
                        <ReferenceLine y={0} stroke="#f59e0b" strokeWidth={3} label={{ value: '₹0 Baseline', position: 'insideTopRight', fill: '#f59e0b', fontSize: 12, fontWeight: 'bold' }} />
                        <Tooltip 
                          content={({ active, payload, label }) => {
                            if (!active || !payload || payload.length === 0) return null
                            
                            // Find only the cumulative item, ignore areaPositive and areaNegative
                            const cumulativeItem = payload.find((item: any) => item.dataKey === 'cumulative')
                            if (!cumulativeItem || !cumulativeItem.payload) return null
                            
                            const payloadData = cumulativeItem.payload
                            const cumulative = payloadData.cumulative || 0
                            const daily = payloadData.daily || 0
                            
                            let formattedLabel = label
                            try {
                              formattedLabel = format(new Date(label + 'T00:00:00'), 'EEEE, dd MMM yyyy')
                            } catch {
                              // Keep original label if parsing fails
                            }
                            
                            // Return completely custom tooltip - no default Recharts formatting
                            return (
                              <div style={{
                                backgroundColor: 'rgba(17, 24, 39, 0.98)',
                                color: '#fff',
                                borderRadius: '8px',
                                border: '1px solid #374151',
                                padding: '12px',
                                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
                              }}>
                                <div style={{ color: '#e5e7eb', fontWeight: 'bold', fontSize: 13, marginBottom: 8 }}>
                                  {formattedLabel}
                                </div>
                                <div className="space-y-1">
                                  <div>Cumulative: <span className={cumulative >= 0 ? 'text-green-400' : 'text-red-400'}>
                                    {cumulative >= 0 ? '+' : ''}₹{Number(cumulative).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span></div>
                                  <div>Daily P&L: <span className={daily >= 0 ? 'text-green-400' : 'text-red-400'}>
                                    {daily >= 0 ? '+' : ''}₹{Number(daily).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span></div>
                                </div>
                              </div>
                            )
                          }}
                          formatter={() => null}
                          labelFormatter={() => null}
                        />
                        
                        {/* Area fill for positive values */}
                        <Area 
                          type="monotone" 
                          dataKey="areaPositive" 
                          fill="url(#positiveGradient)"
                          stroke="none"
                          fillOpacity={1}
                          baseValue={0}
                          isAnimationActive={false}
                        />
                        
                        {/* Area fill for negative values */}
                        <Area 
                          type="monotone" 
                          dataKey="areaNegative" 
                          fill="url(#negativeGradient)"
                          stroke="none"
                          fillOpacity={1}
                          baseValue={0}
                          isAnimationActive={false}
                        />
                        
                        {/* Main cumulative line that changes color based on position */}
                        <Line 
                          type="monotone" 
                          dataKey="cumulative" 
                          stroke="#3b82f6"
                          strokeWidth={2.5}
                          dot={(props: any) => {
                            const { cx, cy, payload } = props
                            const value = payload.cumulative
                            const color = value >= 0 ? '#22c55e' : '#ef4444'
                            return (
                              <circle 
                                cx={cx} 
                                cy={cy} 
                                r={3} 
                                fill={color} 
                                stroke="#fff" 
                                strokeWidth={1.5}
                              />
                            )
                          }}
                          activeDot={{ 
                            r: 6, 
                            fill: '#3b82f6', 
                            stroke: '#fff', 
                            strokeWidth: 2 
                          }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              )
            })()}

          </TabsContent>
        </Tabs>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
