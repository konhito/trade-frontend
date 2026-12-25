import assert from 'node:assert/strict'
import test from 'node:test'
import { portfolioMovers, portfolioSession, sessionChange } from '../app/dashboard/portfolio/portfolio-model.ts'

const company = key => ({ isin: key, instrumentKey: key, symbol: key })
const quote = (last, previousClose, sessionDate) => ({ last, previousClose, sessionDate })

test('companies added without investment data contribute equally to the session averages', () => {
  const companies = [company('UP'), company('DOWN'), company('FLAT')]
  const quotes = {
    UP: quote(12, 10, '2026-12-24'), DOWN: quote(900, 1000, '2026-12-24'), FLAT: quote(60, 60, '2026-12-24'),
  }
  const all = portfolioSession(companies, quotes)
  assert.equal(all.total, 3)
  assert.equal(all.coverage, 3)
  assert.equal(all.advances, 1)
  assert.equal(all.declines, 1)
  assert.equal(all.flat, 1)
  assert.equal(Math.round(all.average * 100) / 100, 3.33)
  assert.equal(Math.round(portfolioSession([companies[1]], quotes).average), -10)
})

test('missing and older session prices are excluded from same-day coverage', () => {
  const companies = [company('OPEN'), company('OLD'), company('MISSING'), company('NO_PRIOR')]
  const summary = portfolioSession(companies, {
    OPEN: quote(56, 55, '2026-12-24'), OLD: quote(9, 10, '2026-12-23'), NO_PRIOR: quote(5, null, '2026-12-24'),
  })
  assert.deepEqual([...summary.byIsin.keys()], ['OPEN'])
  assert.equal(summary.coverage, 1)
  assert.equal(summary.date, '2026-12-24')
  assert.equal(sessionChange(quote(10, 0, '2026-12-24')), null)
})

test('movers rank the filtered companies by the values supplied for the session or range', () => {
  const companies = ['A', 'B', 'C', 'D', 'E'].map(company)
  const changes = new Map([['A', 2.1], ['B', -8], ['C', 0], ['D', 7], ['E', -3], ['EXCLUDED', 20]])
  const { gainers, losers } = portfolioMovers(companies, changes)
  assert.deepEqual(gainers.map(row => row.company.symbol), ['D', 'A'])
  assert.deepEqual(losers.map(row => row.company.symbol), ['B', 'E'])
})
