import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import UploadAttendancePage from './pages/UploadAttendancePage';
import EmployeeManagement from './pages/EmployeeManagement';
import AttendanceManagement from './pages/AttendanceManagement';
import AttendanceReview from './pages/AttendanceReview';
import LeaveManagement from './pages/LeaveManagement';
import PlaceholderPage from './pages/PlaceholderPage';
import HolidayCalendar from './pages/HolidayCalendar';

// Create Material-UI theme
const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
  },
  shape: {
    borderRadius: 8,
  },
});

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Check authentication status on app load
  useEffect(() => {
    const token = localStorage.getItem('token');
    setIsAuthenticated(!!token);
    setIsLoading(false);
  }, []);

  // Listen for storage changes (when user logs in/out in another tab)
  useEffect(() => {
    const handleStorageChange = () => {
      const token = localStorage.getItem('token');
      setIsAuthenticated(!!token);
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Custom hook to update auth state
  const updateAuthState = (authenticated: boolean) => {
    setIsAuthenticated(authenticated);
  };

  if (isLoading) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}>
          <div style={{ color: 'white', fontSize: '1.2rem' }}>Loading...</div>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Routes>
          <Route 
            path="/login" 
            element={
              isAuthenticated ? 
                <Navigate to="/dashboard" /> : 
                <LoginPage onLoginSuccess={() => updateAuthState(true)} />
            } 
          />
          <Route 
            path="/dashboard" 
            element={
              isAuthenticated ? 
                <Dashboard onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/employees" 
            element={
              isAuthenticated ? 
                <EmployeeManagement onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/attendance/employee/:employeeId" 
            element={
              isAuthenticated ? 
                <AttendanceManagement onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/employees/:employeeId/leaves" 
            element={
              isAuthenticated ? 
                <LeaveManagement onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/attendance-review" 
            element={
              isAuthenticated ? 
                <AttendanceReview onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/upload" 
            element={
              isAuthenticated ? 
                <UploadAttendancePage onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/holidays" 
            element={
              isAuthenticated ? 
                <HolidayCalendar onLogout={() => updateAuthState(false)} /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/reports" 
            element={
              isAuthenticated ? 
                <PlaceholderPage title="Reports & Analytics" description="Generate monthly reports and view analytics" /> : 
                <Navigate to="/login" />
            } 
          />
          <Route 
            path="/" 
            element={<Navigate to={isAuthenticated ? "/dashboard" : "/login"} />} 
          />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;
