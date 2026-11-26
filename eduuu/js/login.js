// ===================== AUTHENTICATION SCREENS =====================
let loginMode = 'admin';

function showAuthScreen(screenId) {
    ['welcomeScreen', 'loginScreen'].forEach(id => {
        document.getElementById(id).classList.toggle('hidden', id !== screenId);
    });
}

function showWelcomeScreen() {
    showAuthScreen('welcomeScreen');
}

function showLoginScreen() {
    showAuthScreen('loginScreen');
    document.getElementById(loginMode === 'admin' ? 'loginEmail' : 'loginCommunitySchoolId').focus();
}

function setLoginMode(mode) {
    loginMode = mode === 'community' ? 'community' : 'admin';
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
    const communityOption = document.getElementById('loginCommunityOption');
    adminOption.setAttribute('aria-pressed', String(isAdmin));
    communityOption.setAttribute('aria-pressed', String(!isAdmin));
    adminOption.classList.toggle('bg-white', isAdmin);
    adminOption.classList.toggle('text-primary-700', isAdmin);
    adminOption.classList.toggle('font-bold', isAdmin);
    adminOption.classList.toggle('text-white/75', !isAdmin);
    communityOption.classList.toggle('bg-white', !isAdmin);
    communityOption.classList.toggle('text-primary-700', !isAdmin);
    communityOption.classList.toggle('font-bold', !isAdmin);
    communityOption.classList.toggle('text-white/75', isAdmin);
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
    document.getElementById('loginSchoolName').textContent = branding.schoolName || 'EDULARS';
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
    try {
        await updateSchoolBranding();
    } catch (error) {
        console.error('Unable to load public school branding.', error);
    }
    showWelcomeScreen();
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
