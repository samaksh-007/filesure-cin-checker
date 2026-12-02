export const MAX_IDS = 500;

const states = Object.freeze({
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh',
  AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh', CG: 'Chhattisgarh', CT: 'Chhattisgarh',
  DD: 'Daman and Diu', DL: 'Delhi', DN: 'Dadra and Nagar Haveli',
  GA: 'Goa', GJ: 'Gujarat', HP: 'Himachal Pradesh', HR: 'Haryana',
  JH: 'Jharkhand', JK: 'Jammu and Kashmir', KA: 'Karnataka', KL: 'Kerala',
  LA: 'Ladakh', LD: 'Lakshadweep', MH: 'Maharashtra', ML: 'Meghalaya',
  MN: 'Manipur', MP: 'Madhya Pradesh', MZ: 'Mizoram', NL: 'Nagaland',
  OD: 'Odisha', OR: 'Odisha', PB: 'Punjab', PY: 'Puducherry', RJ: 'Rajasthan',
  SK: 'Sikkim', TG: 'Telangana', TS: 'Telangana', TN: 'Tamil Nadu',
  TR: 'Tripura', UK: 'Uttarakhand', UP: 'Uttar Pradesh', UR: 'Uttarakhand',
  WB: 'West Bengal',
});

const companyTypes = Object.freeze({
  PLC: 'Public limited company',
  PTC: 'Private limited company',
  OPC: 'One Person Company',
  GOI: 'Central government company',
  SGC: 'State government company',
  FLC: 'Foreign public limited company incorporated in India',
  FTC: 'Foreign private limited company incorporated in India',
  ULL: 'Public unlimited company',
  ULT: 'Private unlimited company',
  GAP: 'Public company limited by guarantee or association',
  GAT: 'Private company limited by guarantee or association',
  NPL: 'Not-for-profit company (Section 8 or former Section 25)',
});

export function linesOf(text) {
  return text.split(/\r\n|\r|\n/).flatMap((raw, index) => {
    const value = raw.trim();
    return value ? [{ line: index + 1, value }] : [];
  });
}

function decodeLlp(id, result) {
  const errors = [];
  if (id.length !== 8) errors.push('An LLPIN needs 8 characters, including the hyphen.');
  if (/^[A-Z]{3}[\u2010-\u2015\u2212][0-9]{4}$/.test(id)) {
    errors.push('Replace the dash after the three letters with a regular hyphen (-).');
    return { ...result, kind: 'LLP', valid: false, errors, listing: null, state: null, year: null, type: null };
  }
  // Split on the hyphen when present so an extra prefix/suffix character gets its own message.
  const parts = id.split('-');
  const prefix = parts[0];
  const sequence = parts[1];
  if (parts.length === 1 && /^[A-Z]{3}[0-9]{4}$/.test(id)) {
    errors.push('Insert a hyphen after the first three letters.');
  } else {
    if (parts.length !== 2 || id[3] !== '-') {
      errors.push('Place a single hyphen after the first three letters.');
    }
    if (!/^[A-Z]{3}$/.test(prefix)) errors.push('The prefix must be three letters (A–Z).');
    if (parts.length >= 2 && !/^[0-9]{4}$/.test(sequence)) {
      errors.push('The suffix after the hyphen must be four digits.');
    }
  }
  return {
    ...result, kind: 'LLP', valid: errors.length === 0, errors,
    listing: null, state: null, year: null, type: errors.length ? null : 'Limited Liability Partnership',
  };
}

function decodeCin(id, result, currentYear) {
  const errors = [];
  if (id.length !== 21) {
    errors.push('A CIN needs 21 characters. This entry has ' + id.length + '.');
  }
  if (/\s/.test(id)) errors.push('Remove spaces inside the identifier.');
  if (/[^A-Z0-9\s]/.test(id)) errors.push('A CIN uses only letters A–Z and digits 0–9.');
  const listingCode = id[0];
  const stateCode = id.slice(6, 8);
  const yearCode = id.slice(8, 12);
  const typeCode = id.slice(12, 15);
  const registrationCode = id.slice(15, 21);

  // Positions cannot be interpreted reliably once a character has been inserted or dropped.
  if (id.length === 21) {
    if (!['L', 'U'].includes(listingCode)) errors.push('Position 1 must be L (listed) or U (unlisted).');
    if (!/^[0-9]{5}$/.test(id.slice(1, 6))) errors.push('Positions 2–6 must be a five-digit industry code.');
    if (!/^[A-Z]{2}$/.test(stateCode)) {
      errors.push('Positions 7–8 must be a two-letter state or territory code.');
    } else if (!Object.hasOwn(states, stateCode)) {
      errors.push('State or territory code ' + stateCode + ' is unrecognized at positions 7–8.');
    }
    if (!/^[0-9]{4}$/.test(yearCode) || Number(yearCode) === 0) {
      errors.push('Positions 9–12 must contain a nonzero four-digit incorporation year.');
    } else if (Number(yearCode) > currentYear) {
      errors.push('Incorporation year ' + yearCode + ' is after ' + currentYear + '.');
    }
    if (!/^[A-Z]{3}$/.test(typeCode)) {
      errors.push('Positions 13–15 must be a three-letter company type code.');
    } else if (!Object.hasOwn(companyTypes, typeCode)) {
      errors.push('Company type code ' + typeCode + ' is unrecognized at positions 13–15.');
    }
    if (!/^[0-9]{6}$/.test(registrationCode)) errors.push('Positions 16–21 must be a six-digit registration number.');
  }
  const valid = errors.length === 0;
  return {
    ...result, kind: 'Company', valid, errors,
    listing: valid ? (listingCode === 'L' ? 'Listed' : 'Unlisted') : null,
    state: valid ? states[stateCode] : null,
    year: valid ? yearCode : null,
    type: valid ? companyTypes[typeCode] : null,
  };
}

export function checkId(entry, currentYear = new Date().getFullYear()) {
  // Uppercasing ASCII only avoids accepting lookalike Unicode characters after conversion.
  const text = entry.value.replace(/[a-z]/g, letter => letter.toUpperCase());
  const isLlp = text.length < 15 && (
    /[-\u2010-\u2015\u2212]/.test(text) || /^[A-Z]{3}[0-9]/.test(text) || /^[A-Z]{3}$/.test(text)
  );
  const result = { ...entry, normalized: text };
  if (isLlp) return decodeLlp(text, result);
  if (text.length >= 15 || /^[LU][0-9]{3}/.test(text)) return decodeCin(text, result, currentYear);
  return {
    ...result, kind: null, valid: false, listing: null, state: null, year: null, type: null,
    errors: ['Use a 21-character CIN or an LLPIN with three letters, a hyphen, and four digits (AAA-1234).'],
  };
}

export function checkBatch(text, currentYear) {
  const entries = linesOf(text);
  return {
    count: entries.length,
    overLimit: entries.length > MAX_IDS,
    rows: entries.length > MAX_IDS ? [] : entries.map(entry => checkId(entry, currentYear)),
  };
}

function csvCell(value) {
  const raw = String(value ?? '');
  // Invalid pasted values may start with a spreadsheet formula operator.
  const safe = /^[\s]*[=+\-@]|^[\t\r]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function resultsCsv(rows) {
  const headers = ['Line', 'Input', 'Identifier', 'Status', 'Entity', 'Listing', 'State / UT', 'Incorporated', 'Company type', 'Issues'];
  const records = rows.map(row => [
    row.line, row.value, row.normalized, row.valid ? 'Valid format' : 'Needs correction',
    row.kind, row.listing, row.state, row.year, row.type, row.errors.join(' | '),
  ]);
  return [headers, ...records].map(values => values.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
