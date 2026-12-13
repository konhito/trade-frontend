import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dashboardReport, roi } from './dashboard-report'

test('all-time report nets both sources by day and respects the cutoff', () => {
  const trade = { id: '1', userId: 'u', status: 'Closed', symbol: 'ABC', pnl: 102, commission: 2, exitDate: '2020-12-31' }
  const report = dashboardReport([trade, { ...trade, id: '2', status: 'Open' }], [
    { name: 'A', historicalData: JSON.stringify({ entries: [
      { date: '2020-12-31', live: '-10' }, { date: '2021-01-02', live: 0 },
      { date: '2021-01-01', live: -30 }, { date: '2021-01-03', live: '1,000' },
      { date: '2021-01-04', live: 20 }, { date: '2020-10-01', live: '', backtest: 55 },
    ] }) },
  ], '2021-01-03')
  assert.deepEqual(report.curve.map(row => row.balance), [90, 60, 60, 1060])
  assert.deepEqual([report.closed, report.open, report.wins, report.losses, report.flat], [1, 1, 2, 1, 1])
  assert.equal(report.drawdown, 30)
  assert.equal(report.factor, 1090 / 30)
  for (const rows of [report.months, report.sources, report.weekdays]) {
    assert.equal(rows.reduce((sum, row) => sum + row.pnl, 0), report.net)
  }
  assert.equal(dashboardReport([], [], '2021-01-03').rate, null)
})

test('today is independent of total ROI, capital coverage and the selected series', () => {
  const today = '2026-12-13'
  const a = { name: 'A', historicalData: { capital: 1000, entries: [
    { date: '2026-12-10', live: '100', backtest: 25 },
    { date: today, live: '-20', backtest: 120 },
  ] } }
  const b = { name: 'B', historicalData: { capital: 3000, entries: [{ date: today, live: 40 }] } }
  const portfolio = dashboardReport([], [a, b], today)
  assert.equal(portfolio.todayNet, 20)
  assert.equal(portfolio.net, 120)
  assert.equal(roi(portfolio.net, portfolio.capital), '3.00%')
  const backtest = dashboardReport([], [a, b], today, 'backtest')
  assert.equal(backtest.todayNet, 120)
  assert.equal(backtest.net, 145)
  assert.deepEqual(backtest.curve.map(day => day.pnl), [25, 120])
  assert.equal(dashboardReport([], [a], today, 'backtest').net, backtest.net)
  assert.equal(dashboardReport([], [b], today, 'backtest').curve.length, 0)
  assert.equal(dashboardReport([], [a], today, 'live').net, 80)
  assert.equal(dashboardReport([], [a, { name: 'Missing' }], today).capital, null)
  assert.equal(dashboardReport([], [a], '2026-12-14').todayNet, 0)
  assert.equal(roi(-10, 200), '-5.00%')
  assert.equal(roi(10, 0), '—')
})
