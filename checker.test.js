import assert from 'node:assert/strict';
import test from 'node:test';
import { checkBatch, checkId, resultsCsv } from './checker.js';

const check = value => checkId({ line: 1, value }, 2026);
const listed = 'L17110MH1973PLC019786';
const unlisted = 'U62013MH2023PTC411571';

test('listed and unlisted CINs decode with leading registration zeros intact', () => {
  assert.deepEqual(check(listed), {
    line: 1, value: listed, normalized: listed, kind: 'Company', valid: true, errors: [],
    listing: 'Listed', state: 'Maharashtra', year: '1973', type: 'Public limited company',
  });
  assert.equal(check(unlisted).listing, 'Unlisted');
  assert.equal(check(unlisted).type, 'Private limited company');
});

test('OPC and government codes are distinct company types', () => {
  assert.equal(check('U52322KA2014OPC077938').type, 'One Person Company');
  assert.equal(check('U74999RJ2004SGC019961').type, 'State government company');
  assert.equal(check('U74999DL2004GOI019961').type, 'Central government company');
});

test('supported current and legacy state aliases decode', () => {
  for (const [code, state] of [
    ['CT', 'Chhattisgarh'], ['CG', 'Chhattisgarh'], ['UR', 'Uttarakhand'], ['UK', 'Uttarakhand'],
    ['OR', 'Odisha'], ['OD', 'Odisha'], ['TG', 'Telangana'], ['TS', 'Telangana'],
  ]) {
    assert.equal(check('U62013' + code + '2023PTC411571').state, state);
  }
});

test('an LLPIN contains no state, listing, or year', () => {
  const row = check('aaa-0005');
  assert.equal(row.normalized, 'AAA-0005');
  assert.equal(row.kind, 'LLP');
  assert.equal(row.valid, true);
  assert.equal(row.listing, null);
  assert.equal(row.state, null);
  assert.equal(row.year, null);
  assert.equal(row.type, 'Limited Liability Partnership');
});

test('malformed LLPINs point to the issue', () => {
  assert.match(check('AAA1234').errors.join(' '), /Insert a hyphen/);
  assert.match(check('AAA–1234').errors.join(' '), /regular hyphen/);
  assert.match(check('A1A-1234').errors.join(' '), /prefix must be three/);
  assert.match(check('AAA-12X4').errors.join(' '), /suffix.*four digits/);
  assert.equal(check('AA-1234').valid, false);
});

test('a CIN reports independent position errors together', () => {
  const result = check('X62013ZZ2099XYZ12X456');
  assert.equal(result.valid, false);
  assert.equal(result.errors.length, 5);
  assert.match(result.errors.join(' '), /Position 1.*code ZZ.*after 2026.*code XYZ.*registration number/);
  assert.match(check('U62013MH0000PTC411571').errors[0], /nonzero/);
});

test('short, spaced, and Unicode-lookalike inputs are rejected', () => {
  assert.equal(check('APPLE').valid, false);
  assert.match(check(listed.slice(0, -1)).errors[0], /21 characters/);
  assert.match(check('L17110MH 973PLC019786').errors.join(' '), /Remove spaces/);
  assert.equal(check('ＡAA-1234').valid, false);
});

test('batch processing preserves physical lines, skips blanks and accepts exactly 500', () => {
  const batch = checkBatch('\uFEFF' + listed.toLowerCase() + '\r\n \r\n AAA-1234 \n', 2026);
  assert.equal(batch.count, 2);
  assert.deepEqual(batch.rows.map(row => row.line), [1, 3]);
  assert.equal(batch.rows[0].normalized, listed);
  assert.equal(checkBatch(' \n\n').count, 0);
  assert.equal(checkBatch(Array(500).fill(unlisted).join('\n')).rows.length, 500);
  const over = checkBatch(Array(501).fill(unlisted).join('\n'));
  assert.equal(over.overLimit, true);
  assert.equal(over.rows.length, 0);
});

test('CSV data is escaped, including possible spreadsheet formulas', () => {
  const data = resultsCsv([check('=2+"bad"'), check(listed)]);
  assert.ok(data.includes('"\x27=2+""bad"""'));
  assert.ok(data.includes(listed));
  assert.equal(data.split('\r\n').length, 4);
});
