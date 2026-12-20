import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import CollegeSelect from './CollegeSelect';
import { campusImages } from '../data/campusImages';
import {
  submitApplication,
  sendApplicationConfirmationEmail,
  getColleges,
  getCollegeCategories,
  getCategoryDegreeTypes,
  getDegreeCourses,
} from '../services/api';
import { isSupabaseConfigured, supabaseConfigIssue } from '../services/supabase';
import {
  FaGraduationCap,
  FaUserGraduate,
  FaUsers,
  FaMapMarkerAlt,
  FaArrowLeft,
  FaArrowRight,
  FaCheckCircle,
  FaExclamationCircle,
  FaEnvelope,
  FaFileExcel,
} from 'react-icons/fa';
import { downloadApplicationExcel } from '../utils/excelExport';

const resolveCourseId = (course) => {
  if (!course) return null;
  const raw = course.id ?? course.course_id ?? null;
  if (raw === null || raw === undefined || raw === '') return null;
  const str = String(raw).trim();
  if (!str || str === 'undefined' || str === 'null' || str === 'NaN') return null;
  return str;
};

const isValidCourseValue = (value) => {
  if (value === '' || value === null || value === undefined) return false;
  const str = String(value).trim();
  return str !== '' && str !== 'undefined' && str !== 'null' && str !== 'NaN';
};

const WIZARD_STEPS = [
  { id: 1, title: 'College & Course', icon: FaGraduationCap },
  { id: 2, title: 'Personal Details', icon: FaUserGraduate },
  { id: 3, title: 'Parents & Marks', icon: FaUsers },
  { id: 4, title: 'Address & Submit', icon: FaMapMarkerAlt },
];

function ApplicationForm() {
  const location = useLocation();
  const navigate = useNavigate();
  const { college: passedCollege, course: passedCourse } = location.state || {};

  const [colleges, setColleges] = useState([]);
  const [selectedCollege, setSelectedCollege] = useState(
    passedCollege?.college_id ? String(passedCollege.college_id) : ''
  );
  const [collegeName, setCollegeName] = useState(passedCollege?.college_name || '');

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(passedCourse?.category || '');
  const [selectedCategoryName, setSelectedCategoryName] = useState(
    passedCourse?.category_display || ''
  );

  const [degreeTypes, setDegreeTypes] = useState([]);
  const [selectedDegreeType, setSelectedDegreeType] = useState(passedCourse?.degree_type || '');
  const [selectedDegreeTypeName, setSelectedDegreeTypeName] = useState(
    passedCourse?.degree_type_display || ''
  );

  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(
    passedCourse ? resolveCourseId(passedCourse) || '' : ''
  );
  const [selectedCourseName, setSelectedCourseName] = useState(passedCourse?.course_name || '');
  const [selectedDepartment, setSelectedDepartment] = useState(
    passedCourse?.course_code_display || passedCourse?.course_code || ''
  );

  const [loadingFields, setLoadingFields] = useState({
    categories: false,
    degreeTypes: false,
    courses: false,
  });

  const [wizardStep, setWizardStep] = useState(1);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    mobile_number: '',
    date_of_birth: '',
    email_id: '',
    aadhar_number: '',
    father_name: '',
    father_mobile: '',
    mother_name: '',
    mother_mobile: '',
    address_line1: '',
    address_line2: '',
    city: '',
    pincode: '',
    gender: '',
    community: '',
    blood_group: '',
    tenth_marks_percentage: '',
    twelfth_marks_percentage: '',
    reference_name: '',
  });

  const [validationErrors, setValidationErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedAppId, setSubmittedAppId] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [submittedStorage, setSubmittedStorage] = useState('supabase');
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const [excelStatus, setExcelStatus] = useState('idle');
  const [submitStage, setSubmitStage] = useState('idle');
  const [emailStatus, setEmailStatus] = useState('idle');
  const [retryingEmail, setRetryingEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const dateLimits = useMemo(() => {
    const today = new Date();
    const minDate = new Date(today.getFullYear() - 30, today.getMonth(), today.getDate());
    const maxDate = new Date(today.getFullYear() - 15, today.getMonth(), today.getDate());
    return {
      min: minDate.toISOString().split('T')[0],
      max: maxDate.toISOString().split('T')[0],
    };
  }, []);

  const formatAadhar = (value) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 12);
    return cleaned.replace(/(\d{4})(?=\d)/g, '$1 ');
  };
  const formatMobile = (value) => value.replace(/\D/g, '').slice(0, 10);
  const formatPincode = (value) => value.replace(/\D/g, '').slice(0, 6);
  const formatPercentage = (value) => {
    let cleaned = value.replace(/[^\d.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
    if (parts[0].length > 3) {
      parts[0] = parts[0].slice(0, 3);
      cleaned = parts.join('.');
    }
    if (parts[1] && parts[1].length > 2) cleaned = parts[0] + '.' + parts[1].slice(0, 2);
    return cleaned.slice(0, 6);
  };

  const validateMobileNumber = (number) => {
    if (!number) return 'Mobile number is required';
    if (!/^[6-9]\d{9}$/.test(number)) {
      return 'Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9';
    }
    return '';
  };

  const validateDateOfBirth = (dob) => {
    if (!dob) return 'Date of birth is required';
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    if (age < 15) return 'Age must be 15 years or above';
    if (age > 100) return 'Please enter a valid date of birth';
    return '';
  };

  const validatePercentage = (percentage, fieldName) => {
    if (!percentage) return `${fieldName} is required`;
    const num = parseFloat(percentage);
    if (Number.isNaN(num)) return 'Please enter a valid number';
    if (num < 0 || num > 100) return `${fieldName} must be between 0 and 100`;
    return '';
  };

  const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address';
    return '';
  };

  const validateAadhar = (aadhar) => {
    if (!aadhar) return 'Aadhar number is required';
    const clean = aadhar.replace(/\s/g, '');
    if (!/^\d{12}$/.test(clean)) return 'Aadhar number must be 12 digits';
    return '';
  };

  const validatePincode = (pincode) => {
    if (!pincode) return 'Pincode is required';
    if (!/^\d{6}$/.test(pincode)) return 'Enter a valid 6-digit pincode';
    return '';
  };

  const validateName = (name, fieldName) => {
    if (!name) return `${fieldName} is required`;
    if (name.length > 50) return `${fieldName} must be under 50 characters`;
    if (!/^[a-zA-Z\s]*$/.test(name)) return `${fieldName} should only contain letters`;
    return '';
  };

  const validateAddress = (address, fieldName) => {
    if (!address) return `${fieldName} is required`;
    if (address.length < 5) return `${fieldName} must be at least 5 characters`;
    if (address.length > 200) return `${fieldName} must be under 200 characters`;
    return '';
  };

  const validateField = (name, value) => {
    switch (name) {
      case 'first_name':
        return validateName(value, 'First name');
      case 'last_name':
        return validateName(value, 'Last name');
      case 'mobile_number':
        return validateMobileNumber(value);
      case 'date_of_birth':
        return validateDateOfBirth(value);
      case 'email_id':
        return validateEmail(value);
      case 'aadhar_number':
        return validateAadhar(value);
      case 'father_name':
        return validateName(value, 'Father name');
      case 'father_mobile':
        return validateMobileNumber(value);
      case 'mother_name':
        return validateName(value, 'Mother name');
      case 'mother_mobile':
        return value ? validateMobileNumber(value) : '';
      case 'address_line1':
        return validateAddress(value, 'Address line 1');
      case 'address_line2':
        return value ? validateAddress(value, 'Address line 2') : '';
      case 'city':
        return validateName(value, 'City/District');
      case 'pincode':
        return validatePincode(value);
      case 'tenth_marks_percentage':
        return validatePercentage(value, '10th percentage');
      case 'twelfth_marks_percentage':
        return validatePercentage(value, '12th percentage');
      case 'gender':
        return value ? '' : 'Gender is required';
      case 'community':
        return value ? '' : 'Community is required';
      default:
        return '';
    }
  };

  const handleBlur = (fieldName) => {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    let val = formData[fieldName];
    if (fieldName === 'aadhar_number') val = val.replace(/\s/g, '');
    const err = validateField(fieldName, val);
    setValidationErrors((prev) => {
      const next = { ...prev };
      if (err) next[fieldName] = err;
      else delete next[fieldName];
      return next;
    });
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    let formattedValue = value;

    if (name === 'aadhar_number') formattedValue = formatAadhar(value);
    else if (name === 'mobile_number' || name === 'father_mobile' || name === 'mother_mobile') {
      formattedValue = formatMobile(value);
    } else if (name === 'tenth_marks_percentage' || name === 'twelfth_marks_percentage') {
      formattedValue = formatPercentage(value);
    } else if (name === 'pincode') {
      formattedValue = formatPincode(value);
    }

    setFormData((prev) => ({ ...prev, [name]: formattedValue }));

    if (touched[name]) {
      const validationVal =
        name === 'aadhar_number' ? formattedValue.replace(/\s/g, '') : formattedValue;
      const err = validateField(name, validationVal);
      setValidationErrors((prev) => {
        const next = { ...prev };
        if (err) next[name] = err;
        else delete next[name];
        return next;
      });
    }
  };

  useEffect(() => {
    let active = true;
    getColleges()
      .then((data) => {
        if (!active) return;
        const arr = Array.isArray(data) ? data : data?.results || [];
        const sorted = [...arr].sort((a, b) =>
          (a.college_name || '').localeCompare(b.college_name || '')
        );
        setColleges(sorted);
        if (selectedCollege && !collegeName) {
          const found = sorted.find((c) => String(c.college_id) === String(selectedCollege));
          if (found) setCollegeName(found.college_name);
        }
      })
      .catch(() => {});
    window.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, [selectedCollege, collegeName]);

  useEffect(() => {
    const loadCategories = async () => {
      if (!selectedCollege) {
        setCategories([]);
        setSelectedCategory('');
        setDegreeTypes([]);
        setSelectedDegreeType('');
        setCourses([]);
        setSelectedCourse('');
        return;
      }
      setLoadingFields((prev) => ({ ...prev, categories: true }));
      try {
        const res = await getCollegeCategories(selectedCollege);
        if (res.success && res.categories) {
          setCategories(
            res.categories.filter(
              (cat, idx, self) => idx === self.findIndex((c) => c.code === cat.code)
            )
          );
        }
      } finally {
        setLoadingFields((prev) => ({ ...prev, categories: false }));
      }
    };
    loadCategories();
  }, [selectedCollege]);

  useEffect(() => {
    const loadDegreeTypes = async () => {
      if (!selectedCollege || !selectedCategory) {
        setDegreeTypes([]);
        setSelectedDegreeType('');
        setCourses([]);
        setSelectedCourse('');
        return;
      }
      setLoadingFields((prev) => ({ ...prev, degreeTypes: true }));
      try {
        const res = await getCategoryDegreeTypes(selectedCollege, selectedCategory);
        if (res.success && res.degree_types) {
          setDegreeTypes(
            res.degree_types.filter(
              (deg, idx, self) => idx === self.findIndex((d) => d.code === deg.code)
            )
          );
        }
      } finally {
        setLoadingFields((prev) => ({ ...prev, degreeTypes: false }));
      }
    };
    loadDegreeTypes();
  }, [selectedCollege, selectedCategory]);

  useEffect(() => {
    const loadCourses = async () => {
      if (!selectedCollege || !selectedCategory || !selectedDegreeType) {
        setCourses([]);
        setSelectedCourse('');
        return;
      }
      setLoadingFields((prev) => ({ ...prev, courses: true }));
      try {
        const res = await getDegreeCourses(selectedCollege, selectedCategory, selectedDegreeType);
        if (res.success && res.courses) {
          const uniqueCourses = res.courses.filter((course, idx, self) => {
            const id = resolveCourseId(course);
            return id !== null && idx === self.findIndex((c) => resolveCourseId(c) === id);
          });
          setCourses(uniqueCourses);
          setSelectedCourse((prev) => {
            if (!prev) return prev;
            const exists = uniqueCourses.some(
              (c) => String(resolveCourseId(c)) === String(prev)
            );
            return exists ? prev : '';
          });
        }
      } finally {
        setLoadingFields((prev) => ({ ...prev, courses: false }));
      }
    };
    loadCourses();
  }, [selectedCollege, selectedCategory, selectedDegreeType]);

  useEffect(() => {
    if (selectedCourse && courses.length > 0) {
      const course = courses.find((c) => String(resolveCourseId(c)) === String(selectedCourse));
      if (course) {
        setSelectedCourseName(course.course_name);
        setSelectedDepartment(course.course_code_display || course.course_code);
      }
    }
  }, [selectedCourse, courses]);

  useEffect(() => {
    if (selectedCategory && categories.length > 0) {
      const cat = categories.find((c) => c.code === selectedCategory);
      if (cat) setSelectedCategoryName(cat.name);
    }
  }, [selectedCategory, categories]);

  useEffect(() => {
    if (selectedDegreeType && degreeTypes.length > 0) {
      const deg = degreeTypes.find((d) => d.code === selectedDegreeType);
      if (deg) setSelectedDegreeTypeName(deg.name);
    }
  }, [selectedDegreeType, degreeTypes]);

  const handleCollegeChange = (collegeId, collegeObj = null) => {
    setSelectedCollege(collegeId);
    const college =
      collegeObj || colleges.find((c) => String(c.college_id) === String(collegeId));
    setCollegeName(college?.college_name || '');
    setSelectedCategory('');
    setSelectedDegreeType('');
    setSelectedCourse('');
  };

  const handleCategoryChange = (e) => {
    setSelectedCategory(e.target.value);
    setSelectedDegreeType('');
    setSelectedCourse('');
  };

  const handleDegreeTypeChange = (e) => {
    setSelectedDegreeType(e.target.value);
    setSelectedCourse('');
  };

  const handleCourseChange = (e) => {
    setSelectedCourse(e.target.value);
  };

  const isSelectionComplete =
    Boolean(selectedCollege) &&
    Boolean(selectedCategory) &&
    Boolean(selectedDegreeType) &&
    isValidCourseValue(selectedCourse);

  const validateFieldsList = (fields) => {
    const stepTouched = { ...touched };
    const nextErrors = { ...validationErrors };
    let valid = true;

    fields.forEach((field) => {
      stepTouched[field] = true;
      let val = formData[field];
      if (field === 'aadhar_number') val = val.replace(/\s/g, '');
      const err = validateField(field, val);
      if (err) {
        nextErrors[field] = err;
        valid = false;
      } else {
        delete nextErrors[field];
      }
    });

    setTouched(stepTouched);
    setValidationErrors(nextErrors);
    return valid;
  };

  const handleNextStep = () => {
    setError(null);
    if (wizardStep === 1) {
      if (!selectedCollege) {
        setError('Please choose an institution.');
        return;
      }
      if (!selectedCategory || !selectedDegreeType || !isValidCourseValue(selectedCourse)) {
        setError('Please complete your category, degree level, and course selection.');
        return;
      }
      setWizardStep(2);
      return;
    }

    if (wizardStep === 2) {
      const ok = validateFieldsList([
        'first_name',
        'last_name',
        'mobile_number',
        'date_of_birth',
        'email_id',
        'aadhar_number',
        'gender',
        'community',
      ]);
      if (!ok) {
        setError('Please check the highlighted personal fields before continuing.');
        return;
      }
      setWizardStep(3);
      return;
    }

    if (wizardStep === 3) {
      const fields = [
        'father_name',
        'father_mobile',
        'mother_name',
        'tenth_marks_percentage',
        'twelfth_marks_percentage',
      ];
      if (formData.mother_mobile) fields.push('mother_mobile');
      if (!validateFieldsList(fields)) {
        setError('Please verify parent and marks fields before continuing.');
        return;
      }
      setWizardStep(4);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (wizardStep < 4) {
      handleNextStep();
      return;
    }
    setError(null);

    if (!isSelectionComplete) {
      setError('Please complete college and course selection in Step 1.');
      setWizardStep(1);
      return;
    }

    const allRequired = [
      'first_name',
      'last_name',
      'mobile_number',
      'date_of_birth',
      'email_id',
      'aadhar_number',
      'father_name',
      'father_mobile',
      'mother_name',
      'address_line1',
      'city',
      'pincode',
      'gender',
      'community',
      'tenth_marks_percentage',
      'twelfth_marks_percentage',
    ];
    if (formData.mother_mobile) allRequired.push('mother_mobile');
    if (formData.address_line2) allRequired.push('address_line2');

    if (!validateFieldsList(allRequired)) {
      setError('Please fix any missing or invalid fields before submitting.');
      return;
    }

    setLoading(true);
    setSubmitStage('saving');
    const selectedCollegeObj = colleges.find(
      (c) => String(c.college_id) === String(selectedCollege)
    );

    const submitData = {
      first_name: formData.first_name,
      last_name: formData.last_name || '',
      mobile_number: formData.mobile_number,
      date_of_birth: formData.date_of_birth,
      email_id: formData.email_id,
      aadhar_number: formData.aadhar_number.replace(/\s/g, '') || '',
      father_name: formData.father_name || '',
      father_mobile: formData.father_mobile || '',
      mother_name: formData.mother_name || '',
      mother_mobile: formData.mother_mobile || '',
      address_line1: formData.address_line1 || '',
      address_line2: formData.address_line2 || '',
      city: formData.city,
      pincode: formData.pincode,
      course_name: selectedCourseName,
      department_name: selectedDepartment,
      college_id: String(selectedCollege),
      college_name: collegeName || selectedCollegeObj?.college_name || '',
      college_city: selectedCollegeObj?.location_city || '',
      college_state: selectedCollegeObj?.location_state || 'Tamil Nadu',
      college: String(selectedCollege),
      selected_course_id: String(selectedCourse),
      selected_category: selectedCategory,
      selected_degree_type: selectedDegreeType,
      gender: formData.gender,
      community: formData.community,
      blood_group: formData.blood_group || '',
      tenth_marks_percentage: formData.tenth_marks_percentage
        ? parseFloat(formData.tenth_marks_percentage)
        : null,
      twelfth_marks_percentage: formData.twelfth_marks_percentage
        ? parseFloat(formData.twelfth_marks_percentage)
        : null,
      has_diploma: false,
      has_ug: false,
      reference_name: formData.reference_name || '',
    };

    try {
      const result = await submitApplication(submitData);
      if (!result.success) {
        setError(result.error || 'Failed to submit application.');
        return;
      }

      const appId = result.application_id || '';
      const storage = result.storage || 'supabase';
      const safeRecord = {
        ...submitData,
        application_id: appId,
        status: 'new',
        created_at: new Date().toISOString(),
      };
      delete safeRecord.aadhar_number;

      setSubmittedAppId(appId);
      setSubmittedEmail(submitData.email_id);
      setSubmittedStorage(storage);
      setSubmittedRecord(safeRecord);
      setShowSuccessModal(true);

      downloadApplicationExcel(safeRecord)
        .then(() => setExcelStatus('downloaded'))
        .catch(() => setExcelStatus('failed'));

      if (storage === 'supabase') {
        setSubmitStage('emailing');
        setEmailStatus('sending');
        const emailResult = await sendApplicationConfirmationEmail(appId);
        setEmailStatus(emailResult.sent ? 'sent' : 'pending');
      } else {
        setEmailStatus('local');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
      setSubmitStage('idle');
    }
  };

  const handleRetryEmail = async () => {
    if (!submittedAppId || retryingEmail) return;
    setRetryingEmail(true);
    setEmailStatus('sending');
    const res = await sendApplicationConfirmationEmail(submittedAppId);
    setEmailStatus(res.sent ? 'sent' : 'pending');
    setRetryingEmail(false);
  };

  const inputClass = (name) =>
    `w-full h-11 px-3 rounded-xl border text-sm text-[#081b2f] bg-slate-50 focus:bg-white transition-colors ${
      validationErrors[name] && touched[name]
        ? 'border-rose-400 bg-rose-50/40'
        : 'border-slate-200'
    }`;

  const renderInput = (
    label,
    name,
    type = 'text',
    required = true,
    placeholder = '',
    options = null,
    customProps = {}
  ) => {
    const hasError = validationErrors[name] && touched[name];
    return (
      <div className="space-y-1">
        <label htmlFor={`field-${name}`} className="block text-xs font-bold text-[#081b2f]">
          {label} {required ? <span className="text-rose-500">*</span> : <span className="text-slate-400 font-normal">(Optional)</span>}
        </label>
        {options ? (
          <select
            id={`field-${name}`}
            name={name}
            value={formData[name]}
            onChange={handleFormChange}
            onBlur={() => handleBlur(name)}
            className={inputClass(name)}
          >
            <option value="">Select {label}</option>
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={`field-${name}`}
            type={type}
            name={name}
            value={formData[name]}
            onChange={handleFormChange}
            onBlur={() => handleBlur(name)}
            placeholder={placeholder}
            className={inputClass(name)}
            {...customProps}
          />
        )}
        {hasError && (
          <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
            <FaExclamationCircle aria-hidden="true" /> {validationErrors[name]}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {showSuccessModal && (
          <div className="fixed inset-0 z-50 bg-[#081b2f]/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="corner-frame-card max-w-md w-full p-6 sm:p-8 text-center space-y-4"
            >
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto text-3xl ${
                submittedStorage === 'supabase'
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-amber-100 text-amber-600'
              }`}>
                {submittedStorage === 'supabase' ? <FaCheckCircle /> : <FaExclamationCircle />}
              </div>
              <h2 className="text-2xl font-extrabold text-[#081b2f]">
                {submittedStorage === 'supabase'
                  ? 'Application Submitted!'
                  : 'Saved in Preview Mode'}
              </h2>
              {submittedAppId && (
                <p className="font-mono text-xs font-bold text-[#2459dc]">
                  Reference: {submittedAppId}
                </p>
              )}

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-left space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5">
                  {submittedStorage === 'supabase' ? (
                    <FaCheckCircle className="text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <FaExclamationCircle className="text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
                  )}
                  <div>
                    <div className="font-bold text-[#081b2f]">
                      {submittedStorage === 'supabase'
                        ? '1. Application Saved'
                        : '1. Saved Locally Only (Not in Supabase)'}
                    </div>
                    <div className="text-slate-600">
                      {submittedStorage === 'supabase'
                        ? 'Your admission details have been recorded securely.'
                        : 'Saved in your browser because real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values are not configured yet.'}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/80">
                  <FaEnvelope
                    className={`mt-0.5 shrink-0 ${
                      emailStatus === 'sent'
                        ? 'text-emerald-600'
                        : emailStatus === 'sending'
                          ? 'text-[#2459dc]'
                          : 'text-amber-600'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-[#081b2f]">
                      2. Confirmation Email
                    </div>
                    <div className="text-slate-600 break-words">
                      {emailStatus === 'sending' &&
                        `Sending confirmation email to ${submittedEmail}...`}
                      {emailStatus === 'sent' &&
                        `Sent to ${submittedEmail}. Please check your inbox and spam folder.`}
                      {emailStatus === 'pending' &&
                        `Your application is saved, but email delivery to ${submittedEmail} is pending.`}
                      {emailStatus === 'local' &&
                        'Email delivery activates once Supabase and the email function are connected.'}
                    </div>
                    {emailStatus === 'pending' && submittedStorage === 'supabase' && (
                      <button
                        type="button"
                        onClick={handleRetryEmail}
                        disabled={retryingEmail}
                        className="mt-2 px-3 py-1.5 rounded-lg bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white font-semibold transition-colors"
                      >
                        {retryingEmail ? 'Sending...' : 'Retry Email'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/80">
                  <FaFileExcel
                    className={`mt-0.5 shrink-0 ${
                      excelStatus === 'downloaded' ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-[#081b2f]">3. Excel File (.xlsx)</div>
                    <div className="text-slate-600">
                      {excelStatus === 'downloaded'
                        ? `LevelUp_Application_${submittedAppId || 'record'}.xlsx downloaded automatically.`
                        : excelStatus === 'failed'
                          ? 'Automatic download was blocked by the browser. Use the button below.'
                          : 'Preparing Excel copy...'}
                    </div>
                    {submittedRecord && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadApplicationExcel(submittedRecord)
                            .then(() => setExcelStatus('downloaded'))
                            .catch(() => setExcelStatus('failed'))
                        }
                        className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <FaFileExcel aria-hidden="true" />
                        Download Excel (.xlsx)
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowSuccessModal(false);
                    navigate('/my-applications');
                  }}
                  className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-semibold text-[#081b2f]"
                >
                  Track Application
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSuccessModal(false);
                    navigate('/', {
                      state: { success: true, message: 'Application submitted successfully!' },
                    });
                  }}
                  className="min-h-[44px] rounded-xl bg-[#0e3447] text-white text-xs font-semibold"
                >
                  Return Home
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Dark Sculpted Banner Header */}
        <section className="dark-sculpt-band rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[var(--depth-md)]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
              Admission Application
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Apply in 4 Guided Steps
            </h1>
          </div>
          <div className="bg-white/10 border border-white/20 rounded-2xl px-4 py-2 text-center self-start sm:self-auto tabular-nums">
            <span className="text-xs text-slate-300">Step</span>{' '}
            <strong className="text-lg text-amber-300 font-extrabold">{wizardStep}</strong>
            <span className="text-xs text-slate-300"> / 4</span>
          </div>
        </section>

        {!isSupabaseConfigured && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
            <FaExclamationCircle className="text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <strong className="font-bold">Supabase is not connected yet.</strong>{' '}
              {supabaseConfigIssue === 'placeholder'
                ? 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY still contain placeholder values. Replace them with your real Supabase Project URL and anon key so applications save to the database.'
                : supabaseConfigIssue === 'service_role_key'
                  ? 'VITE_SUPABASE_ANON_KEY is set to a service_role key. Replace it with your public anon/publishable key.'
                  : supabaseConfigIssue === 'invalid_url'
                    ? 'VITE_SUPABASE_URL is not a valid URL. Check your environment variables.'
                    : 'Set real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values to store applications in Supabase.'}{' '}
              Submissions are currently saved in browser preview storage only.
            </div>
          </div>
        )}

        {/* Horizontal Step Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {WIZARD_STEPS.map((step) => {
            const active = wizardStep === step.id;
            const completed = wizardStep > step.id;
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  if (step.id < wizardStep || (step.id === 2 && isSelectionComplete)) {
                    setWizardStep(step.id);
                  }
                }}
                className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-2.5 ${
                  active
                    ? 'bg-white border-[#0e3447] shadow-md'
                    : completed
                      ? 'bg-[#eef3ff] border-[#2459dc]/30 text-[#081b2f]'
                      : 'bg-white/70 border-slate-200 text-slate-500'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs shrink-0 ${
                    active
                      ? 'bg-[#0e3447] text-amber-300'
                      : completed
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {completed ? <FaCheckCircle /> : <Icon />}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Step 0{step.id}
                  </div>
                  <div className="text-xs font-extrabold text-[#081b2f] truncate">{step.title}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Wizard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleSubmit} noValidate className="lg:col-span-8 corner-frame-card p-5 sm:p-7 space-y-5">
            {wizardStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-lg font-extrabold text-[#081b2f]">1. Institution &amp; Programme</h2>
                  <span className="text-xs text-slate-500">Required</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <CollegeSelect
                    colleges={colleges}
                    value={selectedCollege}
                    onChange={handleCollegeChange}
                    label="Filter & Choose College"
                    placeholder="Search college name..."
                    required
                  />

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#081b2f]">
                      Programme Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedCategory}
                      onChange={handleCategoryChange}
                      disabled={!selectedCollege || loadingFields.categories}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#081b2f] disabled:opacity-50"
                    >
                      <option value="">-- Choose Category --</option>
                      {categories.map((cat) => (
                        <option key={cat.code} value={cat.code}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#081b2f]">
                      Degree Level <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedDegreeType}
                      onChange={handleDegreeTypeChange}
                      disabled={!selectedCategory || loadingFields.degreeTypes}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#081b2f] disabled:opacity-50"
                    >
                      <option value="">-- Choose Degree Level --</option>
                      {degreeTypes.map((deg) => (
                        <option key={deg.code} value={deg.code}>
                          {deg.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#081b2f]">
                      Course Specialisation <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedCourse}
                      onChange={handleCourseChange}
                      disabled={!selectedDegreeType || loadingFields.courses}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#081b2f] disabled:opacity-50"
                    >
                      <option value="">-- Choose Course --</option>
                      {courses.map((course, idx) => {
                        const cid = resolveCourseId(course);
                        if (!cid) return null;
                        return (
                          <option key={`c-${cid}-${idx}`} value={String(cid)}>
                            {course.course_name} ({course.course_code})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="field-reference_name" className="block text-xs font-bold text-[#081b2f]">
                      Reference Name <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="field-reference_name"
                      type="text"
                      name="reference_name"
                      value={formData.reference_name || ''}
                      onChange={handleFormChange}
                      placeholder="Advisor or friend reference"
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-lg font-extrabold text-[#081b2f]">2. Personal Details</h2>
                  <span className="text-xs text-slate-500">All fields verified</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {renderInput('First Name', 'first_name', 'text', true, 'Enter first name')}
                  {renderInput('Last Name', 'last_name', 'text', true, 'Enter last name')}
                  {renderInput('Mobile Number', 'mobile_number', 'tel', true, '10-digit mobile number')}
                  {renderInput('Email ID', 'email_id', 'email', true, 'name@example.com')}
                  {renderInput('Date of Birth', 'date_of_birth', 'date', true, 'YYYY-MM-DD', null, {
                    max: dateLimits.max,
                    min: dateLimits.min,
                  })}
                  {renderInput('Aadhar Number', 'aadhar_number', 'text', true, 'XXXX XXXX XXXX')}
                  {renderInput('Gender', 'gender', 'select', true, '', [
                    { value: 'male', label: 'Male' },
                    { value: 'female', label: 'Female' },
                    { value: 'other', label: 'Other' },
                  ])}
                  {renderInput('Community', 'community', 'select', true, '', [
                    { value: 'OC', label: 'OC' },
                    { value: 'BC', label: 'BC' },
                    { value: 'MBC', label: 'MBC' },
                    { value: 'SC', label: 'SC' },
                    { value: 'ST', label: 'ST' },
                    { value: 'SCA', label: 'SCA' },
                    { value: 'BCM', label: 'BCM' },
                    { value: 'DNC', label: 'DNC' },
                  ])}
                  {renderInput('Blood Group', 'blood_group', 'select', false, '', [
                    { value: 'A+', label: 'A+' },
                    { value: 'A-', label: 'A-' },
                    { value: 'B+', label: 'B+' },
                    { value: 'B-', label: 'B-' },
                    { value: 'AB+', label: 'AB+' },
                    { value: 'AB-', label: 'AB-' },
                    { value: 'O+', label: 'O+' },
                    { value: 'O-', label: 'O-' },
                  ])}
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-lg font-extrabold text-[#081b2f]">3. Parents &amp; Academic Marks</h2>
                  <span className="text-xs text-slate-500">Enter 0 if 12th pending</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {renderInput("Father's Name", 'father_name', 'text', true, "Enter father's name")}
                  {renderInput("Father's Mobile", 'father_mobile', 'tel', true, '10-digit mobile number')}
                  {renderInput("Mother's Name", 'mother_name', 'text', true, "Enter mother's name")}
                  {renderInput("Mother's Mobile", 'mother_mobile', 'tel', false, '10-digit mobile number')}
                  {renderInput('10th Percentage', 'tenth_marks_percentage', 'text', true, 'e.g. 88.5')}
                  {renderInput('12th Percentage', 'twelfth_marks_percentage', 'text', true, 'e.g. 91.0 (or 0 if awaited)')}
                </div>
              </div>
            )}

            {wizardStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-lg font-extrabold text-[#081b2f]">4. Address &amp; Final Review</h2>
                  <span className="text-xs text-slate-500">Final step</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {renderInput('Address Line 1', 'address_line1', 'text', true, 'Street / House name')}
                  {renderInput('Address Line 2', 'address_line2', 'text', false, 'Area / Locality')}
                  {renderInput('City / District', 'city', 'text', true, 'Enter district name')}
                  {renderInput('Pincode', 'pincode', 'text', true, '6-digit pincode', null, {
                    maxLength: 6,
                  })}
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-[#081b2f] uppercase tracking-wider text-[11px]">
                    Application Summary Preview
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-slate-600">
                    <div>
                      <strong className="text-[#081b2f]">Applicant:</strong> {formData.first_name}{' '}
                      {formData.last_name}
                    </div>
                    <div>
                      <strong className="text-[#081b2f]">Mobile:</strong> {formData.mobile_number}
                    </div>
                    <div>
                      <strong className="text-[#081b2f]">Institution:</strong> {collegeName}
                    </div>
                    <div>
                      <strong className="text-[#081b2f]">Course:</strong> {selectedCourseName}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              {wizardStep > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setWizardStep((prev) => prev - 1);
                  }}
                  className="min-h-[44px] px-5 rounded-full border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#081b2f] inline-flex items-center gap-2"
                >
                  <FaArrowLeft className="text-xs" aria-hidden="true" /> Previous
                </button>
              ) : (
                <span className="text-xs text-slate-500">All fields encrypted &amp; secure</span>
              )}

              {wizardStep < 4 ? (
                <button
                  key="wizard-continue"
                  type="button"
                  onClick={handleNextStep}
                  className="min-h-[44px] px-6 rounded-full bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  Continue <FaArrowRight className="text-xs" aria-hidden="true" />
                </button>
              ) : (
                <button
                  key="wizard-submit"
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] px-7 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  {loading
                    ? submitStage === 'emailing'
                      ? 'Sending Email...'
                      : 'Submitting...'
                    : 'Submit Application'}{' '}
                  <FaArrowRight className="text-xs" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>

          {/* Compact Live Selection Summary Side Panel */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[var(--depth-md)] overflow-hidden">
              <div className="relative h-36">
                <SafeImage
                  src={campusImages.emblem}
                  alt="Academic admission planning desk"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f]/90 via-[#081b2f]/35 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Live Selection Summary
                  </p>
                  <p className="text-sm font-extrabold leading-snug">
                    {collegeName || 'Choose your college in Step 1'}
                  </p>
                </div>
              </div>

              <div className="p-4 divide-y divide-slate-100 text-xs">
                <div className="flex justify-between gap-2 py-2.5">
                  <span className="text-slate-500">Category</span>
                  <span className="font-bold text-[#081b2f] text-right">
                    {selectedCategoryName || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <span className="text-slate-500">Degree</span>
                  <span className="font-bold text-[#081b2f] text-right">
                    {selectedDegreeTypeName || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <span className="text-slate-500">Course</span>
                  <span className="font-bold text-[#081b2f] text-right line-clamp-2">
                    {selectedCourseName || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-2.5">
                  <span className="text-slate-500">Applicant</span>
                  <span className="font-bold text-[#081b2f] text-right">
                    {formData.first_name
                      ? `${formData.first_name} ${formData.last_name}`.trim()
                      : 'Not entered yet'}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default ApplicationForm;