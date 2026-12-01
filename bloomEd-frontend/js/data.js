
// ===================== APPLICATION STATE =====================
const store = {
    currentUser: null,
    currentRole: null,
    currentPage: 'dashboard',
    students: [],
    studentEnrollmentHistory: [],
    teachers: [],
    classes: [],
    assignments: [],
    assignmentSubmissions: [],
    lessonNotes: [],
    grades: [],
    lessonPlans: [],
    fees: [],
    invoices: [],
    payments: [],
    borrowedBooks: [],
    libraryBooks: [],
    timetable: {},
    announcements: [],
    messages: [],
    notifications: [],
    dailyAttendance: {},
    settings: {
        schoolName: '',
        schoolLogoData: '',
        primaryColor: '#16a34a',
        academicYear: '',
        emailNotifications: false,
        smsNotifications: false,
        onlinePayments: false,
        lateFeePenalty: false
    }
};

const isLocalFrontend = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_BASE_URL = window.bloomEd_API_URL
    || (isLocalFrontend ? 'http://localhost:5000/api' : 'https://edulars-api.onrender.com/api');
const API_TOKEN_KEY = 'bloomEd.accessToken';
const ADMIN_ACCESS_FEATURE_LABELS = {
    student_directory: 'Student directory',
    teacher_directory: 'Teacher directory',
    class_management: 'Class management',
    academics: 'Academics',
    finance: 'Finance',
    reports: 'Reports',
    school_life: 'School life'
};

function getSchoolColorPalette(color) {
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
        color = '#16a34a';
    }
    const base = color.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16));
    const mix = (target, amount) => base.map(channel => Math.round(channel * (1 - amount) + target * amount));
    const shades = {
        50: mix(255, 0.95),
        100: mix(255, 0.85),
        200: mix(255, 0.68),
        300: mix(255, 0.48),
        400: mix(255, 0.25),
        500: mix(255, 0.1),
        600: base,
        700: mix(0, 0.14),
        800: mix(0, 0.27),
        900: mix(0, 0.4)
    };
    return Object.fromEntries(Object.entries(shades).map(([shade, channels]) => [
        shade,
        channels.join(' ')
    ]));
}

function applySchoolTheme(color = store.settings.primaryColor) {
    const palette = getSchoolColorPalette(color);
    for (const [shade, rgb] of Object.entries(palette)) {
        document.documentElement.style.setProperty(`--school-primary-${shade}`, rgb);
    }
}

function applySchoolBranding() {
    const name = store.settings.schoolName.trim() || 'bloomEd';
    const nameElement = document.getElementById('schoolBrandName');
    const mark = document.getElementById('schoolBrandMark');
    const logo = document.getElementById('schoolBrandLogo');
    const placeholder = document.getElementById('schoolBrandPlaceholder');
    if (!nameElement || !mark || !logo || !placeholder) return;

    nameElement.textContent = name;
    if (store.settings.schoolLogoData) {
        const logoData = store.settings.schoolLogoData;
        logo.onerror = () => {
            if (logo.src !== logoData) return;
            logo.classList.add('hidden');
            placeholder.classList.remove('hidden');
            mark.classList.remove('bg-white');
            mark.classList.add('bg-primary-600');
        };
        logo.src = logoData;
        logo.alt = `${name} logo`;
        logo.classList.remove('hidden');
        placeholder.classList.add('hidden');
        mark.classList.remove('bg-primary-600');
        mark.classList.add('bg-white');
    } else {
        logo.onerror = null;
        logo.removeAttribute('src');
        logo.alt = '';
        logo.classList.add('hidden');
        placeholder.classList.remove('hidden');
        mark.classList.remove('bg-white');
        mark.classList.add('bg-primary-600');
    }
}

async function apiRequest(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }
    const token = sessionStorage.getItem(API_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers
        });
    } catch (error) {
        throw new Error(`Could not reach the bloomEd API at ${API_BASE_URL}. Check that the backend is running and CORS allows this frontend.`);
    }

    const body = await response.json().catch(() => null);
    if (!response.ok) {
        if (response.status === 401 && path !== '/auth/login') {
            sessionStorage.removeItem(API_TOKEN_KEY);
        }
        throw new Error(body?.message || `API request failed with HTTP ${response.status}`);
    }
    return body;
}

async function loadStoreData() {
    const delegatedAdminMode = store.currentUser?.role === 'teacher' && store.currentRole === 'admin';
    const delegatedFeatures = new Set(store.currentUser?.delegatedFeatures || []);
    const paths = delegatedAdminMode ? {
        settings: '/settings'
    } : {
        students: '/students',
        teachers: '/teachers',
        classes: '/classes',
        assignments: '/assignments',
        grades: '/academics/grades',
        lessonPlans: '/academics/lesson-plans',
        attendance: '/academics/attendance',
        announcements: '/school-life/announcements',
        libraryBooks: '/school-life/library',
        borrowedBooks: '/school-life/library/borrowed',
        timetable: '/school-life/timetable',
        messages: '/school-life/messages',
        settings: '/settings'
    };
    if (delegatedAdminMode) {
        if (delegatedFeatures.has('student_directory')) {
            Object.assign(paths, { students: '/students', classes: '/classes' });
        }
        if (delegatedFeatures.has('teacher_directory')) {
            Object.assign(paths, { teachers: '/teachers', classes: '/classes' });
        }
        if (delegatedFeatures.has('class_management')) {
            paths.classes = '/classes';
            paths.teachers = '/teachers';
            paths.students = '/students';
        }
        if (delegatedFeatures.has('academics')) {
            Object.assign(paths, {
                students: '/students',
                teachers: '/teachers',
                classes: '/classes',
                assignments: '/assignments',
                grades: '/academics/grades',
                lessonPlans: '/academics/lesson-plans',
                attendance: '/academics/attendance',
                assignmentSubmissions: '/assignment-submissions'
            });
        }
        if (delegatedFeatures.has('finance')) {
            Object.assign(paths, {
                classes: '/classes',
                students: '/students',
                fees: '/finance/fees',
                payments: '/finance/payments',
                invoices: '/finance/invoices'
            });
        }
        if (delegatedFeatures.has('reports')) {
            Object.assign(paths, {
                reports: '/reports',
                students: '/students',
                grades: '/academics/grades',
                fees: '/finance/fees'
            });
        }
        if (delegatedFeatures.has('school_life')) {
            Object.assign(paths, {
                announcements: '/school-life/announcements',
                libraryBooks: '/school-life/library',
                borrowedBooks: '/school-life/library/borrowed',
                timetable: '/school-life/timetable',
                messages: '/school-life/messages',
                classes: '/classes',
                teachers: '/teachers'
            });
        }
    } else {
        if (['admin', 'student', 'parent'].includes(store.currentRole)) {
            paths.fees = '/finance/fees';
        }
        if (['admin', 'parent'].includes(store.currentRole)) {
            paths.payments = '/finance/payments';
            paths.invoices = '/finance/invoices';
        }
        if (store.currentRole === 'admin') {
            paths.reports = '/reports';
        }
        if (['admin', 'teacher', 'student'].includes(store.currentRole)) {
            paths.assignmentSubmissions = '/assignment-submissions';
        }
    }

    const keys = Object.keys(paths);
    const results = await Promise.all(keys.map(key =>
        apiRequest(paths[key]).then(value => ({ key, value }))
    ));
    const records = Object.fromEntries(results.map(({ key, value }) => [key, value]));

    store.classes = (records.classes || []).map(item => ({ ...item, grade: item.grade || item.name }));
    store.teachers = (records.teachers || []).filter(item => item.status !== 'inactive').map(item => ({
        ...item,
        email: item.email || '',
        classes: item.classNames || []
    }));
    store.students = (records.students || []).filter(item => item.status !== 'inactive').map(item => {
        const classroom = store.classes.find(entry => entry.name === item.className);
        return {
            ...item,
            grade: item.gradeLevel,
            section: classroom?.section || '',
            classId: classroom?.id || '',
            parent: item.parent || item.parentName || '',
            parentEmail: item.parentEmail || '',
            attendance: Number(item.attendance || 0)
        };
    });
    store.assignments = (records.assignments || []).map(item => ({ ...item, class: item.className }));
    store.assignmentSubmissions = records.assignmentSubmissions || [];
    store.grades = records.grades || [];
    store.lessonPlans = (records.lessonPlans || []).map(item => ({
        ...item,
        class: item.className,
        classId: store.classes.find(classroom => classroom.name === item.className)?.id || '',
        title: item.title || item.topic,
        date: item.date || item.week || '',
        teacher: item.teacherName,
        teacherId: item.teacherUserId
    }));
    store.dailyAttendance = {};
    for (const item of records.attendance || []) {
        (store.dailyAttendance[item.date] ||= []).push(item);
    }
    store.announcements = (records.announcements || []).map(item => ({
        ...item,
        content: item.content || item.message,
        author: item.author || item.createdByName || 'School administration',
        priority: item.priority || 'Normal',
        audience: item.audience || 'All'
    }));
    store.libraryBooks = (records.libraryBooks || []).map(item => ({
        ...item,
        copies: item.copies ?? item.availableCopies ?? 0,
        available: item.available ?? item.availableCopies ?? 0
    }));
    store.timetable = {};
    for (const item of records.timetable || []) {
        (store.timetable[item.day] ||= []).push({
            ...item,
            time: item.time || item.period,
            room: item.room || ''
        });
    }
    store.messages = (records.messages || []).map(item => ({ ...item, from: item.sender, to: item.recipientUserId }));
    store.settings = { ...store.settings, ...(records.settings || {}) };
    store.settings.primaryColor = store.settings.primaryColor || '#16a34a';
    applySchoolTheme(store.settings.primaryColor);
    applySchoolBranding();
    store.fees = (records.fees || []).map(item => ({
        ...item,
        type: item.type || item.term,
        dueDate: item.dueDate || '',
        amount: Number(item.amount || 0),
        paid: Number(item.paid || 0),
        balance: Number(item.balance || 0)
    }));
    store.payments = records.payments || [];
    store.invoices = records.invoices || [];
    store.borrowedBooks = records.borrowedBooks || [];
    store.reports = records.reports || [];
}

// ===================== ROLE-BASED SIDEBAR MENUS =====================
const menuConfig = {
    admin: [
        { id: 'dashboard', icon: 'fa-tachometer-alt', label: 'Dashboard' },
        { id: 'students', icon: 'fa-user-graduate', label: 'Students' },
        { id: 'teachers', icon: 'fa-chalkboard-teacher', label: 'Teachers' },
        { id: 'classes', icon: 'fa-school', label: 'Classes' },
        { id: 'classFees', icon: 'fa-money-bill-wave', label: 'Class Fees' },
        { id: 'gradeEntry', icon: 'fa-clipboard-check', label: 'Record Grades' },
        { id: 'lessonPlans', icon: 'fa-book-open', label: 'View Lesson Plans' },
        { id: 'fees', icon: 'fa-dollar-sign', label: 'Fees & Payments' },
        { id: 'library', icon: 'fa-book', label: 'Library' },
        { id: 'timetable', icon: 'fa-calendar-alt', label: 'Timetable' },
        { id: 'announcements', icon: 'fa-bullhorn', label: 'Announcements' },
        { id: 'reports', icon: 'fa-file-alt', label: 'Reports' },
        { id: 'settings', icon: 'fa-cog', label: 'Settings' }
    ],
    teacher: [
        { id: 'dashboard', icon: 'fa-tachometer-alt', label: 'Dashboard' },
        { id: 'writeLessonNote', icon: 'fa-file-word', label: 'Write Lesson Note' },
        { id: 'myClasses', icon: 'fa-school', label: 'My Classes' },
        { id: 'teacherAttendance', icon: 'fa-clipboard-check', label: 'Attendance' },
        { id: 'teacherAssignments', icon: 'fa-tasks', label: 'Assignments' },
        { id: 'gradeEntry', icon: 'fa-clipboard-check', label: 'Record Grades' },
        { id: 'lessonPlans', icon: 'fa-book-open', label: 'Lesson Plans' },
        { id: 'myStudents', icon: 'fa-user-graduate', label: 'My Students' },
        { id: 'announcements', icon: 'fa-bullhorn', label: 'Announcements' },
        { id: 'reports', icon: 'fa-file-alt', label: 'Report Cards' }
    ],
    student: [
        { id: 'dashboard', icon: 'fa-tachometer-alt', label: 'Dashboard' },
        { id: 'studentAssignments', icon: 'fa-tasks', label: 'My Assignments' },
        { id: 'grades', icon: 'fa-chart-line', label: 'My Grades' },
        { id: 'timetable', icon: 'fa-calendar-alt', label: 'Timetable' },
        { id: 'lessonPlans', icon: 'fa-book-open', label: 'Lesson Plans' },
        { id: 'attendance', icon: 'fa-clipboard-check', label: 'My Attendance' },
        { id: 'library', icon: 'fa-book', label: 'Library' },
        { id: 'fees', icon: 'fa-dollar-sign', label: 'Fees & Payments' },
        { id: 'announcements', icon: 'fa-bullhorn', label: 'Announcements' }
    ],
    parent: [
        { id: 'dashboard', icon: 'fa-tachometer-alt', label: 'Dashboard' },
        { id: 'childProfile', icon: 'fa-user-graduate', label: 'Child Profile' },
        { id: 'academicPerformance', icon: 'fa-chart-line', label: 'Academic Performance' },
        { id: 'attendance', icon: 'fa-clipboard-check', label: 'Attendance' },
        { id: 'fees', icon: 'fa-dollar-sign', label: 'Fees & Payments' },
        { id: 'announcements', icon: 'fa-bullhorn', label: 'Announcements' },
        { id: 'teacherMessages', icon: 'fa-comments', label: 'Teacher Messages' }
    ]
};

function getTeacherAssignedClasses(teacher = store.currentUser) {
    if (!teacher) return [];
    const teacherRecord = store.teachers.find(item =>
        (teacher.id && item.id === teacher.id)
        || (teacher.email && item.email?.toLowerCase() === teacher.email.toLowerCase())
        || item.name === teacher.name
    ) || teacher;
    const assignedNames = teacherRecord.classes || [];
    return store.classes.filter(classroom =>
        classroom.teacherId === teacherRecord.id
        || Boolean(teacherRecord.email && classroom.teacherEmail?.toLowerCase() === teacherRecord.email.toLowerCase())
        || classroom.teacher === teacherRecord.name
        || (
            !classroom.teacherId
            && !classroom.teacherEmail
            && !classroom.teacher
            && assignedNames.includes(classroom.name)
        )
    );
}

function getTeacherAssignedStudents(teacher = store.currentUser) {
    const assignedClassIds = new Set(getTeacherAssignedClasses(teacher).map(classroom => classroom.id));
    return store.students.filter(student => assignedClassIds.has(student.classId));
}

function saveTeacherClassAssignments(teacher, classNames) {
    teacher.classes = [...new Set(classNames)];
}
