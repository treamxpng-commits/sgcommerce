import { useCallback, useEffect, useState } from 'react';
import type { AdminSession, AppRoute, StudentSession, WebsiteSettings } from './types';
import { api, setAdminToken, setStudentToken } from './lib/api';
import { signOutFirebase } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicWebsite } from './components/PublicWebsite';
import { StudentLogin } from './components/StudentLogin';
import { StudentPortal } from './components/StudentPortal';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';

const DEFAULT_SETTINGS: WebsiteSettings = {
  websiteName: 'SG COMMERCE',
  headlineSinhala: 'ලංකාවේ විශාලතම Commerce පන්තිය',
  teacherName: 'SG Commerce Lead Tutor',
  teacherQualifications: 'B.Com (Special) · Postgraduate Dip. in Education',
  university: 'University of Sri Jayewardenepura',
  teacherPhotoUrl: '/assets/aistudio/sg-teacher-portrait.webp',
  joinClassUrl: '',
  whatsappNumber: '+94770000000',
  contactPhone: '+94 77 000 0000',
  facebookUrl: 'https://facebook.com',
  youtubeUrl: 'https://youtube.com',
  classDescription:
    'G.C.E. සාමාන්‍ය පෙළ ව්‍යාපාර හා ගිණුම්කරණ අධ්‍යයනය (O/L Commerce) සඳහා විශිෂ්ටත්වයට මඟපෙන්වන සිංහල මාධ්‍ය ඔන්ලයින් පන්තිය.',
  updatedAt: '',
};

function parseRoute(pathname: string): AppRoute {
  if (pathname === '/login') return '/login';
  if (pathname === '/student') return '/student';
  if (pathname === '/admin') return '/admin';
  return '/';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.pathname));
  const [settings, setSettings] = useState<WebsiteSettings>(DEFAULT_SETTINGS);
  const [studentSession, setStudentSession] = useState<StudentSession | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    // Load public website settings from the server
    let active = true;
    api
      .getPublicSettings()
      .then((res) => {
        if (active && res.settings) {
          setSettings(res.settings);
        }
      })
      .catch(() => {
        // Keep safe defaults if server is briefly unavailable during boot
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStudentLogout = useCallback(async () => {
    try {
      await api.studentLogout();
    } catch {
      // Ignore network errors on logout
    }
    setStudentToken(null);
    setStudentSession(null);
    navigate('/');
  }, [navigate]);

  const handleStudentSessionExpired = useCallback(() => {
    setStudentToken(null);
    setStudentSession(null);
    navigate('/login');
  }, [navigate]);

  const handleAdminLogout = useCallback(async () => {
    try {
      await api.adminLogout();
    } catch {
      // Ignore
    }
    try {
      await signOutFirebase();
    } catch {
      // Ignore
    }
    setAdminToken(null);
    setAdminSession(null);
    navigate('/');
  }, [navigate]);

  const effectiveRoute: AppRoute =
    route === '/student' && !studentSession ? '/login' : route;

  return (
    <ErrorBoundary>
      {effectiveRoute === '/' && (
        <PublicWebsite
          settings={settings}
          isStudentLoggedIn={Boolean(studentSession)}
          onNavigate={navigate}
        />
      )}

      {effectiveRoute === '/login' && (
        <StudentLogin
          onSuccess={(session) => {
            setStudentSession(session);
            navigate('/student');
          }}
          onNavigate={navigate}
        />
      )}

      {effectiveRoute === '/student' && studentSession && (
        <StudentPortal
          student={studentSession.student}
          onLogout={() => void handleStudentLogout()}
          onSessionExpired={handleStudentSessionExpired}
          onNavigate={navigate}
        />
      )}

      {effectiveRoute === '/admin' && !adminSession && (
        <AdminLogin
          onSuccess={(session) => setAdminSession(session)}
          onNavigate={navigate}
        />
      )}

      {effectiveRoute === '/admin' && adminSession && (
        <AdminDashboard
          session={adminSession}
          settings={settings}
          onSettingsUpdated={(updated) => setSettings(updated)}
          onLogout={() => void handleAdminLogout()}
          onNavigate={navigate}
        />
      )}
    </ErrorBoundary>
  );
}
