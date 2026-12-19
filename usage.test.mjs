import test from 'node:test'
import assert from 'node:assert/strict'
import {clean} from './server.mjs'

const row={service:' Search ',date:'2026-11-01',requests:100,errors:3}
test('last valid record wins after normalization',()=>{
  const updated={...row,service:'search',errors:1}
  assert.deepEqual(clean([row,updated,{...row,errors:101}]),{
    rows:[updated],report:{duplicates:1,invalid:1}
  })
})
test('reject bad dates and counts, preserve zero traffic',()=>{
  const {rows,report}=clean([null,{...row,date:'2026-02-30'},{...row,service:' '},
    {...row,errors:-1},{...row,requests:'100'},{...row,requests:0,errors:0}])
  assert.equal(report.invalid,5)
  assert.equal(rows[0].requests,0)
})
