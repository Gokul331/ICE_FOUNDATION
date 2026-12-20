import writeXlsxFile from 'write-excel-file/browser';

// Neutralize spreadsheet formula injection and coerce to safe text
const safeText = (value) => {
  if (value === null || value === undefined || value === '') return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return str;
};

const formatDateIN = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const headerCell = (label) => ({
  type: String,
  value: label,
  fontWeight: 'bold',
  color: '#FFFFFF',
  backgroundColor: '#081B2F',
  alignVertical: 'center',
  wrap: true,
});

const sectionCell = (label) => ({
  type: String,
  value: label,
  fontWeight: 'bold',
  color: '#081B2F',
  backgroundColor: '#F0B429',
  alignVertical: 'center',
});

const textCell = (value, opts = {}) => ({
  type: String,
  value: safeText(value),
  alignVertical: 'center',
  wrap: Boolean(opts.wrap),
  ...(opts.bold ? { fontWeight: 'bold' } : {}),
  ...(opts.bg ? { backgroundColor: opts.bg } : {}),
});

const safeFilePart = (raw, fallback) => {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .slice(0, 60);
  return cleaned || fallback;
};

const todayStamp = () => new Date().toISOString().slice(0, 10);

const APPLICATION_COLUMNS = [
  { key: 'application_id', label: 'Application ID', width: 22 },
  { key: 'created_at', label: 'Submitted Date', width: 16, format: formatDateIN },
  { key: 'status', label: 'Status', width: 12, fallback: 'new' },
  { key: 'first_name', label: 'First Name', width: 18 },
  { key: 'last_name', label: 'Last Name', width: 18 },
  { key: 'gender', label: 'Gender', width: 12 },
  { key: 'date_of_birth', label: 'Date of Birth', width: 14 },
  { key: 'mobile_number', label: 'Mobile Number', width: 15 },
  { key: 'email_id', label: 'Email ID', width: 26 },
  { key: 'community', label: 'Community', width: 12 },
  { key: 'blood_group', label: 'Blood Group', width: 12 },
  { key: 'father_name', label: 'Father Name', width: 20 },
  { key: 'father_mobile', label: 'Father Mobile', width: 15 },
  { key: 'mother_name', label: 'Mother Name', width: 20 },
  { key: 'mother_mobile', label: 'Mother Mobile', width: 15 },
  { key: 'address_line1', label: 'Address Line 1', width: 26 },
  { key: 'address_line2', label: 'Address Line 2', width: 24 },
  { key: 'city', label: 'City / District', width: 18 },
  { key: 'pincode', label: 'Pincode', width: 12 },
  { key: 'tenth_marks_percentage', label: '10th %', width: 10 },
  { key: 'twelfth_marks_percentage', label: '12th %', width: 10 },
  { key: 'diploma_marks_percentage', label: 'Diploma %', width: 12 },
  { key: 'ug_marks_percentage', label: 'UG %', width: 10 },
  { key: 'college_name', label: 'College Name', width: 36 },
  { key: 'college_city', label: 'College District', width: 18 },
  { key: 'course_name', label: 'Course Name', width: 32 },
  { key: 'selected_category', label: 'Category', width: 20 },
  { key: 'selected_degree_type', label: 'Degree Type', width: 18 },
  { key: 'reference_name', label: 'Reference Name', width: 18 },
  { key: 'staff_notes', label: 'Staff Notes', width: 30 },
];

/**
 * Automatically downloads a single formatted Excel (.xlsx) receipt for a newly
 * submitted student application. Excludes sensitive fields like aadhar_number.
 */
export async function downloadApplicationExcel(record) {
  const safe = { ...(record || {}) };
  delete safe.aadhar_number;
  const appId = safe.application_id || `APP-${todayStamp()}`;

  const rows = [
    [headerCell('Field'), headerCell('Details')],
    [sectionCell('Application Summary'), sectionCell(appId)],
    [textCell('Application ID', { bold: true }), textCell(appId)],
    [textCell('Submitted Date', { bold: true }), textCell(formatDateIN(safe.created_at || new Date().toISOString()))],
    [textCell('Status', { bold: true }), textCell(safe.status || 'new')],
    [sectionCell('College & Course Choice'), sectionCell('')],
    [textCell('College Name', { bold: true }), textCell(safe.college_name, { wrap: true })],
    [textCell('District / City', { bold: true }), textCell(safe.college_city)],
    [textCell('Course Name', { bold: true }), textCell(safe.course_name, { wrap: true })],
    [textCell('Category', { bold: true }), textCell(safe.selected_category)],
    [textCell('Degree Type', { bold: true }), textCell(safe.selected_degree_type)],
    [sectionCell('Student Bio-Data'), sectionCell('')],
    [textCell('First Name', { bold: true }), textCell(safe.first_name)],
    [textCell('Last Name', { bold: true }), textCell(safe.last_name)],
    [textCell('Gender', { bold: true }), textCell(safe.gender)],
    [textCell('Date of Birth', { bold: true }), textCell(safe.date_of_birth)],
    [textCell('Mobile Number', { bold: true }), textCell(safe.mobile_number)],
    [textCell('Email ID', { bold: true }), textCell(safe.email_id)],
    [textCell('Community', { bold: true }), textCell(safe.community)],
    [textCell('Blood Group', { bold: true }), textCell(safe.blood_group)],
    [sectionCell('Parents & Address'), sectionCell('')],
    [textCell('Father Name', { bold: true }), textCell(safe.father_name)],
    [textCell('Father Mobile', { bold: true }), textCell(safe.father_mobile)],
    [textCell('Mother Name', { bold: true }), textCell(safe.mother_name)],
    [textCell('Mother Mobile', { bold: true }), textCell(safe.mother_mobile)],
    [textCell('Address Line 1', { bold: true }), textCell(safe.address_line1, { wrap: true })],
    [textCell('Address Line 2', { bold: true }), textCell(safe.address_line2, { wrap: true })],
    [textCell('City / District', { bold: true }), textCell(safe.city)],
    [textCell('Pincode', { bold: true }), textCell(safe.pincode)],
    [sectionCell('Academic Details'), sectionCell('')],
    [textCell('10th Percentage', { bold: true }), textCell(safe.tenth_marks_percentage)],
    [textCell('12th Percentage', { bold: true }), textCell(safe.twelfth_marks_percentage)],
    [textCell('Diploma Percentage', { bold: true }), textCell(safe.diploma_marks_percentage)],
    [textCell('UG Percentage', { bold: true }), textCell(safe.ug_marks_percentage)],
    [textCell('Reference Name', { bold: true }), textCell(safe.reference_name)],
  ];

  const fileName = `LevelUp_Application_${safeFilePart(appId, todayStamp())}.xlsx`;
  await writeXlsxFile(rows, {
    sheet: 'Application',
    columns: [{ width: 26 }, { width: 48 }],
  }).toFile(fileName);
  return fileName;
}

/**
 * Automatically downloads a formatted Excel (.xlsx) receipt for a newly
 * submitted contact enquiry.
 */
export async function downloadContactExcel(record) {
  const safe = record || {};
  const refId = safe.reference_id || `MSG-${todayStamp()}`;

  const rows = [
    [headerCell('Field'), headerCell('Details')],
    [sectionCell('Contact Enquiry Summary'), sectionCell(refId)],
    [textCell('Reference ID', { bold: true }), textCell(refId)],
    [textCell('Submitted Date', { bold: true }), textCell(formatDateIN(safe.created_at || new Date().toISOString()))],
    [textCell('Full Name', { bold: true }), textCell(safe.name || safe.full_name)],
    [textCell('Phone Number', { bold: true }), textCell(safe.phone)],
    [textCell('Email Address', { bold: true }), textCell(safe.email)],
    [textCell('Subject', { bold: true }), textCell(safe.subject, { wrap: true })],
    [textCell('Message', { bold: true }), textCell(safe.message, { wrap: true })],
  ];

  const fileName = `LevelUp_Enquiry_${safeFilePart(refId, todayStamp())}.xlsx`;
  await writeXlsxFile(rows, {
    sheet: 'Enquiry',
    columns: [{ width: 24 }, { width: 54 }],
  }).toFile(fileName);
  return fileName;
}

/**
 * Exports all (or filtered) student applications into a styled Excel (.xlsx)
 * workbook. Never includes aadhar_number.
 */
export async function downloadApplicationsWorkbook(records, filePrefix = 'LevelUp_Applications') {
  const list = Array.isArray(records) ? records : [];
  const headerRow = APPLICATION_COLUMNS.map((col) => headerCell(col.label));
  const dataRows = list.map((row, idx) => {
    const bg = idx % 2 === 1 ? '#F6F8FB' : undefined;
    return APPLICATION_COLUMNS.map((col) => {
      if (col.key === 'aadhar_number') return textCell('', { bg });
      const raw = row?.[col.key];
      const val = col.format ? col.format(raw) : (raw ?? col.fallback ?? '');
      return textCell(val, { bg });
    });
  });

  const fileName = `${safeFilePart(filePrefix, 'LevelUp_Applications')}_${todayStamp()}.xlsx`;
  await writeXlsxFile([headerRow, ...dataRows], {
    sheet: 'Applications',
    columns: APPLICATION_COLUMNS.map((col) => ({ width: col.width })),
  }).toFile(fileName);
  return fileName;
}

/**
 * Exports the colleges directory metadata into a styled Excel (.xlsx) workbook.
 */
export async function downloadCollegesWorkbook(records, filePrefix = 'LevelUp_Colleges') {
  const list = Array.isArray(records) ? records : [];
  const cols = [
    { key: 'id', label: 'College ID', width: 14 },
    { key: 'name', label: 'College Name', width: 42 },
    { key: 'district', label: 'District', width: 20 },
    { key: 'institution_type', label: 'Institution Type', width: 22 },
    { key: 'is_featured', label: 'Featured', width: 12, format: (v) => (v ? 'Yes' : 'No') },
    { key: 'is_active', label: 'Active', width: 10, format: (v) => (v === false ? 'No' : 'Yes') },
    { key: 'fees_range', label: 'Fees Range', width: 26 },
  ];

  const headerRow = cols.map((c) => headerCell(c.label));
  const dataRows = list.map((row, idx) => {
    const bg = idx % 2 === 1 ? '#F6F8FB' : undefined;
    return cols.map((col) => {
      const raw = row?.[col.key];
      const val = col.format ? col.format(raw) : (raw ?? '');
      return textCell(val, { bg });
    });
  });

  const fileName = `${safeFilePart(filePrefix, 'LevelUp_Colleges')}_${todayStamp()}.xlsx`;
  await writeXlsxFile([headerRow, ...dataRows], {
    sheet: 'Colleges',
    columns: cols.map((c) => ({ width: c.width })),
  }).toFile(fileName);
  return fileName;
}
