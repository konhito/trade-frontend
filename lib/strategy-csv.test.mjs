import assert from 'node:assert/strict'
import test from 'node:test'
import { filterCsvRows } from './strategy-csv.ts'

test('CSV filters distinguish entry/exit dates, summaries, legs, and any original field', () => {
  const rows = [
    { index: '1', parentIndex: null, entryDate: '2026-01-01', exitDate: '2026-01-02', fields: { Remarks: 'Trade closed' } },
    { index: '1.1', parentIndex: '1', entryDate: '2026-01-01', exitDate: '2026-01-02', fields: { Type: 'CE', Position: 'Sell', Remarks: 'Stop Loss Hit' } },
  ]
  const filters = { from: '', to: '', dateBy: 'exitDate', kind: 'all', search: '' }
  assert.equal(filterCsvRows(rows, filters).length, 2)
  assert.equal(filterCsvRows(rows, { ...filters, from: '2026-01-02', to: '2026-01-02' }).length, 2)
  assert.equal(filterCsvRows(rows, { ...filters, from: '2026-01-02', dateBy: 'entryDate' }).length, 0)
  assert.deepEqual(filterCsvRows(rows, { ...filters, kind: 'trades' }).map(row => row.index), ['1'])
  assert.deepEqual(filterCsvRows(rows, { ...filters, kind: 'legs', search: ' STOP LOSS ' }).map(row => row.index), ['1.1'])
  assert.equal(filterCsvRows(rows, { ...filters, search: 'PE' }).length, 0)
})
