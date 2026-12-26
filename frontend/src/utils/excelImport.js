import * as XLSX from 'xlsx';

const NAME_EXACT = new Set([
  'name',
  'client name',
  'client',
  'full name',
  'customer name',
  'customer',
  'contact name',
  'first name',
  'party name',
  'lead name',
  'person',
  'user name',
  'username',
]);

const PHONE_EXACT = new Set([
  'phone',
  'mobile',
  'mobile number',
  'mobile no',
  'phone number',
  'phone no',
  'whatsapp',
  'whatsapp number',
  'whatsapp no',
  'contact',
  'contact number',
  'contact no',
  'mob',
  'mob no',
  'tel',
  'telephone',
  'number',
  'cell',
  'ph',
  'ph no',
]);

const EMAIL_EXACT = new Set([
  'email',
  'e mail',
  'email address',
  'email id',
  'mail',
  'mail id',
]);

const OTHER_HEADER_WORDS = new Set(['status', 'notes', 'note', 'company', 'city', 'address', 'sr', 'sr no', 's no', 'id']);

export function normalizeHeader(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[*.:_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function colLetter(index) {
  let n = index;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function looksLikePhone(val) {
  const str = String(val ?? '').trim();
  if (!str) return false;
  const digits = str.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return false;
  const nonPhoneChars = str.replace(/[\d+\-\s().]/g, '');
  return nonPhoneChars.length === 0;
}

function looksLikeEmail(val) {
  const str = String(val ?? '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);
}

function scoreHeaderRow(row) {
  let score = 0;
  let hasNameOrPhone = false;
  for (const cell of row) {
    const norm = normalizeHeader(cell);
    if (!norm || looksLikePhone(cell) || looksLikeEmail(cell)) continue;
    if (NAME_EXACT.has(norm) || PHONE_EXACT.has(norm)) {
      score += 2;
      hasNameOrPhone = true;
    } else if (EMAIL_EXACT.has(norm) || OTHER_HEADER_WORDS.has(norm)) {
      score += 1;
    } else if (
      norm.includes('name') ||
      norm.includes('mobile') ||
      norm.includes('phone') ||
      norm.includes('whatsapp') ||
      norm.includes('contact')
    ) {
      score += 1;
      hasNameOrPhone = true;
    }
  }
  return { score, hasNameOrPhone };
}

function findColumnByHeader(headers, exactSet, keywords) {
  for (let i = 0; i < headers.length; i++) {
    if (exactSet.has(normalizeHeader(headers[i]))) return i;
  }
  for (let i = 0; i < headers.length; i++) {
    const norm = normalizeHeader(headers[i]);
    if (keywords.some((kw) => norm.includes(kw))) return i;
  }
  return -1;
}

export function parseClientSheet(buffer) {
  const workbook = XLSX.read(buffer, { type: 'array' });

  let nonEmptyEntries = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false });
    const filtered = grid
      .map((row, idx) => ({ row: row.map((c) => String(c ?? '').trim()), excelRow: idx + 1 }))
      .filter(({ row }) => row.some((cell) => cell !== ''));
    if (filtered.length > 0) {
      nonEmptyEntries = filtered;
      break;
    }
  }

  if (nonEmptyEntries.length === 0) {
    return {
      headers: [],
      dataRows: [],
      hasHeader: false,
      headerRowNumber: 1,
      detected: { nameCol: -1, phoneCol: -1, emailCol: -1 },
    };
  }

  // Scan top 15 non-empty rows to locate the header row (handles title/banner rows above headers)
  let bestIdx = -1;
  let bestScore = 0;
  const scanLimit = Math.min(15, nonEmptyEntries.length);
  for (let i = 0; i < scanLimit; i++) {
    const { score, hasNameOrPhone } = scoreHeaderRow(nonEmptyEntries[i].row);
    if (hasNameOrPhone && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const hasHeader = bestIdx !== -1 && bestScore >= 2;
  const headerRowNumber = hasHeader ? nonEmptyEntries[bestIdx].excelRow : 1;
  const dataEntries = hasHeader ? nonEmptyEntries.slice(bestIdx + 1) : nonEmptyEntries;
  const dataRows = dataEntries.map((e) => e.row);

  const maxCols = Math.max(
    hasHeader ? nonEmptyEntries[bestIdx].row.length : 0,
    ...dataRows.slice(0, 20).map((r) => r.length),
    1
  );

  const headers = Array.from({ length: maxCols }, (_, i) => {
    if (hasHeader) {
      const h = nonEmptyEntries[bestIdx].row[i];
      return h || `Column ${colLetter(i)}`;
    }
    return `Column ${colLetter(i)}`;
  });

  let nameCol = hasHeader
    ? findColumnByHeader(headers, NAME_EXACT, ['name', 'client', 'customer', 'person'])
    : -1;
  let phoneCol = hasHeader
    ? findColumnByHeader(headers, PHONE_EXACT, ['mobile', 'phone', 'whatsapp', 'contact', 'mob', 'tel'])
    : -1;
  let emailCol = hasHeader
    ? findColumnByHeader(headers, EMAIL_EXACT, ['email', 'mail'])
    : -1;

  // Fallback heuristics from sample data rows when headers are missing or unrecognized
  const sampleRows = dataRows.slice(0, 15);
  if (phoneCol === -1 && sampleRows.length > 0) {
    let bestPhoneCount = 0;
    for (let c = 0; c < maxCols; c++) {
      const count = sampleRows.filter((r) => looksLikePhone(r[c])).length;
      if (count > bestPhoneCount) {
        bestPhoneCount = count;
        phoneCol = c;
      }
    }
  }

  if (emailCol === -1 && sampleRows.length > 0) {
    let bestEmailCount = 0;
    for (let c = 0; c < maxCols; c++) {
      if (c === phoneCol) continue;
      const count = sampleRows.filter((r) => looksLikeEmail(r[c])).length;
      if (count > bestEmailCount) {
        bestEmailCount = count;
        emailCol = c;
      }
    }
  }

  if (nameCol === -1 && sampleRows.length > 0) {
    let bestTextCount = 0;
    for (let c = 0; c < maxCols; c++) {
      if (c === phoneCol || c === emailCol) continue;
      const count = sampleRows.filter((r) => {
        const val = String(r[c] ?? '').trim();
        return val !== '' && !looksLikePhone(val) && !looksLikeEmail(val) && !/^\d+$/.test(val);
      }).length;
      if (count > bestTextCount) {
        bestTextCount = count;
        nameCol = c;
      }
    }
  }

  return {
    headers,
    dataRows,
    hasHeader,
    headerRowNumber,
    detected: { nameCol, phoneCol, emailCol },
  };
}
