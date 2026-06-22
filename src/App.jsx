import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AppLayout } from './components/AppLayout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { VideoUploadPage } from './pages/VideoUploadPage.jsx';
import { VideoDetailPage } from './pages/VideoDetailPage.jsx';
import { TranscriptPage } from './pages/TranscriptPage.jsx';
import { SummaryPage } from './pages/SummaryPage.jsx';
import { QuizPage } from './pages/QuizPage.jsx';
import { FlashcardsPage } from './pages/FlashcardsPage.jsx';
import { ShortQuestionsPage } from './pages/ShortQuestionsPage.jsx';
import { ResultsPage } from './pages/ResultsPage.jsx';
import { ChatbotPage } from './pages/ChatbotPage.jsx';
import { ProgressPage } from './pages/ProgressPage.jsx';
import { VideosPage } from './pages/VideosPage.jsx';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage.jsx';
import { TeacherStudentsPage } from './pages/TeacherStudentsPage.jsx';
import { StudentProgressPage } from './pages/StudentProgressPage.jsx';
import { FloatingChatbot } from './components/FloatingChatbot.jsx';
import { PricingPage } from './pages/PricingPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

function getStoredRole() {
  try {
    const user = JSON.parse(localStorage.getItem('quickstudy_user'));
    return String(user?.role ?? '').toLowerCase();
  } catch {
    return '';
  }
}

function getHomePathByRole() {
  return getStoredRole() === 'teacher' ? '/teacher/dashboard' : '/dashboard';
}

function GuestRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to={getHomePathByRole()} replace />;
  }
  return children;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={
            <GuestRoute>
              <LoginPage />
            </GuestRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <GuestRoute>
              <SignupPage />
            </GuestRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/dashboard"
          element={
            <ProtectedRoute role="teacher">
              <TeacherDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/students"
          element={
            <ProtectedRoute role="teacher">
              <TeacherStudentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/student/:studentId/progress"
          element={
            <ProtectedRoute role="teacher">
              <StudentProgressPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/upload"
          element={
            <ProtectedRoute>
              <VideoUploadPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos"
          element={
            <ProtectedRoute>
              <VideosPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/progress"
          element={
            <ProtectedRoute>
              <ProgressPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pricing"
          element={
            <ProtectedRoute>
              <PricingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/summary"
          element={
            <ProtectedRoute>
              <SummaryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/quiz"
          element={
            <ProtectedRoute>
              <QuizPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/flashcards"
          element={
            <ProtectedRoute>
              <FlashcardsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/results"
          element={
            <ProtectedRoute>
              <ResultsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/short-questions"
          element={
            <ProtectedRoute>
              <ShortQuestionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/chatbot"
          element={
            <ProtectedRoute>
              <ChatbotPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId/transcript"
          element={
            <ProtectedRoute>
              <TranscriptPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/videos/:videoId"
          element={
            <ProtectedRoute>
              <VideoDetailPage />
            </ProtectedRoute>
          }
        />
        <Route path="/results" element={<Navigate to="/dashboard" replace />} />
        <Route path="/chatbot" element={<Navigate to={getHomePathByRole()} replace />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to={getHomePathByRole()} replace />} />
        </Route>
        <Route path="*" element={<Navigate to={getHomePathByRole()} replace />} />
      </Routes>
      <FloatingChatbot />
    </>
  );
}
