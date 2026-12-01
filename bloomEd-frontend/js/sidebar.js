// ===================== ROLE-BASED SIDEBAR RENDERING =====================
function renderSidebar() {
    let menu = menuConfig[store.currentRole] || menuConfig.admin;
    if (store.currentUser?.role === 'teacher' && store.currentRole === 'admin') {
        const pageFeatures = {
            students: 'student_directory',
            teachers: 'teacher_directory',
            classes: 'class_management',
            classFees: 'finance',
            gradeEntry: 'academics',
            lessonPlans: 'academics',
            fees: 'finance',
            library: 'school_life',
            timetable: 'school_life',
            announcements: 'school_life',
            reports: 'reports'
        };
        const granted = new Set(store.currentUser.delegatedFeatures || []);
        menu = menu.filter(item =>
            item.id === 'dashboard' || granted.has(pageFeatures[item.id])
        );
        if (granted.has('academics')) {
            menu.push(
                { id: 'teacherAttendance', icon: 'fa-clipboard-check', label: 'Attendance' },
                { id: 'teacherAssignments', icon: 'fa-tasks', label: 'Assignments' }
            );
        }
        if (granted.has('school_life')) {
            menu.push({ id: 'teacherMessages', icon: 'fa-comments', label: 'Messages' });
        }
    }
    document.getElementById('sidebarMenu').innerHTML = menu.map(item => `
        <button onclick="navigateTo('${item.id}')" 
                class="sidebar-item w-full flex items-center gap-9 px-6 py-4 rounded-lg text-sm font-medium leading-5 text-slate-600 ${store.currentPage === item.id ? 'active' : ''}">
            <i class="fas ${item.icon} w-5 text-center"></i>
            <span class="min-w-0 flex-1 truncate" title="${item.label}">${item.label}</span>
        </button>
    `).join('');
}
