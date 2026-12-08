import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://10.121.75.244:8000";
export const TAMIL_NADU_COLLEGES_API_URL =
  "https://indian-colleges-list.vercel.app/api/institutions/states/Tamil%20Nadu";

const API = axios.create({
  baseURL: `${API_URL}/api`,
});

// No authentication interceptor - public access only
API.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
API.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error("API Error:", error.response?.data || error.message);
    return Promise.reject(error);
  }
);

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

  rawList.forEach((item, idx) => {
    const aicteId = cleanText(item.aicte_id) || cleanText(item.other_id) || `tn-${idx + 1}`;
    const collegeName = cleanText(item.institute_name) || "Unnamed Institution";
    const address = cleanText(item.address);
    const district = toTitleCase(item.district) || "Tamil Nadu";
    const state = cleanText(item.state) || cleanText(payload?.state) || "Tamil Nadu";
    const university = cleanText(item.university);
    const institutionType = cleanText(item.institution_type) || "Institution";
    const pincodeMatch = address.match(/\b(\d{6})\b/);
    const locationPincode = pincodeMatch ? pincodeMatch[1] : "";
    const shortName = buildAcronym(collegeName, 6);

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
      women: cleanText(item.women) || "N",
      minority: cleanText(item.minority) || "N",
      is_women: cleanText(item.women).toUpperCase() === "Y",
      is_minority: cleanText(item.minority).toUpperCase() === "Y",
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

export const loadInstitutionsData = async () => {
  if (!institutionsCachePromise) {
    institutionsCachePromise = axios
      .get(TAMIL_NADU_COLLEGES_API_URL)
      .then((res) => transformInstitutionsPayload(res.data))
      .catch((error) => {
        institutionsCachePromise = null;
        console.error("Error fetching Tamil Nadu institutions API:", error);
        throw error;
      });
  }
  return institutionsCachePromise;
};

// ==================== PUBLIC ENDPOINTS ====================

// Password reset
export const requestPasswordReset = async (email) => {
  try {
    const response = await API.post("password-reset/", { email });
    return response.data;
  } catch (error) {
    console.error("Error requesting password reset:", error);
    throw error;
  }
};

export const confirmPasswordReset = async (resetData) => {
  try {
    const response = await API.post("password-reset-confirm/", resetData);
    return response.data;
  } catch (error) {
    console.error("Error confirming password reset:", error);
    throw error;
  }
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

export const getCollegeFees = async (collegeId, params = {}) => {
  try {
    const response = await API.get(`colleges/${collegeId}/fees/`, { params });
    return response.data;
  } catch (error) {
    console.error(`Error fetching fees for college ${collegeId}:`, error);
    return [];
  }
};

// Hostels
export const getCollegeHostels = async (collegeId) => {
  try {
    const response = await API.get(`colleges/${collegeId}/hostels/`);
    return response.data;
  } catch (error) {
    console.log(`No hostels found for college ${collegeId}`);
    return [];
  }
};

export const getHostelDetail = async (hostelId) => {
  try {
    const response = await API.get(`hostels/${hostelId}/`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching hostel ${hostelId}:`, error);
    throw error;
  }
};

export const getAvailableHostels = async (params = {}) => {
  try {
    const response = await API.get("hostels/", { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching available hostels:", error);
    throw error;
  }
};

export const getHostelByRoomType = async (collegeId, roomType) => {
  try {
    const response = await API.get(`colleges/${collegeId}/hostels/${roomType}/`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching hostel with room type ${roomType}:`, error);
    throw error;
  }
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

export const getCourseFees = async (courseId) => {
  try {
    const response = await API.get(`courses/${courseId}/fees/`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching fees for course ${courseId}:`, error);
    return [];
  }
};

// Fees
export const getFilteredFees = async (params = {}) => {
  try {
    const response = await API.get("fees/filter/", { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching filtered fees:", error);
    throw error;
  }
};

export const getFeeDetail = async (feeId) => {
  try {
    const response = await API.get(`fees/${feeId}/`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching fee ${feeId}:`, error);
    throw error;
  }
};

export const getFeeStatistics = async (params = {}) => {
  try {
    const response = await API.get("fees/statistics/", { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching fee statistics:", error);
    throw error;
  }
};

export const getFeeComparison = async (collegeIds, params = {}) => {
  try {
    const queryParams = { ...params, college_ids: collegeIds };
    const response = await API.get("fees/comparison/", { params: queryParams });
    return response.data;
  } catch (error) {
    console.error("Error fetching fee comparison:", error);
    throw error;
  }
};

// Timeline Events
export const getTimelineEvents = async (params) => {
  try {
    const response = await API.get("timeline/", { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching timeline events:", error);
    throw error;
  }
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

// Submit application - NO AUTHENTICATION REQUIRED
export const submitApplication = async (formData) => {
  try {
    const response = await API.post("/submit-application/", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    console.error("Error submitting application:", error);
    console.error("Error response:", error.response?.data);
    throw error;
  }
};

export const submitApplicationV2 = async (formData) => {
  try {
    const response = await API.post("/submit-application-v2/", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    console.error("Error submitting application V2:", error);
    console.error("Error response:", error.response?.data);
    throw error;
  }
};

export const submitScholarshipApplication = async (formData) => {
  try {
    const response = await API.post("/submit-scholarship-application/", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    console.error("Error submitting scholarship application:", error);
    console.error("Error response:", error.response?.data);
    throw error;
  }
};

// Get applications (public)
export const getMyApplications = async () => {
  try {
    const response = await API.get("/my-applications/");
    return response.data;
  } catch (error) {
    console.error("Error fetching applications:", error);
    throw error;
  }
};

// Download application PDF
export const downloadApplicationPDF = async (applicationId) => {
  try {
    const response = await API.get(`/download-application-pdf/${applicationId}/`, {
      responseType: "blob",
    });
    return response.data;
  } catch (error) {
    console.error("Error downloading PDF:", error);
    throw error;
  }
};

// Get single application details
export const getApplicationDetail = async (applicationId) => {
  try {
    const response = await API.get(`/my-applications/${applicationId}/`);
    return response.data;
  } catch (error) {
    console.error("Error fetching application detail:", error);
    throw error;
  }
};

export default API;
