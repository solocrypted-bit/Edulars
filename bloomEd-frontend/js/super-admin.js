const SUPER_ADMIN_TOKEN_KEY = 'bloomEd.superAdminToken';
const SUPER_ADMIN_API_URL = window.bloomEd_API_URL;
let schoolRecords = [];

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

function renderAdmin(admin, schoolId) {
    const isActive = admin.status === 'active';
    const verification = admin.emailVerified
        ? '<span class="text-xs font-medium text-emerald-700">Email verified</span>'
        : '<span class="text-xs font-medium text-amber-700">Email not verified</span>';
    return `
        <div class="flex min-w-[250px] items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <div class="min-w-0">
                <p class="truncate text-sm font-bold text-slate-800">${escapeHtml(admin.name)}</p>
                <p class="truncate text-xs text-slate-500">${escapeHtml(admin.email)}</p>
                <p class="mt-1 text-xs font-semibold text-slate-600">Administrator ID: ${escapeHtml(admin.id)}</p>
                <div class="mt-1 flex items-center gap-2">${statusBadge(admin.status)}${verification}</div>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-1">
                <button type="button" class="focus-ring text-xs font-bold ${isActive ? 'text-rose-700 hover:text-rose-900' : 'text-emerald-700 hover:text-emerald-900'}" data-action="toggle-admin" data-school-id="${escapeHtml(schoolId)}" data-admin-id="${escapeHtml(admin.id)}" data-next-status="${isActive ? 'inactive' : 'active'}">${isActive ? 'Deactivate' : 'Activate'}</button>
                <button type="button" class="focus-ring text-xs font-semibold text-primary-600 hover:text-primary-800" data-action="reset-password" data-school-id="${escapeHtml(schoolId)}" data-admin-id="${escapeHtml(admin.id)}" data-admin-name="${escapeHtml(admin.name)}">Reset password</button>
            </div>
        </div>`;
}

function schoolMatchesSearch(school, query) {
    const searchable = [
        school.id,
        school.schoolName,
        school.adminName,
        school.adminEmail,
        ...(school.admins || []).flatMap(admin => [admin.name, admin.email])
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
        const adminsMarkup = school.admins.length
            ? school.admins.map(admin => renderAdmin(admin, school.id)).join('<div class="my-2 border-t border-slate-100"></div>')
            : `<div class="py-2"><p class="text-sm font-bold text-slate-700">${escapeHtml(school.adminName || 'Administrator details pending')}</p><p class="text-xs text-slate-500">${escapeHtml(school.adminEmail || '')}</p><p class="mt-1 text-xs text-amber-700">Waiting for email verification</p></div>`;
        const schoolAction = `
            <div class="flex flex-col items-start gap-2">
                ${school.status === 'pending_email_verification'
                    ? '<span class="text-xs text-slate-400">Available after verification</span>'
                    : `<button type="button" class="focus-ring rounded-lg border px-3 py-2 text-xs font-bold transition ${school.status === 'active' ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}" data-action="toggle-school" data-school-id="${escapeHtml(school.id)}" data-next-status="${school.status === 'active' ? 'suspended' : 'active'}">${school.status === 'active' ? 'Suspend school' : 'Activate school'}</button>`}
                <button type="button" class="focus-ring rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50" data-action="delete-school" data-school-id="${escapeHtml(school.id)}" data-school-name="${escapeHtml(school.schoolName)}">Delete school</button>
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

function openPasswordModal(button) {
    document.getElementById('passwordSchoolId').value = button.dataset.schoolId;
    document.getElementById('passwordAdminId').value = button.dataset.adminId;
    document.getElementById('passwordModalAdmin').textContent = button.dataset.adminName;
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
document.getElementById('passwordModal').addEventListener('click', event => {
    if (event.target.id === 'passwordModal') closePasswordModal();
});

if (sessionStorage.getItem(SUPER_ADMIN_TOKEN_KEY)) {
    loadDashboard().catch(error => {
        if (sessionStorage.getItem(SUPER_ADMIN_TOKEN_KEY)) setNotice(error.message, true);
    });
}
