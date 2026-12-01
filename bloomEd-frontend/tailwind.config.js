/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './main.html',
    './super-admin.html',
    './components/**/*.html',
    './js/**/*.js',
    './main.js'
  ],
  theme: {
    extend: {
      fontFamily: { sans: ['Poppins', 'sans-serif'] },
      colors: {
        // Runtime school colour. The variables are declared in each page's
        // :root block and overwritten by applySchoolTheme() after sign-in.
        primary: {
          50: 'rgb(var(--school-primary-50) / <alpha-value>)',
          100: 'rgb(var(--school-primary-100) / <alpha-value>)',
          200: 'rgb(var(--school-primary-200) / <alpha-value>)',
          300: 'rgb(var(--school-primary-300) / <alpha-value>)',
          400: 'rgb(var(--school-primary-400) / <alpha-value>)',
          500: 'rgb(var(--school-primary-500) / <alpha-value>)',
          600: 'rgb(var(--school-primary-600) / <alpha-value>)',
          700: 'rgb(var(--school-primary-700) / <alpha-value>)',
          800: 'rgb(var(--school-primary-800) / <alpha-value>)',
          900: 'rgb(var(--school-primary-900) / <alpha-value>)'
        },
        secondary: { 50: '#f5f3ff', 500: '#8b5cf6', 600: '#7c3aed' },
        success: { 50: '#ecfdf5', 500: '#10b981', 600: '#059669' },
        warning: { 50: '#fffbeb', 500: '#f59e0b', 600: '#d97706' },
        danger: { 50: '#fef2f2', 500: '#ef4444', 600: '#dc2626' }
      }
    }
  },
  plugins: []
};
