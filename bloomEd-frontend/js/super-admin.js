const SUPER_ADMIN_TOKEN_KEY = 'bloomEd.superAdminToken';
const SUPER_ADMIN_API_URL = window.bloomEd_API_URL;
let schoolRecords = [];
let teacherRecoverySchool = null;
let teacherRecoverySearchRequest = 0;

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function setNotice(message, isError = false) {
    const notice = document.getElementById('dashboardNotice');
    notice.textContent = message;
    notice.classList.remove('hidden', 'border-emerald-200', 'bg-emerald-50', 'text-emerald-800', 'border-rose-200', 'bg-rose-50', 'text-rose-800');
    notice.classList.add(...(isError
        ? ['border-rose-200', 'bg-rose-50', 'text-rose-800']
        : ['border-emerald-200', 'bg-emerald-50', 'text-emerald-800']));
}

function clearNotice() {
    document.getElementById('dashboardNotice').classList.add('hidden');
}

function showLogin(message = '') {
    document.getElementById('dashboardScreen').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
    if (message) {
        const error = document.getElementById('loginError');
        error.textContent = message;
        error.classList.remove('hidden');
    }
}

function showDashboard() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('dashboardScreen').classList.remove('hidden');
}

async function apiRequest(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }
    const token = sessionStorage.getItem(SUPER_ADMIN_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let response;
    try {
        response = await fetch(`${SUPER_ADMIN_API_URL}${path}`, { ...options, headers });
    } catch {
        throw new Error(`Could not reach the bloomEd API at ${SUPER_ADMIN_API_URL}. Check the backend connection.`);
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
        if (response.status === 401 && path !== '/super-admin/login') {
            sessionStorage.removeItem(SUPER_ADMIN_TOKEN_KEY);
            closePasswordModal();
            closeTeacherRecoveryModal();
            showLogin('Your session expired. Sign in again to continue.');
        }
        throw new Error(body?.message || `Request failed with HTTP ${response.status}.`);
    }
    return body;
}

function statusBadge(status) {
    const classes = {
        active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
        inactive: 'bg-slate-100 text-slate-600 ring-slate-500/10',
        suspended: 'bg-rose-50 text-rose-700 ring-rose-600/15',
        pending_email_verification: 'bg-amber-50 text-amber-700 ring-amber-600/15',
        pending_expired: 'bg-slate-100 text-slate-600 ring-slate-500/10'
    };
    const labels = {
        active: 'Active',
        inactive: 'Inactive',
        suspended: 'Suspended',
        pending_email_verification: 'Awaiting email',
        pending_expired: 'Verification expired'
    };
    const className = classes[status] || classes.inactive;
    const label = labels[status] || 'Unknown';
    return `<span class="inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${className}">${label}</span>`;
}

function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.valueOf())
        ? '—'
        : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function schoolMatchesSearch(school, query) {
    const searchable = [
        school.id,
        school.schoolName
    ].join(' ').toLowerCase();
    return searchable.includes(query);
}

function renderSchools() {
    const query = document.getElementById('schoolSearch').value.trim().toLowerCase();
    const filtered = schoolRecords.filter(school => schoolMatchesSearch(school, query));
    const table = document.getElementById('schoolsTable');
    table.innerHTML = filtered.map(school => {
        const verificationExpired = school.status === 'pending_email_verification' &&
            school.pendingExpiresAt && new Date(school.pendingExpiresAt).getTime() <= Date.now();
        const displayedStatus = verificationExpired ? 'pending_expired' : school.status;
        const admins = school.admins || [];
        const adminsMarkup = admins.length
            ? `<p class="py-2 text-sm font-semibold text-slate-700">${admins.length} administrator ${admins.length === 1 ? 'account' : 'accounts'}</p>`
            : '<p class="py-2 text-xs text-amber-700">Waiting for administrator verification</p>';
        const administratorActions = admins.length
            ? admins.map((admin, index) => {
                const isActive = admin.status === 'active';
                return `
                    <div class="rounded-lg border border-slate-100 p-2">
                        <p class="mb-1 px-2 text-xs font-semibold text-slate-500">Administrator account ${index + 1}</p>
                        <div class="flex flex-col gap-1">
                            <button type="button" class="focus-ring rounded-md px-2 py-1.5 text-left text-xs font-semibold ${isActive ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'}" data-action="toggle-admin" data-school-id="${escapeHtml(school.id)}" data-admin-id="${escapeHtml(admin.id)}" data-next-status="${isActive ? 'inactive' : 'active'}">${isActive ? 'Deactivate administrator' : 'Activate administrator'}</button>
                            <button type="button" class="focus-ring rounded-md px-2 py-1.5 text-left text-xs font-semibold text-primary-700 transition hover:bg-primary-50" data-action="reset-password" data-school-id="${escapeHtml(school.id)}" data-admin-id="${escapeHtml(admin.id)}">Reset password</button>
                        </div>
                    </div>`;
            }).join('')
            : '<p class="px-2 py-1 text-xs text-slate-500">No administrator accounts are available yet.</p>';
        const schoolAction = `
            <div class="flex flex-col items-start">
                <button type="button" class="focus-ring flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-xl font-bold text-slate-600 transition hover:bg-slate-50" data-action="toggle-management-menu" aria-label="More management options for ${escapeHtml(school.schoolName)}" aria-expanded="false" title="More options">
                    <span aria-hidden="true">&#8942;</span>
                </button>
                <div data-management-menu class="mt-2 hidden max-h-72 min-w-[220px] flex-col gap-3 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    <div class="flex flex-col gap-1">
                        <p class="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">School</p>
                        ${school.status === 'pending_email_verification'
                            ? '<span class="px-2 py-1 text-xs text-slate-400">Available after verification</span>'
                            : `<button type="button" class="focus-ring rounded-md px-2 py-1.5 text-left text-xs font-semibold text-primary-700 transition hover:bg-primary-50" data-action="recover-teacher" data-school-id="${escapeHtml(school.id)}" data-school-name="${escapeHtml(school.schoolName)}">Recover teacher</button>
                        <button type="button" class="focus-ring rounded-md px-2 py-1.5 text-left text-xs font-semibold ${school.status === 'active' ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'}" data-action="toggle-school" data-school-id="${escapeHtml(school.id)}" data-next-status="${school.status === 'active' ? 'suspended' : 'active'}">${school.status === 'active' ? 'Suspend school' : 'Activate school'}</button>`}
                        <button type="button" class="focus-ring rounded-md px-2 py-1.5 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-50" data-action="delete-school" data-school-id="${escapeHtml(school.id)}" data-school-name="${escapeHtml(school.schoolName)}">Delete school</button>
                    </div>
                    <div class="border-t border-slate-100 pt-2">
                        <p class="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Administrators</p>
                        <div class="flex flex-col gap-2">${administratorActions}</div>
                    </div>
                </div>
            </div>`;
        return `
            <tr class="align-top">
                <td class="px-6 py-5">
                    <p class="font-bold text-slate-900">${escapeHtml(school.schoolName)}</p>
                    <p class="mt-1 text-xs font-semibold text-slate-600">School ID: ${escapeHtml(school.id)}</p>
                </td>
                <td class="px-6 py-5">${adminsMarkup}</td>
                <td class="whitespace-nowrap px-6 py-5 text-sm text-slate-600">${formatDate(school.createdAt)}</td>
                <td class="px-6 py-5">${statusBadge(displayedStatus)}</td>
                <td class="px-6 py-5">${schoolAction}</td>
            </tr>`;
    }).join('');
    document.getElementById('emptyState').classList.toggle('hidden', filtered.length > 0);
    document.getElementById('schoolCount').textContent = query
        ? `${filtered.length} of ${schoolRecords.length} schools`
        : `${schoolRecords.length} ${schoolRecords.length === 1 ? 'school' : 'schools'} in the platform`;
}

function closeManagementMenus() {
    document.querySelectorAll('[data-management-menu]').forEach(menu => {
        menu.classList.add('hidden');
        menu.parentElement.querySelector('[data-action="toggle-management-menu"]')
            .setAttribute('aria-expanded', 'false');
    });
}

async function loadDashboard() {
    clearNotice();
    const result = await apiRequest('/super-admin/schools');
    schoolRecords = result.schools || [];
    document.getElementById('totalSchools').textContent = result.totals.schools;
    document.getElementById('activeSchools').textContent = result.totals.active;
    document.getElementById('pendingSchools').textContent = result.totals.pending;
    document.getElementById('totalAdmins').textContent = result.totals.admins;
    renderSchools();
    showDashboard();
}

function closePasswordModal() {
    const modal = document.getElementById('passwordModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.getElementById('passwordForm').reset();
    document.getElementById('passwordError').classList.add('hidden');
}

function closeTeacherRecoveryModal() {
    teacherRecoverySearchRequest += 1;
    teacherRecoverySchool = null;
    const modal = document.getElementById('teacherRecoveryModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.getElementById('teacherRecoverySearchForm').reset();
    document.getElementById('teacherRecoveryError').classList.add('hidden');
    document.getElementById('teacherRecoveryResults').innerHTML =
        '<p class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Enter an email to search teacher profiles and login accounts linked to this school.</p>';
}

function openTeacherRecoveryModal(button) {
    teacherRecoverySearchRequest += 1;
    teacherRecoverySchool = {
        id: button.dataset.schoolId,
        name: button.dataset.schoolName
    };
    document.getElementById('teacherRecoverySchool').textContent =
        `${teacherRecoverySchool.name} · ${teacherRecoverySchool.id}`;
    document.getElementById('teacherRecoverySearchForm').reset();
    document.getElementById('teacherRecoveryError').classList.add('hidden');
    document.getElementById('teacherRecoveryResults').innerHTML =
        '<p class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Enter an email to search teacher profiles and login accounts linked to this school.</p>';
    const modal = document.getElementById('teacherRecoveryModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('teacherRecoveryEmail').focus();
}

function renderRecoverableTeachers(teachers) {
    const results = document.getElementById('teacherRecoveryResults');
    if (!teachers.length) {
        results.innerHTML = '<p class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No teacher profile or login account linked to this email was found in the selected school.</p>';
        return;
    }

    results.innerHTML = teachers.map(teacher => {
        const profileExists = teacher.profileExists !== false;
        const canRecover = teacher.recoverable === true;
        const classes = Array.isArray(teacher.classNames) && teacher.classNames.length
            ? teacher.classNames.join(', ')
            : 'None recorded';
        const experience = Number.isFinite(teacher.experience) && teacher.experience > 0
            ? `${teacher.experience} ${teacher.experience === 1 ? 'year' : 'years'}`
            : 'Not provided';
        return `
            <article class="rounded-xl border border-slate-200 bg-white p-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h3 class="font-bold text-slate-900">${escapeHtml(teacher.name)}</h3>
                        <p class="text-sm text-slate-600">${escapeHtml(teacher.email)}</p>
                    </div>
                    <span class="rounded-full px-2.5 py-1 text-xs font-bold ${profileExists ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-800'}">${profileExists ? `Profile ${escapeHtml(teacher.status || 'unknown')}` : 'Teacher profile missing'}</span>
                </div>
                <dl class="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                    <div><dt class="font-semibold text-slate-500">Subject</dt><dd class="mt-0.5 text-slate-800">${escapeHtml(teacher.subject || 'Not provided')}</dd></div>
                    <div><dt class="font-semibold text-slate-500">Phone</dt><dd class="mt-0.5 text-slate-800">${escapeHtml(teacher.phone || 'Not provided')}</dd></div>
                    <div><dt class="font-semibold text-slate-500">Qualification</dt><dd class="mt-0.5 text-slate-800">${escapeHtml(teacher.qualification || 'Not provided')}</dd></div>
                    <div><dt class="font-semibold text-slate-500">Experience</dt><dd class="mt-0.5 text-slate-800">${escapeHtml(experience)}</dd></div>
                    <div><dt class="font-semibold text-slate-500">Login account</dt><dd class="mt-0.5 text-slate-800">${escapeHtml(teacher.accountStatus || 'Unknown')}</dd></div>
                    <div class="sm:col-span-2"><dt class="font-semibold text-slate-500">Classes</dt><dd class="mt-0.5 text-slate-800">${escapeHtml(classes)}</dd></div>
                </dl>
                <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
                    ${canRecover ? '' : `<p class="text-sm text-slate-500">${escapeHtml(teacher.recoveryUnavailableReason || 'This record cannot be recovered.')}</p>`}
                    <button type="button" class="focus-ring rounded-xl px-4 py-2 text-sm font-bold transition ${canRecover ? 'bg-primary-600 text-white hover:bg-primary-700' : 'cursor-not-allowed bg-slate-100 text-slate-400'}" data-action="recover-teacher-record" data-teacher-id="${escapeHtml(teacher.id)}" data-teacher-email="${escapeHtml(teacher.email)}" data-teacher-name="${escapeHtml(teacher.name)}" data-profile-exists="${profileExists}" ${canRecover ? '' : 'disabled'}>${profileExists ? 'Recover teacher' : 'Create teacher profile'}</button>
                </div>
            </article>`;
    }).join('');
}

async function handleTeacherRecoverySearch(event) {
    event.preventDefault();
    if (!teacherRecoverySchool) return;

    const school = teacherRecoverySchool;
    const email = document.getElementById('teacherRecoveryEmail').value.trim().toLowerCase();
    const errorElement = document.getElementById('teacherRecoveryError');
    const searchButton = document.getElementById('searchRecoverableTeacher');
    const requestId = ++teacherRecoverySearchRequest;
    errorElement.classList.add('hidden');
    searchButton.disabled = true;
    document.getElementById('teacherRecoveryResults').innerHTML =
        '<p class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Searching school records linked to this email…</p>';
    try {
        const result = await apiRequest(
            `/super-admin/schools/${encodeURIComponent(school.id)}/teachers?email=${encodeURIComponent(email)}`
        );
        if (requestId === teacherRecoverySearchRequest && teacherRecoverySchool?.id === school.id) {
            renderRecoverableTeachers(result.teachers || []);
        }
    } catch (error) {
        if (requestId === teacherRecoverySearchRequest && teacherRecoverySchool?.id === school.id) {
            errorElement.textContent = error.message;
            errorElement.classList.remove('hidden');
            document.getElementById('teacherRecoveryResults').innerHTML = '';
        }
    } finally {
        if (requestId === teacherRecoverySearchRequest) searchButton.disabled = false;
    }
}

async function handleTeacherRecoveryResult(event) {
    const button = event.target.closest('button[data-action="recover-teacher-record"]');
    if (!button || !teacherRecoverySchool) return;
    const profileExists = button.dataset.profileExists === 'true';
    const action = profileExists
        ? `Recover ${button.dataset.teacherName}'s existing teacher profile and login?`
        : `Create a teacher profile for ${button.dataset.teacherName} using the matching school login account?`;
    if (!window.confirm(action)) return;

    const school = teacherRecoverySchool;
    const errorElement = document.getElementById('teacherRecoveryError');
    button.disabled = true;
    errorElement.classList.add('hidden');
    try {
        const result = await apiRequest(
            `/super-admin/schools/${encodeURIComponent(school.id)}/teachers/${encodeURIComponent(button.dataset.teacherId)}/recover`,
            {
                method: 'POST',
                body: JSON.stringify({ email: button.dataset.teacherEmail })
            }
        );
        closeTeacherRecoveryModal();
        try {
            await loadDashboard();
            setNotice(result.profileCreated
                ? `A teacher profile was created for ${button.dataset.teacherName} in ${school.name}.`
                : `${button.dataset.teacherName}'s teacher profile and login were recovered for ${school.name}.`);
        } catch (refreshError) {
            setNotice(`Teacher recovery completed, but the school list could not be refreshed: ${refreshError.message}`, true);
        }
    } catch (error) {
        if (!document.getElementById('teacherRecoveryModal').classList.contains('hidden')) {
            errorElement.textContent = error.message;
            errorElement.classList.remove('hidden');
        }
    } finally {
        if (button.isConnected) button.disabled = false;
    }
}

function openPasswordModal(button) {
    document.getElementById('passwordSchoolId').value = button.dataset.schoolId;
    document.getElementById('passwordAdminId').value = button.dataset.adminId;
    document.getElementById('passwordModalAdmin').textContent = 'Selected administrator account';
    const modal = document.getElementById('passwordModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('resetAdminPassword').focus();
}

async function handleLogin(event) {
    event.preventDefault();
    const error = document.getElementById('loginError');
    const button = document.getElementById('loginButton');
    error.textContent = '';
    error.classList.add('hidden');
    button.disabled = true;
    try {
        const result = await apiRequest('/super-admin/login', {
            method: 'POST',
            body: JSON.stringify({
                email: document.getElementById('email').value.trim(),
                password: document.getElementById('password').value
            })
        });
        sessionStorage.setItem(SUPER_ADMIN_TOKEN_KEY, result.token);
        document.getElementById('password').value = '';
        await loadDashboard();
    } catch (requestError) {
        error.textContent = requestError.message;
        error.classList.remove('hidden');
    } finally {
        button.disabled = false;
    }
}

async function handleCreateSchool(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const errorElement = document.getElementById('createSchoolError');
    const resultElement = document.getElementById('createSchoolResult');
    const button = document.getElementById('createSchoolButton');
    errorElement.classList.add('hidden');
    resultElement.classList.add('hidden');
    button.disabled = true;
    try {
        const result = await apiRequest('/super-admin/schools', {
            method: 'POST',
            body: JSON.stringify({
                schoolName: document.getElementById('newSchoolName').value.trim(),
                adminName: document.getElementById('newAdminName').value.trim(),
                email: document.getElementById('newAdminEmail').value.trim(),
                password: document.getElementById('newAdminPassword').value
            })
        });
        resultElement.innerHTML = `
            <p class="font-bold">${escapeHtml(result.message)}</p>
            <p class="mt-2">School ID: <code class="font-bold">${escapeHtml(result.school.id)}</code></p>
            <p>Administrator ID: <code class="font-bold">${escapeHtml(result.admin.id)}</code></p>
            <p class="mt-2 text-xs">The admin password was set during registration. Share both IDs with the administrator through a secure channel.</p>`;
        resultElement.classList.remove('hidden');
        form.reset();
        try {
            await loadDashboard();
            setNotice('School and administrator are active and verified.');
        } catch (refreshError) {
            setNotice(`School created, but the school list could not be refreshed: ${refreshError.message}`, true);
        }
    } catch (error) {
        errorElement.textContent = error.message;
        errorElement.classList.remove('hidden');
    } finally {
        button.disabled = false;
    }
}

async function handleTableAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    if (button.dataset.action === 'toggle-management-menu') {
        const menu = button.parentElement.querySelector('[data-management-menu]');
        const willOpen = menu.classList.contains('hidden');
        closeManagementMenus();
        menu.classList.toggle('hidden', !willOpen);
        button.setAttribute('aria-expanded', String(willOpen));
        return;
    }
    closeManagementMenus();
    if (button.dataset.action === 'recover-teacher') {
        openTeacherRecoveryModal(button);
        return;
    }
    if (button.dataset.action === 'delete-school' &&
        !window.confirm(`Permanently delete "${button.dataset.schoolName}" and all of its school records? This cannot be undone.`)) {
        return;
    }
    button.disabled = true;
    try {
        if (button.dataset.action === 'reset-password') {
            openPasswordModal(button);
            return;
        }
        if (button.dataset.action === 'toggle-admin') {
            await apiRequest(`/super-admin/schools/${encodeURIComponent(button.dataset.schoolId)}/admins/${encodeURIComponent(button.dataset.adminId)}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: button.dataset.nextStatus })
            });
        } else if (button.dataset.action === 'toggle-school') {
            await apiRequest(`/super-admin/schools/${encodeURIComponent(button.dataset.schoolId)}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status: button.dataset.nextStatus })
            });
        } else if (button.dataset.action === 'delete-school') {
            await apiRequest(`/super-admin/schools/${encodeURIComponent(button.dataset.schoolId)}`, {
                method: 'DELETE'
            });
            try {
                await loadDashboard();
                setNotice(`School "${button.dataset.schoolName}" and its records were deleted.`);
            } catch (refreshError) {
                setNotice(`School deleted, but the school list could not be refreshed: ${refreshError.message}`, true);
            }
            return;
        }
        await loadDashboard();
        if (button.dataset.action === 'toggle-admin') {
            setNotice(`Administrator ${button.dataset.nextStatus === 'active' ? 'activated' : 'deactivated'}.`);
        } else if (button.dataset.action === 'toggle-school') {
            setNotice(`School ${button.dataset.nextStatus === 'active' ? 'activated' : 'suspended'}.`);
        }
    } catch (error) {
        setNotice(error.message, true);
    } finally {
        button.disabled = false;
    }
}

async function handlePasswordReset(event) {
    event.preventDefault();
    const errorElement = document.getElementById('passwordError');
    const submit = document.getElementById('savePasswordReset');
    errorElement.classList.add('hidden');
    submit.disabled = true;
    try {
        await apiRequest(`/super-admin/schools/${encodeURIComponent(document.getElementById('passwordSchoolId').value)}/admins/${encodeURIComponent(document.getElementById('passwordAdminId').value)}`, {
            method: 'PATCH',
            body: JSON.stringify({ password: document.getElementById('resetAdminPassword').value })
        });
        closePasswordModal();
        try {
            await loadDashboard();
            setNotice('Password reset. Share the temporary password with the administrator through a secure channel.');
        } catch (refreshError) {
            setNotice(`Password reset, but the school list could not be refreshed: ${refreshError.message}`, true);
        }
    } catch (error) {
        errorElement.textContent = error.message;
        errorElement.classList.remove('hidden');
    } finally {
        submit.disabled = false;
    }
}

document.getElementById('loginForm').addEventListener('submit', handleLogin);
document.getElementById('createSchoolForm').addEventListener('submit', handleCreateSchool);
document.getElementById('schoolsTable').addEventListener('click', handleTableAction);
document.addEventListener('click', event => {
    if (!event.target.closest('[data-action="toggle-management-menu"], [data-management-menu]')) {
        closeManagementMenus();
    }
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeManagementMenus();
});
document.getElementById('schoolSearch').addEventListener('input', renderSchools);
document.getElementById('refreshButton').addEventListener('click', () => {
    loadDashboard().catch(error => setNotice(error.message, true));
});
document.getElementById('logoutButton').addEventListener('click', () => {
    sessionStorage.removeItem(SUPER_ADMIN_TOKEN_KEY);
    schoolRecords = [];
    document.getElementById('loginError').classList.add('hidden');
    showLogin();
});
document.getElementById('passwordForm').addEventListener('submit', handlePasswordReset);
document.getElementById('closePasswordModal').addEventListener('click', closePasswordModal);
document.getElementById('cancelPasswordReset').addEventListener('click', closePasswordModal);
document.getElementById('teacherRecoverySearchForm').addEventListener('submit', handleTeacherRecoverySearch);
document.getElementById('teacherRecoveryResults').addEventListener('click', handleTeacherRecoveryResult);
document.getElementById('closeTeacherRecovery').addEventListener('click', closeTeacherRecoveryModal);
document.getElementById('cancelTeacherRecovery').addEventListener('click', closeTeacherRecoveryModal);
document.getElementById('teacherRecoveryModal').addEventListener('click', event => {
    if (event.target.id === 'teacherRecoveryModal') closeTeacherRecoveryModal();
});
document.getElementById('passwordModal').addEventListener('click', event => {
    if (event.target.id === 'passwordModal') closePasswordModal();
});

if (sessionStorage.getItem(SUPER_ADMIN_TOKEN_KEY)) {
    loadDashboard().catch(error => {
        if (sessionStorage.getItem(SUPER_ADMIN_TOKEN_KEY)) setNotice(error.message, true);
    });
}
