import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dashboardReport } from './dashboard-report'
import { months, periodRows, summarize, yearRows } from './report-periods'

test('yearRows maps months from January to December and preserves flat zero months', () => {
  const report = dashboardReport([], [{
    name: 'Test',
    historicalData: {
      entries: [
        { date: '2026-12-01', live: 50 },
        { date: '2026-01-05', live: 100 },
        { date: '2026-03-10', live: 10 },
        { date: '2026-03-11', live: -10 },
      ],
    },
  }], '2026-12-13')

  assert.deepEqual(months, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
  const rows = yearRows(report)
  assert.equal(rows.length, 1)
  assert.equal(rows[0][0], '2026')
  assert.deepEqual(rows[0][1], [100, null, 0, null, null, null, null, null, null, null, null, 50])
})

test('summarize and periodRows compute streaks, drawdown duration, and period totals', () => {
  const report = dashboardReport([], [{
    name: 'Test',
    historicalData: {
      entries: [
        { date: '2026-01-05', live: 100 },
        { date: '2026-01-06', live: -40 },
        { date: '2026-01-07', live: -10 },
        { date: '2026-01-08', live: 50 },
        { date: '2026-02-02', live: 20 },
      ],
    },
  }], '2026-12-13')

  const stats = summarize(report.curve)
  assert.equal(stats.wins, 3)
  assert.equal(stats.losses, 2)
  assert.equal(stats.maxWins, 2)
  assert.equal(stats.maxLosses, 2)
  assert.equal(stats.longest, 2)
  assert.equal(stats.net, 120)

  const monthly = periodRows(report.curve, 'monthly')
  assert.deepEqual(monthly.map(m => [m.key, m.net]), [['2026-01', 100], ['2026-02', 20]])

  const weekly = periodRows(report.curve, 'weekly')
  assert.deepEqual(weekly.map(w => [w.key, w.net]), [['2026-01-05', 100], ['2026-02-02', 20]])
})
