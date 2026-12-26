const SHORTLIST_KEY = 'levelup_college_shortlist';
export const MAX_COMPARE_COLLEGES = 3;

export const readShortlistIds = () => {
  try {
    const raw = localStorage.getItem(SHORTLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
};

export const writeShortlistIds = (ids) => {
  try {
    const clean = Array.from(new Set(ids.map(String).filter(Boolean)));
    localStorage.setItem(SHORTLIST_KEY, JSON.stringify(clean));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('levelup-shortlist-changed'));
    }
    return clean;
  } catch {
    return [];
  }
};

export const toggleShortlistId = (collegeId) => {
  const key = String(collegeId ?? '').trim();
  if (!key) return readShortlistIds();
  const current = readShortlistIds();
  const next = current.includes(key)
    ? current.filter((id) => id !== key)
    : [...current, key];
  return writeShortlistIds(next);
};

export const getDegreeDuration = (degreeType, courseName = '') => {
  const dt = String(degreeType ?? '').toLowerCase();
  const name = String(courseName ?? '').toLowerCase();
  if (dt === 'integrated') return '5 Years';
  if (dt === 'diploma') return '3 Years';
  if (dt === 'pg_diploma' || dt === 'post_diploma') return '1–2 Years';
  if (dt === 'pg_certificate') return '1 Year';
  if (dt === 'pg') return /\bmca\b|\bmba\b|\bm\.?e\b|\bm\.?tech\b/.test(name) ? '2 Years' : '2 Years';
  if (dt === 'ug') {
    if (/\bb\.?arch\b/.test(name)) return '5 Years';
    if (/\bb\.?e\b|\bb\.?tech\b|engineering/.test(name)) return '4 Years';
    if (/\bb\.?sc\b|\bb\.?com\b|\bbba\b|\bbca\b|\bb\.?a\b/.test(name)) return '3 Years';
    return '3–4 Years';
  }
  return 'Full Time';
};

export const safeHttpUrl = (raw) => {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  try {
    const candidate = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    const u = new URL(candidate);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
};

const PRESERVED_ACRONYMS = new Map([
  ['ai', 'AI'],
  ['ml', 'ML'],
  ['dl', 'DL'],
  ['ds', 'DS'],
  ['cs', 'CS'],
  ['cse', 'CSE'],
  ['ece', 'ECE'],
  ['eee', 'EEE'],
  ['it', 'IT'],
  ['iot', 'IoT'],
  ['vlsi', 'VLSI'],
  ['cad', 'CAD'],
  ['cam', 'CAM'],
  ['dbms', 'DBMS'],
  ['ui', 'UI'],
  ['ux', 'UX'],
  ['ar', 'AR'],
  ['vr', 'VR'],
  ['ev', 'EV'],
  ['mba', 'MBA'],
  ['mca', 'MCA'],
  ['bba', 'BBA'],
  ['bca', 'BCA'],
  ['btech', 'B.Tech'],
  ['mtech', 'M.Tech'],
  ['barch', 'B.Arch'],
  ['march', 'M.Arch'],
  ['bpharm', 'B.Pharm'],
  ['mpharm', 'M.Pharm'],
  ['bsc', 'B.Sc'],
  ['msc', 'M.Sc'],
  ['bcom', 'B.Com'],
  ['mcom', 'M.Com'],
  ['pg', 'PG'],
  ['ug', 'UG'],
  ['phd', 'PhD'],
  ['ii', 'II'],
  ['iii', 'III'],
  ['iv', 'IV'],
  ['hvac', 'HVAC'],
  ['cnc', 'CNC'],
  ['sap', 'SAP'],
  ['hr', 'HR'],
  ['gis', 'GIS'],
  ['bpo', 'BPO'],
  ['dme', 'DME'],
  ['dce', 'DCE'],
  ['deee', 'DEEE'],
  ['dece', 'DECE'],
  ['r&d', 'R&D'],
  ['aiml', 'AI & ML'],
]);

const LOWERCASE_WORDS = new Set(['and', 'of', 'in', 'for', 'with', 'to', 'by', 'on', 'at', 'the']);

export const formatCourseTitle = (raw) => {
  const text = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!text) return '';
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (!letters) return text;
  const upperCount = (letters.match(/[A-Z]/g) || []).length;
  // Only transform strings that are predominantly uppercase so curated mixed-case names stay intact.
  if (upperCount / letters.length < 0.7) return text;

  const words = text.split(' ');
  return words
    .map((word, idx) => {
      const match = word.match(/^([([{"']*)([A-Za-z0-9.&/-]+)([)\]}"',.:;]*)$/);
      if (!match) return word;
      const [, lead, core, trail] = match;
      const lower = core.toLowerCase();
      const compact = lower.replace(/\./g, '');

      if (PRESERVED_ACRONYMS.has(lower)) {
        return `${lead}${PRESERVED_ACRONYMS.get(lower)}${trail}`;
      }
      if (PRESERVED_ACRONYMS.has(compact) && core.includes('.')) {
        return `${lead}${PRESERVED_ACRONYMS.get(compact)}${trail}`;
      }
      if (idx > 0 && LOWERCASE_WORDS.has(lower)) {
        return `${lead}${lower}${trail}`;
      }
      if (core.includes('/') || core.includes('-')) {
        const parts = core.split(/([/-])/).map((part) => {
          if (part === '/' || part === '-') return part;
          const pLow = part.toLowerCase();
          if (PRESERVED_ACRONYMS.has(pLow)) return PRESERVED_ACRONYMS.get(pLow);
          return pLow.charAt(0).toUpperCase() + pLow.slice(1);
        });
        return `${lead}${parts.join('')}${trail}`;
      }
      if (/^[a-z]\.[a-z]\.?$/i.test(core)) {
        return `${lead}${core.toUpperCase()}${trail}`;
      }
      return `${lead}${lower.charAt(0).toUpperCase() + lower.slice(1)}${trail}`;
    })
    .join(' ');
};

export const getDegreeBadgeClass = (degreeType) => {
  const dt = String(degreeType ?? '').toLowerCase();
  if (dt === 'pg') return 'bg-[#0e3447]/10 text-[#0e3447]';
  if (dt === 'diploma' || dt === 'post_diploma' || dt === 'pg_diploma') {
    return 'bg-emerald-50 text-emerald-700';
  }
  if (dt === 'integrated' || dt === 'phd') return 'bg-violet-50 text-violet-700';
  if (dt === 'pg_certificate') return 'bg-amber-50 text-amber-800';
  return 'bg-[#eef3ff] text-[#2459dc]';
};

export const isDefaultShift = (shift) => {
  const s = String(shift ?? '').trim().toLowerCase();
  if (!s) return true;
  return /^(1st|first|day|general)(\s+shift)?$/.test(s);
};

export const isDefaultAvailability = (availability) => {
  const a = String(availability ?? '').trim().toLowerCase();
  if (!a) return true;
  return /^(full\s*-?\s*time|regular)$/.test(a);
};

const MONOGRAM_STOP_WORDS = new Set(['of', 'and', 'for', 'the', 'in', 'at', 'by', '&', 'shri', 'sri']);

export const getCollegeMonogram = (name = '', shortName = '') => {
  const short = String(shortName ?? '').trim().replace(/[^A-Za-z0-9]/g, '');
  if (short.length >= 2 && short.length <= 4) return short.toUpperCase();
  const words = String(name ?? '')
    .trim()
    .split(/[\s,.-]+/)
    .filter((w) => w && !MONOGRAM_STOP_WORDS.has(w.toLowerCase()));
  const letters = (words.length ? words : String(name ?? '').trim().split(/\s+/))
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return letters || 'CL';
};

export const getInstitutionTheme = (institutionType = '', isFeatured = false) => {
  const t = String(institutionType ?? '').toLowerCase();
  const isGovt =
    t.includes('government') ||
    t.includes('govt') ||
    t.includes('central') ||
    t.includes('university') ||
    t.includes('autonomous');
  const isAided = t.includes('aided') && !isGovt;

  if (isGovt) {
    return {
      key: 'govt',
      bar: isFeatured ? 'bg-amber-400' : 'bg-[#0e3447]',
      crest: 'bg-[#0e3447] text-amber-300 border-amber-300/40',
      chip: 'bg-[#0e3447]/10 text-[#0e3447]',
      heroAccent: 'from-[#081b2f] via-[#0e3447] to-[#123f56]',
    };
  }
  if (isAided) {
    return {
      key: 'aided',
      bar: isFeatured ? 'bg-amber-400' : 'bg-[#2459dc]',
      crest: 'bg-[#2459dc] text-white border-[#93b4ff]/50',
      chip: 'bg-[#eef3ff] text-[#2459dc]',
      heroAccent: 'from-[#081b2f] via-[#13356c] to-[#1d46a8]',
    };
  }
  return {
    key: 'private',
    bar: isFeatured ? 'bg-amber-400' : 'bg-slate-700',
    crest: 'bg-slate-800 text-amber-300 border-slate-600/40',
    chip: 'bg-slate-100 text-slate-700',
    heroAccent: 'from-[#081b2f] via-[#0f2b42] to-[#163f5b]',
  };
};

export const getCourseStreamMeta = (courseName = '', categoryName = '') => {
  const text = `${courseName} ${categoryName}`.toLowerCase();
  if (
    /computer|software|data\s*science|artificial|machine\s*learning|\bai\b|\bml\b|cyber|cloud|information\s*tech|\bit\b|\bbca\b|\bmca\b|network|web|blockchain/.test(
      text
    )
  ) {
    return { key: 'computing', box: 'bg-blue-50 text-[#2459dc] border-blue-200/70' };
  }
  if (/electrical|\beee\b|power\s*system|high\s*voltage/.test(text)) {
    return { key: 'electrical', box: 'bg-amber-50 text-amber-700 border-amber-200/80' };
  }
  if (/electronic|\bece\b|communication|vlsi|embedded|instrument|robotics|mechatronic|iot/.test(text)) {
    return { key: 'electronics', box: 'bg-indigo-50 text-indigo-700 border-indigo-200/70' };
  }
  if (/civil|structural|architect|construction|survey|transport|geo/.test(text)) {
    return { key: 'civil', box: 'bg-orange-50 text-orange-700 border-orange-200/70' };
  }
  if (/mechanical|automobile|aerospace|aeronautical|production|manufactur|industrial|metallurg|marine|textile/.test(text)) {
    return { key: 'mechanical', box: 'bg-slate-100 text-[#0e3447] border-slate-200' };
  }
  if (/pharmac|medical|nursing|health|biomedical|bio\s*tech|biotech|physio|dental|clinical/.test(text)) {
    return { key: 'health', box: 'bg-rose-50 text-rose-700 border-rose-200/70' };
  }
  if (/mba|bba|management|commerce|business|finance|account|marketing|banking|logistic|hotel|hospitality/.test(text)) {
    return { key: 'management', box: 'bg-teal-50 text-teal-700 border-teal-200/70' };
  }
  if (/science|chem|physic|math|agri|food|forest|biolog|botany|zoolog|microbio|environment/.test(text)) {
    return { key: 'science', box: 'bg-emerald-50 text-emerald-700 border-emerald-200/70' };
  }
  return { key: 'general', box: 'bg-[#eef3ff] text-[#0e3447] border-blue-200/60' };
};


