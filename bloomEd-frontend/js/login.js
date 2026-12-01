// ===================== AUTHENTICATION SCREENS =====================
let loginMode = 'admin';

function showAuthScreen(screenId) {
    ['welcomeScreen', 'loginScreen'].forEach(id => {
        document.getElementById(id).classList.toggle('hidden', id !== screenId);
    });
    const landingSections = document.getElementById('landingSections');
    if (landingSections) landingSections.classList.toggle('hidden', screenId !== 'welcomeScreen');
    closeMobileNav();
    revealAuthScreen();
}

// Replays the single entrance transition (see .auth-ready in main.html) every
// time a screen is shown, so the text, button and sign-in card always ease in.
function revealAuthScreen() {
    const experience = document.getElementById('authExperience');
    if (!experience) return;
    experience.classList.remove('auth-ready');
    void experience.offsetWidth; // force a reflow so the transition restarts
    requestAnimationFrame(() => experience.classList.add('auth-ready'));
}

// The walking students are decoration. Every figure keeps its own little move,
// so the row reads as a crowd instead of one sliding band:
//   look  - the mortarboard graduate turns left and right
//   jump  - the front-facing child bounces in place
//   walk  - a side-on walker plods along
//   run   - a side-on walker jogs ahead
// Each move is a transform-only keyframe (see main.html), so it stays on the
// compositor thread. The list is repeated so the track can shuttle a full
// half-width and restart without a visible seam.
const STUDENT_WALKERS = [
    ['fa-person-walking', 'tall', '', 'run'],
    ['fa-child', 'short', 'teal', 'jump'],
    ['fa-user-graduate', '', '', 'look'],
    ['fa-person-walking', 'short', 'teal', 'walk'],
    ['fa-child', 'short', 'deep', 'jump'],
    ['fa-user-graduate', 'tall', 'teal', 'look'],
    ['fa-person-walking', '', 'deep', 'run'],
    ['fa-child', 'short', '', 'jump']
];

function buildStudentWalkers() {
    const track = document.querySelector('.walker-track');
    if (!track || track.childElementCount) return;
    const repeats = 6;
    let markup = '';
    for (let repeat = 0; repeat < repeats; repeat += 1) {
        markup += STUDENT_WALKERS.map(([icon, size, tone, move], index) => {
            // Stagger per figure and per repeat so no two figures ever fall into
            // step, then wrap the delay so it reads as an offset and not a wait.
            const delay = ((index * 0.19 + repeat * 0.31) % 1.9).toFixed(2);
            return `<span class="walker ${size} ${tone} ${move}" style="animation-delay:${delay}s"><i class="fas ${icon}" aria-hidden="true"></i></span>`;
        }).join('');
    }
    track.innerHTML = markup;
}

function showWelcomeScreen() {
    showAuthScreen('welcomeScreen');
}

function showLandingSection(sectionId) {
    closeMobileNav();
    showAuthScreen('welcomeScreen');
    const section = document.getElementById(sectionId);
    if (!section) return;
    requestAnimationFrame(() => section.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start'
    }));
}

function toggleMobileNav() {
    const menu = document.getElementById('mobileNavMenu');
    const button = document.getElementById('mobileNavButton');
    const icon = document.getElementById('mobileNavIcon');
    if (!menu || !button || !icon) return;
    const isOpen = !menu.classList.contains('hidden');
    menu.classList.toggle('hidden', isOpen);
    button.setAttribute('aria-expanded', String(!isOpen));
    button.setAttribute('aria-label', isOpen ? 'Open navigation menu' : 'Close navigation menu');
    icon.classList.toggle('fa-bars', isOpen);
    icon.classList.toggle('fa-xmark', !isOpen);
}

function closeMobileNav() {
    const menu = document.getElementById('mobileNavMenu');
    const button = document.getElementById('mobileNavButton');
    const icon = document.getElementById('mobileNavIcon');
    if (!menu || !button || !icon) return;
    menu.classList.add('hidden');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'Open navigation menu');
    icon.classList.add('fa-bars');
    icon.classList.remove('fa-xmark');
}

function showLoginScreen() {
    showAuthScreen('loginScreen');
    document.getElementById(loginMode === 'admin' ? 'loginEmail' : 'loginCommunitySchoolId').focus();
}

function setLoginMode(mode) {
    loginMode = ['admin', 'teacher', 'student', 'parent'].includes(mode) ? mode : 'admin';
    const isAdmin = loginMode === 'admin';
    const adminFields = document.getElementById('loginAdminFields');
    const communityFields = document.getElementById('loginCommunityFields');
    adminFields.classList.toggle('hidden', !isAdmin);
    communityFields.classList.toggle('hidden', isAdmin);
    adminFields.querySelectorAll('input').forEach(input => {
        input.disabled = !isAdmin;
        input.required = isAdmin;
    });
    communityFields.querySelectorAll('input').forEach(input => {
        input.disabled = isAdmin;
        input.required = !isAdmin;
    });
    const adminOption = document.getElementById('loginAdminOption');
    const teacherOption = document.getElementById('loginTeacherOption');
    adminOption.setAttribute('aria-pressed', String(isAdmin));
    teacherOption.setAttribute('aria-pressed', String(loginMode === 'teacher'));
    adminOption.classList.toggle('bg-white', isAdmin);
    adminOption.classList.toggle('text-primary-700', isAdmin);
    adminOption.classList.toggle('font-bold', isAdmin);
    adminOption.classList.toggle('text-slate-500', !isAdmin);
    teacherOption.classList.toggle('bg-white', loginMode === 'teacher');
    teacherOption.classList.toggle('text-primary-700', loginMode === 'teacher');
    teacherOption.classList.toggle('font-bold', loginMode === 'teacher');
    teacherOption.classList.toggle('text-slate-500', loginMode !== 'teacher');
    document.getElementById('loginOtherRole').value =
        loginMode === 'student' || loginMode === 'parent' ? loginMode : '';
    document.getElementById('loginPasswordLabel').textContent = isAdmin ? 'Password' : 'Personal ID (password)';
    document.getElementById('loginHelpText').textContent = isAdmin
        ? 'Use your email, school ID, administrator ID, and password.'
        : 'Use your school ID as the username and the personal login ID provided by your school administrator as the password.';
}

function showLoginError(message) {
    const errorMessage = document.getElementById('loginError');
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

function toggleLoginPassword() {
    const passwordInput = document.getElementById('loginPassword');
    const toggleButton = document.getElementById('loginPasswordToggle');
    const icon = document.getElementById('loginPasswordToggleIcon');
    const isVisible = passwordInput.type === 'text';
    passwordInput.type = isVisible ? 'password' : 'text';
    toggleButton.setAttribute('aria-label', isVisible ? 'Show password' : 'Hide password');
    toggleButton.setAttribute('aria-pressed', String(!isVisible));
    icon.classList.toggle('fa-eye', isVisible);
    icon.classList.toggle('fa-eye-slash', !isVisible);
    passwordInput.focus();
}

async function updateSchoolBranding() {
    const branding = await apiRequest('/auth/branding');
    document.getElementById('loginSchoolName').textContent = branding.schoolName || 'bloomEd';
    const logo = document.getElementById('schoolLogo');
    const placeholder = document.getElementById('schoolLogoPlaceholder');
    if (branding.schoolLogoData) {
        logo.src = branding.schoolLogoData;
        logo.classList.remove('hidden');
        placeholder.classList.add('hidden');
    } else {
        logo.removeAttribute('src');
        logo.classList.add('hidden');
        placeholder.classList.remove('hidden');
    }
}

async function initializeAuthExperience() {
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    setLoginMode('admin');
    buildStudentWalkers();
    // Reveal the welcome screen straight away so the walk and the entrance
    // transition never wait on the branding request below.
    showWelcomeScreen();
    try {
        await updateSchoolBranding();
    } catch (error) {
        console.error('Unable to load public school branding.', error);
    }
}

// ===================== AUTHENTICATION AND SESSION STARTUP =====================
async function handleLogin(event) {
    event.preventDefault();
    const errorMessage = document.getElementById('loginError');
    errorMessage.textContent = '';
    errorMessage.classList.add('hidden');
    const password = document.getElementById('loginPassword').value;
    const submitButton = document.getElementById('loginSubmit');
    const credentials = loginMode === 'admin'
        ? {
            accountType: 'admin',
            email: document.getElementById('loginEmail').value.trim().toLowerCase(),
            schoolId: document.getElementById('loginSchoolId').value.trim(),
            adminId: document.getElementById('loginAdminId').value.trim(),
            password
        }
        : {
            accountType: 'community',
            schoolId: document.getElementById('loginCommunitySchoolId').value.trim().toUpperCase(),
            password
        };
    submitButton.disabled = true;

    try {
        const result = await apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials)
        });
        sessionStorage.setItem(API_TOKEN_KEY, result.token);
        store.currentUser = result.user;
        store.currentRole = result.user.role;
        await loadStoreData();

        document.getElementById('authExperience').classList.add('hidden');
        document.getElementById('mainApp').classList.remove('hidden');
        document.getElementById('userName').textContent = result.user.name;
        document.getElementById('userRole').textContent = result.user.role.charAt(0).toUpperCase() + result.user.role.slice(1);
        const avatarColor = store.settings.primaryColor.replace('#', '');
        document.getElementById('userAvatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(result.user.name)}&background=${avatarColor}&color=fff`;

        renderSidebar();
        navigateTo('dashboard');
        renderActivityPanels();
    } catch (error) {
        sessionStorage.removeItem(API_TOKEN_KEY);
        store.currentUser = null;
        store.currentRole = null;
        showLoginError(error.message);
    } finally {
        submitButton.disabled = false;
    }
}

// ===================== SESSION END =====================
function logout() {
    document.getElementById('mainApp').classList.add('hidden');
    document.getElementById('authExperience').classList.remove('hidden');
    showWelcomeScreen();
    store.currentUser = null;
    store.currentRole = null;
    sessionStorage.removeItem(API_TOKEN_KEY);
    document.getElementById('loginPassword').value = '';
}
