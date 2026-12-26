import axios from "axios";
import { supabase, isSupabaseConfigured, supabaseHost } from "./supabase";

// Public AICTE-based college list. Only used as a FALLBACK when Supabase is not
// configured, is unreachable, or the colleges table is still empty.
export const TAMIL_NADU_COLLEGES_API_URL =
  "https://indian-colleges-list.vercel.app/api/institutions/states/Tamil%20Nadu";

// ==================== TAMIL NADU COLLEGES API NORMALIZATION & CACHE ====================

const CATEGORY_MAP = {
  "engineering and technology": { code: "engineering", name: "Engineering and Technology" },
  "computer applications": { code: "computer_applications", name: "Computer Applications" },
  management: { code: "management", name: "Management" },
  "ai & data science": { code: "ai_data_science", name: "AI & Data Science" },
  "applied arts and crafts": { code: "applied_arts_and_crafts", name: "Applied Arts and Crafts" },
  design: { code: "design", name: "Design" },
  "hotel management and catering": {
    code: "hotel_management_and_catering",
    name: "Hotel Management and Catering",
  },
  logistics: { code: "logistics", name: "Logistics" },
  planning: { code: "planning", name: "Planning" },
  "travel & tourism": { code: "travel_tourism", name: "Travel & Tourism" },
};

const LEVEL_MAP = {
  "under graduate": { code: "ug", name: "UG" },
  "post graduate": { code: "pg", name: "PG" },
  diploma: { code: "diploma", name: "Diploma" },
  "post diploma": { code: "post_diploma", name: "Post Diploma" },
  "post graduate diploma": { code: "pg_diploma", name: "PG Diploma" },
  "post graduate certificate": { code: "pg_certificate", name: "PG Certificate" },
  fellowship: { code: "fellowship", name: "Fellowship" },
  integrated: { code: "integrated", name: "Integrated" },
};

const STOP_WORDS = new Set(["of", "and", "for", "the", "in", "at", "to", "on", "with", "&", "-"]);

const cleanText = (value) => {
  if (!value || typeof value !== "string") return "";
  return value
    .replace(/Ã¢â‚¬â€œ/g, "–")
    .replace(/Ã¢â‚¬â€/g, "—")
    .replace(/Ã¢â‚¬â„¢/g, "’")
    .replace(/Ã¢â‚¬Ëœ/g, "‘")
    .replace(/Ã¢â‚¬Å“/g, "“")
    .replace(/Ã¢â‚¬Â/g, "”")
    .replace(/Ã¢â‚¬â€¢/g, "—")
    .replace(/Ã‚Â/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/,\s*$/, "")
    .trim();
};

const toTitleCase = (value) => {
  const cleaned = cleanText(value);
  if (!cleaned) return "";
  return cleaned
    .toLowerCase()
    .split(" ")
    .map((word, idx) => {
      if (idx > 0 && STOP_WORDS.has(word)) return word;
      if (word === "ai") return "AI";
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
};

const buildAcronym = (name, maxLen = 6) => {
  const cleaned = cleanText(name).replace(/[().,]/g, " ");
  if (!cleaned) return "INST";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, maxLen).toUpperCase();
  const initials = words
    .filter((w) => !STOP_WORDS.has(w.toLowerCase()))
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (initials || words.map((w) => w[0]).join("").toUpperCase()).slice(0, maxLen);
};

const normalizeCategory = (rawProgramme) => {
  const cleaned = cleanText(rawProgramme);
  if (!cleaned) return { code: "general", name: "General" };
  const mapped = CATEGORY_MAP[cleaned.toLowerCase()];
  if (mapped) return mapped;
  return {
    code: cleaned.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "general",
    name: toTitleCase(cleaned),
  };
};

const normalizeLevel = (rawLevel) => {
  const cleaned = cleanText(rawLevel);
  if (!cleaned) return { code: "ug", name: "UG" };
  const mapped = LEVEL_MAP[cleaned.toLowerCase()];
  if (mapped) return mapped;
  return {
    code: cleaned.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "other",
    name: toTitleCase(cleaned),
  };
};

const buildCourseCode = (courseName) => {
  const cleaned = cleanText(courseName);
  if (!cleaned) return "COURSE";
  if (/^[A-Za-z0-9.&/-]{2,8}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  return buildAcronym(cleaned, 6);
};

let institutionsCachePromise = null;

const transformInstitutionsPayload = (payload) => {
  const rawList = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload)
      ? payload
      : [];

  const colleges = [];
  const courses = [];
  const collegesById = new Map();
  const coursesById = new Map();
  const coursesByCollegeId = new Map();

  const safeHttpUrl = (raw) => {
    const val = cleanText(raw);
    if (!val) return "";
    try {
      const candidate = /^https?:\/\//i.test(val) ? val : `https://${val}`;
      const u = new URL(candidate);
      return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
    } catch {
      return "";
    }
  };

  rawList.forEach((item, idx) => {
    const aicteId = cleanText(item.aicte_id) || cleanText(item.other_id) || `tn-${idx + 1}`;
    const hasRealAicteId =
      item.has_real_aicte_id === false
        ? false
        : payload?.source !== "supabase" && /^\d-\d+$/.test(cleanText(item.aicte_id));
    const collegeName = cleanText(item.institute_name) || "Unnamed Institution";
    const address = cleanText(item.address);
    const district = toTitleCase(item.district) || "Tamil Nadu";
    const state = cleanText(item.state) || cleanText(payload?.state) || "Tamil Nadu";
    const university = cleanText(item.university);
    const institutionType = cleanText(item.institution_type) || "Institution";
    const isFeatured = Boolean(item.is_featured);
    const isPartner = Boolean(item.is_partner);
    const feesRange = cleanText(item.fees_range);
    const website = safeHttpUrl(item.website);
    const logoUrl = safeHttpUrl(item.logo_url);
    const notes = cleanText(item.notes);
    const womenRaw = cleanText(item.women).toUpperCase();
    const minorityRaw = cleanText(item.minority).toUpperCase();
    const pincodeMatch = address.match(/\b(\d{6})\b/);
    const locationPincode = pincodeMatch ? pincodeMatch[1] : "";
    const shortName = cleanText(item.short_name) || buildAcronym(collegeName, 6);

    const rawProgrammes = Array.isArray(item.programmes) ? item.programmes : [];
    const categoryCodes = [];
    const categoryNames = [];
    const seenCategories = new Set();
    const levelNames = new Set();
    let totalIntake = 0;

    const collegeCourses = [];

    rawProgrammes.forEach((prog, pIdx) => {
      const cat = normalizeCategory(prog.programme);
      const lvl = normalizeLevel(prog.level);
      const courseName = cleanText(prog.course) || cat.name;
      const courseCode = buildCourseCode(courseName);
      const intakeNum = parseInt(prog.intake, 10);
      if (!Number.isNaN(intakeNum)) {
        totalIntake += intakeNum;
      }

      if (!seenCategories.has(cat.code)) {
        seenCategories.add(cat.code);
        categoryCodes.push(cat.code);
        categoryNames.push(cat.name);
      }
      levelNames.add(lvl.name);

      const courseId = `${aicteId}__${pIdx}`;
      const normalizedCourse = {
        course_id: courseId,
        id: courseId,
        college: aicteId,
        college_details: {
          college_id: aicteId,
          college_name: collegeName,
          short_name: shortName,
          location_city: district,
          location_state: state,
          university,
          institution_type: institutionType,
          fees_range: feesRange,
          is_featured: isFeatured,
          is_partner: isPartner,
          logo_url: logoUrl,
        },
        category: cat.code,
        category_display: cat.name,
        programme: cleanText(prog.programme),
        degree_type: lvl.code,
        degree_type_display: lvl.name,
        level: cleanText(prog.level),
        course_code: courseCode,
        course_code_display: courseName,
        course_name: courseName,
        course_name_display: courseName,
        course_type: cleanText(prog.course_type),
        shift: cleanText(prog.shift),
        availability: cleanText(prog.availability) || "FULL TIME",
        intake: cleanText(String(prog.intake ?? "")),
        enrollment: cleanText(String(prog.enrollment ?? "")),
        placement: cleanText(String(prog.placement ?? "")),
        is_active: true,
      };

      courses.push(normalizedCourse);
      collegeCourses.push(normalizedCourse);
      coursesById.set(courseId, normalizedCourse);
    });

    const normalizedCollege = {
      college_id: aicteId,
      id: aicteId,
      aicte_id: aicteId,
      has_real_aicte_id: hasRealAicteId,
      other_id: cleanText(item.other_id),
      college_name: collegeName,
      short_name: shortName,
      location_city: district,
      location_state: state,
      location_pincode: locationPincode,
      address,
      university,
      university_affiliation: university,
      institution_type: institutionType,
      college_type: institutionType,
      is_featured: isFeatured,
      is_partner: isPartner,
      fees_range: feesRange,
      website,
      logo_url: logoUrl,
      notes,
      women: womenRaw,
      minority: minorityRaw,
      is_women: womenRaw === "Y",
      is_minority: minorityRaw === "Y",
      courses_offered: categoryCodes,
      courses_offered_display: categoryNames,
      levels_offered: Array.from(levelNames),
      courses_count: collegeCourses.length,
      total_intake: totalIntake,
      programmes: rawProgrammes,
      banner_image: null,
      college_images: [],
      campus_images: [],
      all_images: [],
      slug: aicteId,
    };

    colleges.push(normalizedCollege);
    collegesById.set(aicteId, normalizedCollege);
    coursesByCollegeId.set(aicteId, collegeCourses);
  });

  return {
    source: payload?.source || "api",
    state: payload?.state || "Tamil Nadu",
    colleges,
    courses,
    collegesById,
    coursesById,
    coursesByCollegeId,
  };
};

let useLocalFallback = !isSupabaseConfigured;

const isNetworkFetchFailure = (err) => {
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network error") ||
    msg.includes("load failed")
  );
};

const fetchFromSupabase = async () => {
  const { data, error } = await supabase.rpc("get_institutions", { p_state: "Tamil Nadu" });
  if (error) throw error;
  return { source: "supabase", state: "Tamil Nadu", data: Array.isArray(data) ? data : [] };
};

const ALLOWED_FALLBACK_DISTRICTS = new Set([
  "SALEM",
  "TIRUCHIRAPPALLI",
  "TRICHY",
  "TIRUPPUR",
  "TIRUPUR",
  "COIMBATORE",
  "DINDIGUL",
  "NAMAKKAL",
  "ERODE",
  "KARUR",
  "PERAMBALUR",
]);

const filterByAllowedDistricts = (payload) => {
  const rawList = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload)
      ? payload
      : [];
  const filtered = rawList.filter((item) =>
    ALLOWED_FALLBACK_DISTRICTS.has(String(item?.district ?? "").trim().toUpperCase())
  );
  return Array.isArray(payload?.data)
    ? { ...payload, data: filtered }
    : filtered;
};

export const loadInstitutionsData = async () => {
  if (!institutionsCachePromise) {
    institutionsCachePromise = (async () => {
      if (isSupabaseConfigured && !useLocalFallback) {
        try {
          const payload = await fetchFromSupabase();
          if (payload.data.length > 0) return transformInstitutionsPayload(payload);
          console.warn("Supabase colleges table is empty - using the public college API instead.");
        } catch (error) {
          console.warn("Supabase unavailable - using the public college API instead:", error?.message || error);
        }
      }
      const res = await axios.get(TAMIL_NADU_COLLEGES_API_URL);
      return transformInstitutionsPayload(filterByAllowedDistricts(res.data));
    })().catch((error) => {
      institutionsCachePromise = null;
      console.warn("Error loading institutions:", error?.message || error);
      throw error;
    });
  }
  return institutionsCachePromise;
};

// ==================== TAMIL NADU COLLEGES & COURSES ENDPOINTS ====================

// Colleges
export const getColleges = async (params = {}) => {
  const { colleges } = await loadInstitutionsData();
  let result = [...colleges];

  if (params.search) {
    const q = params.search.toLowerCase();
    result = result.filter(
      (c) =>
        c.college_name?.toLowerCase().includes(q) ||
        c.location_city?.toLowerCase().includes(q) ||
        c.short_name?.toLowerCase().includes(q) ||
        c.university?.toLowerCase().includes(q) ||
        c.aicte_id?.toLowerCase().includes(q)
    );
  }
  if (params.city && params.city !== "All") {
    result = result.filter((c) => c.location_city === params.city);
  }
  if (params.institution_type && params.institution_type !== "All") {
    result = result.filter((c) => c.institution_type === params.institution_type);
  }
  if (params.category && params.category !== "All") {
    result = result.filter((c) => {
      if (Array.isArray(c.courses_offered_display)) {
        return (
          c.courses_offered_display.includes(params.category) ||
          c.courses_offered.includes(params.category)
        );
      }
      return c.courses_offered === params.category;
    });
  }
  return result;
};

export const getCollegeDetail = async (id) => {
  const { colleges, collegesById } = await loadInstitutionsData();
  const key = String(id);
  const direct = collegesById.get(key);
  if (direct) return direct;

  const college = colleges.find(
    (c) =>
      String(c.college_id) === key ||
      String(c.id) === key ||
      String(c.aicte_id) === key ||
      String(c.other_id) === key ||
      c.college_name?.toLowerCase() === key.toLowerCase()
  );
  if (college) return college;
  throw new Error(`College with ID ${id} not found`);
};

export const getCollegeCourses = async (collegeId) => {
  const { coursesByCollegeId } = await loadInstitutionsData();
  return coursesByCollegeId.get(String(collegeId)) || [];
};

export const suggestColleges = async (params = {}) => {
  try {
    const { colleges } = await loadInstitutionsData();
    const query = (params.q || params.search || "").toLowerCase();
    if (!query) return colleges.slice(0, 5);
    return colleges
      .filter(
        (c) =>
          c.college_name?.toLowerCase().includes(query) ||
          c.short_name?.toLowerCase().includes(query) ||
          c.location_city?.toLowerCase().includes(query)
      )
      .slice(0, 20);
  } catch (error) {
    console.error("Error suggesting colleges:", error);
    return [];
  }
};

// Courses
export const getCourses = async (params = {}) => {
  const { courses } = await loadInstitutionsData();
  let result = [...courses];

  if (params.category && params.category !== "All") {
    result = result.filter(
      (c) => c.category === params.category || c.category_display === params.category
    );
  }
  if (params.degree_type && params.degree_type !== "All") {
    result = result.filter(
      (c) =>
        c.degree_type === params.degree_type ||
        c.degree_type_display === params.degree_type
    );
  }
  if (params.search) {
    const q = params.search.toLowerCase();
    result = result.filter(
      (c) =>
        c.course_name?.toLowerCase().includes(q) ||
        c.course_name_display?.toLowerCase().includes(q) ||
        c.course_code?.toLowerCase().includes(q) ||
        c.college_details?.college_name?.toLowerCase().includes(q)
    );
  }
  return result;
};

export const getCourseDetail = async (id) => {
  const { coursesById } = await loadInstitutionsData();
  const course = coursesById.get(String(id));
  if (course) return course;
  throw new Error(`Course with ID ${id} not found`);
};

// ==================== HIERARCHICAL SELECTION ENDPOINTS ====================

export const getAllCollegesWithCategories = async () => {
  const { colleges, coursesByCollegeId } = await loadInstitutionsData();
  return colleges.map((c) => {
    const collegeCourses = coursesByCollegeId.get(String(c.college_id)) || [];
    const categoriesMap = {};
    collegeCourses.forEach((cr) => {
      if (!categoriesMap[cr.category]) {
        categoriesMap[cr.category] = cr.category_display || cr.category;
      }
    });
    const categories = Object.keys(categoriesMap).map((code) => ({
      code,
      name: categoriesMap[code],
    }));
    return { ...c, categories };
  });
};

export const getCollegeCategories = async (collegeId) => {
  try {
    const { coursesByCollegeId } = await loadInstitutionsData();
    const collegeCourses = coursesByCollegeId.get(String(collegeId)) || [];
    const categoriesMap = {};
    collegeCourses.forEach((cr) => {
      if (cr.category && !categoriesMap[cr.category]) {
        categoriesMap[cr.category] = cr.category_display || cr.category;
      }
    });
    const categories = Object.keys(categoriesMap).map((code) => ({
      code,
      name: categoriesMap[code],
    }));
    return { success: true, categories };
  } catch (error) {
    console.error(`Error fetching categories for college ${collegeId}:`, error);
    return { success: false, categories: [] };
  }
};

export const getCategoryDegreeTypes = async (collegeId, category) => {
  try {
    const { coursesByCollegeId } = await loadInstitutionsData();
    const collegeCourses = coursesByCollegeId.get(String(collegeId)) || [];
    const filteredCourses = collegeCourses.filter((c) => c.category === category);
    const degreeMap = {};
    filteredCourses.forEach((cr) => {
      if (cr.degree_type && !degreeMap[cr.degree_type]) {
        degreeMap[cr.degree_type] = cr.degree_type_display || cr.degree_type.toUpperCase();
      }
    });
    const degree_types = Object.keys(degreeMap).map((code) => ({
      code,
      name: degreeMap[code],
    }));
    return { success: true, degree_types };
  } catch (error) {
    console.error(`Error fetching degree types for college ${collegeId} category ${category}:`, error);
    return { success: false, degree_types: [] };
  }
};

export const getDegreeCourses = async (collegeId, category, degreeType) => {
  try {
    const { coursesByCollegeId } = await loadInstitutionsData();
    const collegeCourses = coursesByCollegeId.get(String(collegeId)) || [];
    const filteredCourses = collegeCourses.filter(
      (c) => c.category === category && c.degree_type === degreeType
    );
    return { success: true, courses: filteredCourses };
  } catch (error) {
    console.error("Error fetching courses:", error);
    return { success: false, courses: [] };
  }
};

export const getCourseDetailsForSelection = async (courseId) => {
  const { coursesById } = await loadInstitutionsData();
  const course = coursesById.get(String(courseId));
  return { success: Boolean(course), course };
};

export const getCollegeHierarchy = async (collegeId) => {
  const { collegesById, coursesByCollegeId } = await loadInstitutionsData();
  const key = String(collegeId);
  return {
    success: true,
    college: collegesById.get(key) || null,
    courses: coursesByCollegeId.get(key) || [],
  };
};

// ==================== COLLEGE IMAGE ENDPOINTS ====================

export const getCollegeGallery = async (collegeId) => {
  try {
    const { collegesById } = await loadInstitutionsData();
    const college = collegesById.get(String(collegeId));
    if (!college) return { college_images: [], campus_images: [] };
    return {
      college_images: college.college_images || [],
      campus_images: college.campus_images || [],
      banner_image: college.banner_image || "",
    };
  } catch (error) {
    console.error(`Error fetching gallery for college ${collegeId}:`, error);
    return { college_images: [], campus_images: [] };
  }
};

export const getCollegeImagesByCategory = async (collegeId, category) => {
  try {
    const gallery = await getCollegeGallery(collegeId);
    if (category === "college") return gallery.college_images;
    if (category === "campus") return gallery.campus_images;
    return [...(gallery.college_images || []), ...(gallery.campus_images || [])];
  } catch (error) {
    console.error(`Error fetching ${category} images:`, error);
    return [];
  }
};

export const getFeaturedColleges = async (limit = 6) => {
  const { colleges } = await loadInstitutionsData();
  return colleges.slice(0, limit);
};

// ==================== COURSE CATEGORY ENDPOINTS ====================

export const getCourseCategories = async () => {
  try {
    const { courses } = await loadInstitutionsData();
    const categoriesMap = {};
    courses.forEach((c) => {
      if (c.category && !categoriesMap[c.category]) {
        categoriesMap[c.category] = c.category_display || c.category;
      }
    });
    return Object.keys(categoriesMap).map((code) => ({
      code,
      name: categoriesMap[code],
    }));
  } catch (error) {
    console.error("Error fetching course categories:", error);
    return [];
  }
};

export const getCollegesByCategory = async (params = {}) => {
  const { colleges, courses } = await loadInstitutionsData();
  const category = params.category;
  if (!category) return colleges;
  const matchingCollegeIds = new Set(
    courses
      .filter((c) => c.category === category || c.category_display === category)
      .map((c) => String(c.college))
  );
  return colleges.filter((c) => matchingCollegeIds.has(String(c.college_id)));
};

export const getCoursesByCategory = async (params = {}) => {
  const { courses } = await loadInstitutionsData();
  const category = params.category;
  if (!category) return courses;
  return courses.filter((c) => c.category === category || c.category_display === category);
};

// ==================== APPLICATION FORM ====================

export const getApplicationFormData = async () => {
  const { colleges, courses } = await loadInstitutionsData();
  const categoriesMap = {};
  courses.forEach((c) => {
    if (c.category && !categoriesMap[c.category]) {
      categoriesMap[c.category] = c.category_display || c.category;
    }
  });
  const categories = Object.keys(categoriesMap).map((code) => ({
    code,
    name: categoriesMap[code],
  }));
  return { colleges, categories };
};

// ==================== APPLICATION FORM (Supabase + Local Fallback) ====================

const LOCAL_APPS_KEY = "levelup_local_applications";
const LOCAL_EMAIL_KEY = "levelup_local_verified_email";
const LOCAL_PROFILE_KEY = "levelup_user_profile";

const notifyAuthChanged = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("levelup-auth-changed"));
  }
};

export const getApplicationUserProfile = () => {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

export const saveApplicationUserProfile = (name, email) => {
  try {
    const cleanedName = String(name ?? "").trim();
    const cleanedEmail = String(email ?? "").trim().toLowerCase();
    if (!cleanedName && !cleanedEmail) return null;
    const existing = getApplicationUserProfile() || {};
    const next = {
      name: cleanedName || existing.name || "",
      email: cleanedEmail || existing.email || "",
    };
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(next));
    notifyAuthChanged();
    return next;
  } catch {
    return null;
  }
};

const readLocalApplications = () => {
  try {
    const raw = localStorage.getItem(LOCAL_APPS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLocalApplications = (apps) => {
  try {
    localStorage.setItem(LOCAL_APPS_KEY, JSON.stringify(apps));
  } catch {
    // ignore storage quota errors in fallback mode
  }
};

const submitLocally = (formData) => {
  const mobile = String(formData?.mobile_number ?? "").replace(/\D/g, "");
  if (!/^[0-9]{10}$/.test(mobile)) {
    return { success: false, error: "Mobile number must be 10 digits." };
  }
  const existing = readLocalApplications();
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 10).toUpperCase();
  const applicationId = `APP-${dateStamp}-${suffix}`;
  const record = {
    ...formData,
    application_id: applicationId,
    status: "new",
    created_at: now.toISOString(),
  };
  writeLocalApplications([record, ...existing]);
  return {
    success: true,
    message: "Application submitted successfully",
    application_id: applicationId,
  };
};

const LOCAL_CONTACTS_KEY = "levelup_local_contact_messages";

const readLocalContactMessages = () => {
  try {
    const raw = localStorage.getItem(LOCAL_CONTACTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLocalContactMessages = (messages) => {
  try {
    localStorage.setItem(LOCAL_CONTACTS_KEY, JSON.stringify(messages));
  } catch {
    // ignore storage quota errors in fallback mode
  }
};

const submitContactLocally = (formData) => {
  const phone = String(formData?.phone ?? "").replace(/\D/g, "");
  if (!/^[6-9][0-9]{9}$/.test(phone)) {
    return { success: false, error: "Enter a valid 10-digit mobile number." };
  }
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 10).toUpperCase();
  const referenceId = `MSG-${dateStamp}-${suffix}`;
  const record = {
    reference_id: referenceId,
    full_name: String(formData?.name ?? "").trim(),
    phone,
    email: String(formData?.email ?? "").trim(),
    subject: String(formData?.subject ?? "").trim(),
    message: String(formData?.message ?? "").trim(),
    status: "new",
    created_at: now.toISOString(),
  };
  writeLocalContactMessages([record, ...readLocalContactMessages()]);
  return {
    success: true,
    message: "Message saved in local preview mode.",
    reference_id: referenceId,
    storage: "local",
  };
};

const formatSupabaseWriteError = (error, rpcName, fallback) => {
  const rawMsg = String(error?.message || "");
  if (error?.code === "P0001") return error.message;
  if (/invalid api key/i.test(rawMsg)) {
    return "Invalid Supabase API key (401). Check VITE_SUPABASE_ANON_KEY in your Vercel/local environment variables and redeploy.";
  }
  if (error?.code === "PGRST202" || error?.code === "42883") {
    return `Supabase database function '${rpcName}' is missing. Run supabase/schema.sql in Supabase SQL Editor.`;
  }
  if (error?.code === "42703" || error?.code === "42P01" || error?.code === "23502") {
    return `Database table mismatch (${error.code}): ${error.message}`;
  }
  if (error?.code === "42501") {
    return `Database permission denied for '${rpcName}'. Re-run the GRANT EXECUTE line from supabase/schema.sql.`;
  }
  if (isNetworkFetchFailure(error)) {
    return supabaseHost
      ? `Could not reach Supabase (${supabaseHost}). Confirm the project is active (not paused) and VITE_SUPABASE_URL is correct.`
      : "Could not reach the Supabase database. Check your internet connection and VITE_SUPABASE_URL.";
  }
  return error?.code ? `${fallback} (${error.code})` : fallback;
};

// Students submit through the validated Postgres function submit_application().
// Only uses local storage when Supabase environment variables are not configured.
// When Supabase IS configured, real database or network errors are surfaced clearly
// instead of silently pretending the row was saved to Supabase.
export const submitApplication = async (formData) => {
  if (!isSupabaseConfigured) {
    return { ...submitLocally(formData), storage: "local" };
  }
  try {
    const { data, error } = await supabase.rpc("submit_application", { p: formData });
    if (error) {
      console.warn("Application submission error:", error?.code, error?.message || error);
      return {
        success: false,
        error: formatSupabaseWriteError(
          error,
          "submit_application",
          "Could not submit your application to the database. Please try again."
        ),
      };
    }
    return {
      success: true,
      message: "Application submitted successfully",
      application_id: data,
      storage: "supabase",
    };
  } catch (err) {
    console.warn("Application submission exception:", err?.message || err);
    return {
      success: false,
      error: isNetworkFetchFailure(err)
        ? supabaseHost
          ? `Could not reach Supabase (${supabaseHost}). Confirm the project is active (not paused) and VITE_SUPABASE_URL is correct.`
          : "Could not reach the Supabase database. Please check your connection and try again."
        : "Could not submit your application. Please try again.",
    };
  }
};

// Triggers the server-side notify-application Edge Function (idempotent & secure).
export const sendApplicationConfirmationEmail = async (applicationId) => {
  if (!applicationId) return { sent: false, whatsappSent: false, reason: "missing_id" };
  if (!isSupabaseConfigured) return { sent: false, whatsappSent: false, reason: "unconfigured" };
  try {
    const { data, error } = await supabase.functions.invoke("notify-application", {
      body: { action: "application", application_id: applicationId },
    });
    if (error) {
      console.warn("Application notification invoke warning:", error?.message || error);
      return { sent: false, whatsappSent: false, reason: "unavailable" };
    }
    if (!data?.sent && !data?.whatsappSent && Array.isArray(data?.results)) {
      console.warn("Application notification details:", data.results.join(" | "));
    }
    return {
      sent: Boolean(data?.sent),
      alreadySent: Boolean(data?.alreadySent),
      emailConfigured: Boolean(data?.emailConfigured),
      whatsappSent: Boolean(data?.whatsappSent),
      whatsappAlreadySent: Boolean(data?.whatsappAlreadySent),
      whatsappConfigured: Boolean(data?.whatsappConfigured),
      results: Array.isArray(data?.results) ? data.results : [],
      reason: data?.sent || data?.whatsappSent ? undefined : data?.error || "failed",
    };
  } catch (err) {
    console.warn("Application notification request warning:", err?.message || err);
    return { sent: false, whatsappSent: false, reason: "unavailable" };
  }
};

// Saves contact form enquiries via the validated Postgres function submit_contact_message().
export const submitContactMessage = async (formData) => {
  const payload = {
    name: String(formData?.name ?? "").trim(),
    phone: String(formData?.phone ?? "").replace(/\D/g, ""),
    email: String(formData?.email ?? "").trim(),
    subject: String(formData?.subject ?? "").trim(),
    message: String(formData?.message ?? "").trim(),
  };

  if (!isSupabaseConfigured) {
    return submitContactLocally(payload);
  }
  try {
    const { data, error } = await supabase.rpc("submit_contact_message", { p: payload });
    if (error) {
      console.warn("Contact submission error:", error?.code, error?.message || error);
      return {
        success: false,
        error: formatSupabaseWriteError(
          error,
          "submit_contact_message",
          "Could not save your enquiry right now. Please try again."
        ),
      };
    }
    return {
      success: true,
      message: "Message sent successfully",
      reference_id: data,
      storage: "supabase",
    };
  } catch (err) {
    console.warn("Contact submission exception:", err?.message || err);
    return {
      success: false,
      error: isNetworkFetchFailure(err)
        ? supabaseHost
          ? `Could not reach Supabase (${supabaseHost}). Confirm the project is active (not paused) and VITE_SUPABASE_URL is correct.`
          : "Could not reach the Supabase database. Please check your connection and try again."
        : "Could not send your message. Please try again.",
    };
  }
};

export const sendContactConfirmationEmail = async (referenceId) => {
  if (!referenceId) return { sent: false, whatsappSent: false, reason: "missing_id" };
  if (!isSupabaseConfigured) return { sent: false, whatsappSent: false, reason: "unconfigured" };
  try {
    const { data, error } = await supabase.functions.invoke("notify-application", {
      body: { action: "contact", reference_id: referenceId },
    });
    if (error) {
      console.warn("Contact notification invoke warning:", error?.message || error);
      return { sent: false, whatsappSent: false, reason: "unavailable" };
    }
    return {
      sent: Boolean(data?.sent),
      alreadySent: Boolean(data?.alreadySent),
      emailConfigured: Boolean(data?.emailConfigured),
      whatsappSent: Boolean(data?.whatsappSent),
      whatsappAlreadySent: Boolean(data?.whatsappAlreadySent),
      whatsappConfigured: Boolean(data?.whatsappConfigured),
      reason: data?.sent || data?.whatsappSent ? undefined : data?.error || "failed",
    };
  } catch (err) {
    console.warn("Contact notification request warning:", err?.message || err);
    return { sent: false, whatsappSent: false, reason: "unavailable" };
  }
};

const normalizeEmailAddress = (value) => {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  return email;
};

const extractFunctionError = async (error, fallback) => {
  try {
    if (error?.context && typeof error.context.json === "function") {
      const body = await error.context.json();
      if (typeof body?.error === "string" && body.error.trim()) {
        return { message: body.error.trim(), code: body.code || null, retryAfter: body.retry_after || 0 };
      }
    }
  } catch {
    // ignore JSON parse errors and fall back to error.message
  }
  const msg = String(error?.message || "").trim();
  if (/failed to fetch|failed to send a request to the edge function/i.test(msg)) {
    return {
      message:
        "Could not reach the email verification service. Please ensure the student-email-otp Edge Function is deployed.",
      code: "UNAVAILABLE",
      retryAfter: 0,
    };
  }
  return { message: msg || fallback, code: null, retryAfter: 0 };
};

const findLocalAppByEmail = (email) =>
  readLocalApplications().find(
    (app) => String(app.email_id ?? "").trim().toLowerCase() === email
  ) || null;

export const requestApplicationAccessCode = async (emailInput, fullName = "") => {
  const email = normalizeEmailAddress(emailInput);
  if (!isSupabaseConfigured || useLocalFallback) {
    const matched = findLocalAppByEmail(email);
    if (!matched) {
      const err = new Error(
        "No data found in our database for this email address. Please submit an application first or use the email entered on your form."
      );
      err.code = "NOT_FOUND";
      throw err;
    }
    const dbName = [matched.first_name, matched.last_name].filter(Boolean).join(" ").trim();
    if (dbName || (fullName && String(fullName).trim().length >= 2)) {
      saveApplicationUserProfile(dbName || fullName, email);
    }
    return {
      email,
      fullName: dbName || String(fullName ?? "").trim(),
      expiresIn: 300,
      expiresAt: new Date(Date.now() + 300 * 1000).toISOString(),
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke("student-email-otp", {
      body: {
        action: "request",
        email,
        name: String(fullName ?? "").trim(),
      },
    });
    if (error) {
      const parsed = await extractFunctionError(
        error,
        "Could not send verification code. Please try again."
      );
      const err = new Error(parsed.message);
      if (parsed.code) err.code = parsed.code;
      if (parsed.retryAfter) err.retryAfter = parsed.retryAfter;
      throw err;
    }
    if (!data?.sent) {
      const err = new Error(data?.error || "Could not send verification code. Please try again.");
      if (data?.code) err.code = data.code;
      throw err;
    }
    return {
      email: data.email || email,
      fullName: String(data.full_name || fullName || "").trim(),
      expiresIn: Number(data.expires_in) || 300,
      expiresAt: data.expires_at || new Date(Date.now() + 300 * 1000).toISOString(),
    };
  } catch (err) {
    if (isNetworkFetchFailure(err)) {
      throw new Error("Could not reach the verification service. Check your connection and try again.");
    }
    throw err;
  }
};

export const isUsingLocalFallback = () => !isSupabaseConfigured || useLocalFallback;

export const verifyApplicationAccessCode = async (emailInput, code, fullName = "") => {
  const email = normalizeEmailAddress(emailInput);
  const token = String(code ?? "").trim();
  if (!/^[0-9]{6}$/.test(token)) {
    throw new Error("Enter the 6-digit verification code sent to your email.");
  }
  const verifyLocal = () => {
    const matched = findLocalAppByEmail(email);
    if (!matched) {
      throw new Error("No data found in our database for this email address.");
    }
    const dbName = [matched.first_name, matched.last_name].filter(Boolean).join(" ").trim();
    localStorage.setItem(LOCAL_EMAIL_KEY, email);
    saveApplicationUserProfile(dbName || fullName, email);
    notifyAuthChanged();
    return { user: { email } };
  };
  if (!isSupabaseConfigured || useLocalFallback) {
    return verifyLocal();
  }
  try {
    const { data, error } = await supabase.functions.invoke("student-email-otp", {
      body: {
        action: "verify",
        email,
        code: token,
        name: String(fullName ?? "").trim(),
      },
    });
    if (error) {
      const parsed = await extractFunctionError(
        error,
        "Could not verify the code. Please try again."
      );
      const err = new Error(parsed.message);
      if (parsed.code) err.code = parsed.code;
      throw err;
    }
    if (!data?.verified) {
      const err = new Error(data?.error || "Invalid or expired verification code.");
      if (data?.code) err.code = data.code;
      throw err;
    }

    let session = null;
    if (data.session?.access_token && data.session?.refresh_token) {
      const { data: setRes, error: setErr } = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      if (setErr) throw setErr;
      session = setRes?.session ?? null;
    } else if (data.token_hash) {
      const { data: verifyRes, error: verifyErr } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: data.verification_type || "magiclink",
      });
      if (verifyErr) throw verifyErr;
      session = verifyRes?.session ?? null;
    } else {
      throw new Error("Verification succeeded, but no session was returned. Please try again.");
    }

    const resolvedName = String(
      data.full_name || session?.user?.user_metadata?.full_name || fullName || ""
    ).trim();
    saveApplicationUserProfile(resolvedName, email);
    notifyAuthChanged();
    return session;
  } catch (err) {
    if (isNetworkFetchFailure(err)) {
      throw new Error("Could not reach the verification service. Check your connection and try again.");
    }
    throw err;
  }
};

export const getApplicationAccessEmail = async () => {
  if (!isSupabaseConfigured || useLocalFallback) {
    return localStorage.getItem(LOCAL_EMAIL_KEY);
  }
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      if (isNetworkFetchFailure(error)) {
        useLocalFallback = true;
        return localStorage.getItem(LOCAL_EMAIL_KEY);
      }
      throw error;
    }
    return data.session?.user?.email?.trim().toLowerCase() ?? null;
  } catch (err) {
    if (isNetworkFetchFailure(err)) {
      useLocalFallback = true;
      return localStorage.getItem(LOCAL_EMAIL_KEY);
    }
    throw err;
  }
};

export const signOutApplicationAccess = async () => {
  localStorage.removeItem(LOCAL_EMAIL_KEY);
  localStorage.removeItem("levelup_local_verified_phone");
  localStorage.removeItem(LOCAL_PROFILE_KEY);
  notifyAuthChanged();
  if (!isSupabaseConfigured || useLocalFallback) {
    return;
  }
  try {
    const { error } = await supabase.auth.signOut();
    if (error && !isNetworkFetchFailure(error)) throw error;
  } catch (err) {
    if (isNetworkFetchFailure(err)) {
      useLocalFallback = true;
      return;
    }
    throw err;
  }
};

const readLocalAppsForVerifiedEmail = () => {
  const verifiedEmail = String(localStorage.getItem(LOCAL_EMAIL_KEY) ?? "").trim().toLowerCase();
  if (!verifiedEmail) return [];
  return readLocalApplications().filter((app) => {
    const appEmail = String(app.email_id ?? "").trim().toLowerCase();
    return appEmail === verifiedEmail;
  });
};

export const getMyApplications = async () => {
  if (!isSupabaseConfigured || useLocalFallback) {
    return readLocalAppsForVerifiedEmail();
  }
  try {
    const { data, error } = await supabase.rpc("get_my_applications");
    if (error) {
      if (isNetworkFetchFailure(error)) {
        useLocalFallback = true;
        return readLocalAppsForVerifiedEmail();
      }
      throw error;
    }
    if (!Array.isArray(data)) throw new Error("The application service returned an invalid response.");
    return data;
  } catch (err) {
    if (isNetworkFetchFailure(err)) {
      useLocalFallback = true;
      return readLocalAppsForVerifiedEmail();
    }
    throw err;
  }
};

export const getApplicationDetail = async (applicationId) => {
  if (typeof applicationId !== "string" || !/^APP-[A-Z0-9-]+$/.test(applicationId)) {
    throw new Error("Invalid application reference.");
  }
  if (!isSupabaseConfigured || useLocalFallback) {
    const apps = await getMyApplications();
    return apps.find((app) => app.application_id === applicationId) || null;
  }
  try {
    const { data, error } = await supabase.rpc("get_my_application_detail", {
      p_application_id: applicationId,
    });
    if (error) {
      if (isNetworkFetchFailure(error)) {
        useLocalFallback = true;
        const apps = await getMyApplications();
        return apps.find((app) => app.application_id === applicationId) || null;
      }
      throw error;
    }
    return data;
  } catch (err) {
    if (isNetworkFetchFailure(err)) {
      useLocalFallback = true;
      const apps = await getMyApplications();
      return apps.find((app) => app.application_id === applicationId) || null;
    }
    throw err;
  }
};

// ---------------------------------------------------------------------------
// Staff Admin Dashboard API (Supabase Auth + public.staff_users allowlist)
// In preview mode (!isSupabaseConfigured), falls back to localStorage preview.
// ---------------------------------------------------------------------------
const LOCAL_COLLEGE_META_KEY = "levelup_local_college_meta";

const readLocalCollegeMeta = () => {
  try {
    const raw = localStorage.getItem(LOCAL_COLLEGE_META_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeLocalCollegeMeta = (map) => {
  try {
    localStorage.setItem(LOCAL_COLLEGE_META_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
};

export const getStaffSession = async () => {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data?.session ?? null;
};

export const staffSignIn = async (email, password) => {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use staff sign-in.");
  }
  const cleanEmail = String(email ?? "").trim();
  const cleanPassword = String(password ?? "");
  if (!cleanEmail || !cleanPassword) {
    throw new Error("Enter both your staff email and password.");
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  });
  if (error) throw error;
  return data?.session ?? null;
};

export const staffSignOut = async () => {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
};

export const adminListApplications = async () => {
  if (!isSupabaseConfigured) {
    return readLocalApplications().map((row) => {
      const safe = { ...row };
      delete safe.aadhar_number;
      return safe;
    });
  }
  const { data, error } = await supabase.rpc("admin_list_applications");
  if (error) throw error;
  return Array.isArray(data) ? data : [];
};

export const adminUpdateApplicationStatus = async (applicationId, status, staffNotes) => {
  const allowed = ["new", "contacted", "admitted", "rejected"];
  const cleanStatus = String(status ?? "").trim().toLowerCase();
  if (!allowed.includes(cleanStatus)) {
    throw new Error("Invalid application status.");
  }
  if (!isSupabaseConfigured) {
    const apps = readLocalApplications();
    const idx = apps.findIndex((a) => a.application_id === applicationId);
    if (idx === -1) throw new Error("Application not found.");
    const updated = {
      ...apps[idx],
      status: cleanStatus,
      ...(staffNotes !== undefined ? { staff_notes: String(staffNotes ?? "").trim().slice(0, 2000) } : {}),
    };
    apps[idx] = updated;
    writeLocalApplications(apps);
    const safe = { ...updated };
    delete safe.aadhar_number;
    return safe;
  }
  const payload = {
    p_application_id: applicationId,
    p_status: cleanStatus,
    ...(staffNotes !== undefined ? { p_staff_notes: String(staffNotes ?? "").slice(0, 2000) } : {}),
  };
  const { data, error } = await supabase.rpc("admin_update_application_status", payload);
  if (error) throw error;
  return data;
};

export const adminListCollegesMeta = async () => {
  if (!isSupabaseConfigured) {
    const colleges = await getColleges();
    const overrides = readLocalCollegeMeta();
    return (Array.isArray(colleges) ? colleges : []).map((c, idx) => {
      const id = c.id ?? c.aicte_id ?? String(idx + 1);
      const ov = overrides[String(id)] || {};
      return {
        id,
        name: c.college_name || c.name || "Unnamed College",
        short_name: ov.short_name !== undefined ? ov.short_name : (c.short_name || ""),
        district: c.district || c.city || "",
        institution_type: c.institution_type || c.college_type || "",
        is_featured: ov.is_featured !== undefined ? Boolean(ov.is_featured) : Boolean(c.is_featured),
        is_partner: ov.is_partner !== undefined ? Boolean(ov.is_partner) : Boolean(c.is_partner),
        fees_range: ov.fees_range !== undefined ? ov.fees_range : (c.fees_range || ""),
        is_active: ov.is_active !== undefined ? Boolean(ov.is_active) : c.is_active !== false,
      };
    });
  }
  const { data, error } = await supabase.rpc("admin_list_colleges_meta");
  if (error) throw error;
  return Array.isArray(data) ? data : [];
};

export const adminUpdateCollegeMeta = async (
  collegeId,
  { is_featured, fees_range, is_active, short_name, is_partner }
) => {
  const cleanFees = String(fees_range ?? "").trim().slice(0, 120);
  const cleanShortName = String(short_name ?? "").trim().slice(0, 12);
  if (!isSupabaseConfigured) {
    const map = readLocalCollegeMeta();
    map[String(collegeId)] = {
      short_name: cleanShortName,
      is_featured: Boolean(is_featured),
      is_partner: Boolean(is_partner),
      fees_range: cleanFees,
      is_active: Boolean(is_active),
    };
    writeLocalCollegeMeta(map);
    return {
      id: collegeId,
      short_name: cleanShortName,
      is_featured: Boolean(is_featured),
      is_partner: Boolean(is_partner),
      fees_range: cleanFees,
      is_active: Boolean(is_active),
    };
  }
  const { data, error } = await supabase.rpc("admin_update_college_meta", {
    p_college_id: Number(collegeId),
    p_is_featured: Boolean(is_featured),
    p_fees_range: cleanFees,
    p_is_active: Boolean(is_active),
    p_short_name: cleanShortName,
    p_is_partner: Boolean(is_partner),
  });
  if (error) throw error;
  return data;
};

