import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  AppBar,
  Toolbar,
  IconButton,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stack,
  CircularProgress,
  LinearProgress,
  Avatar,
  Alert,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Menu,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  CalendarToday as CalendarIcon,
  Edit as EditIcon,
  ArrowBack as ArrowBackIcon,
  Person as PersonIcon,
  Refresh as RefreshIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  Home as HomeIcon,
  Business as BusinessIcon,
  AccountCircle,
  Logout,
  FilterList,
  ViewList,
  CalendarMonth,
  TrendingUp,
  AccessTime,
  EventAvailable,
  EventBusy,
  WorkOff,
  Close,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

interface Employee {
  id: number;
  employee_code: string;
  name: string;
  department: string;
  email?: string;
  joining_date?: string;
}

interface AttendanceRecord {
  date: string;
  status: string;
  in_time?: string;
  out_time?: string;
  total_hours?: string;
  is_manual_override: boolean;
}

interface LeaveBalance {
  earned_leaves: number;
  short_leaves_remaining: number;
  comp_offs_available: number;
  comp_offs_expiring_soon: number;
  lop_days: number;
  has_negative_balance: boolean;
}

interface AttendanceManagementPageProps {
  onLogout: () => void;
}

const AttendanceManagement: React.FC<AttendanceManagementPageProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  
  // State management
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success] = useState<string>('');
  
  // UI state
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  // removed unused editingRecord state
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  // Generate month and year options
  const currentDate = useMemo(() => new Date(), []);
  const currentYear = currentDate.getFullYear();
  const months = [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];
  
  const years = Array.from({ length: 3 }, (_, i) => currentYear - 1 + i);

  // Fetch employees
  const fetchEmployees = useCallback(async () => {
    try {
      const response = await api.get('/employees/');
      setEmployees(response.data.employees || []);
    } catch (error) {
      console.error('Error fetching employees:', error);
      setError('Failed to fetch employees');
    }
  }, []);

  // Fetch attendance data
  const fetchAttendanceData = useCallback(async () => {
    if (!selectedEmployee || !selectedMonth || !selectedYear) return;
    
    setLoading(true);
    setError('');
    
    try {
      const monthYear = `${selectedYear}-${selectedMonth}`;
      
      // Fetch attendance records
      const attendanceResponse = await api.get('/attendance/records/', {
        params: {
          employee_code: selectedEmployee.employee_code,
          month_year: monthYear
        }
      });
      
      setAttendanceRecords(attendanceResponse.data.records || []);
      
      // Fetch leave balance
      const leaveResponse = await api.get('/attendance/leave-stats/');
      const employeeLeaveData = leaveResponse.data.find(
        (emp: any) => emp.employee_code === selectedEmployee.employee_code
      );
      
      if (employeeLeaveData) {
        setLeaveBalance({
          earned_leaves: employeeLeaveData.earned_leaves,
          short_leaves_remaining: employeeLeaveData.short_leaves_remaining,
          comp_offs_available: employeeLeaveData.comp_offs_available,
          comp_offs_expiring_soon: employeeLeaveData.comp_offs_expiring_soon,
          lop_days: employeeLeaveData.lop_days,
          has_negative_balance: employeeLeaveData.has_negative_balance
        });
      }
      
    } catch (error) {
      console.error('Error fetching attendance data:', error);
      setError('Failed to fetch attendance data');
    } finally {
      setLoading(false);
    }
  }, [selectedEmployee, selectedMonth, selectedYear]);

  // Initialize data
  useEffect(() => {
    fetchEmployees();
    // Set default month/year to current
    setSelectedMonth(String(currentDate.getMonth() + 1).padStart(2, '0'));
    setSelectedYear(String(currentYear));
  }, [fetchEmployees, currentDate, currentYear]);

  // Fetch data when selections change
  useEffect(() => {
    fetchAttendanceData();
  }, [fetchAttendanceData]);

  // Menu handlers
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    onLogout();
  };

  // Status color helper
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'P': return '#4caf50'; // Green
      case 'A': return '#f44336'; // Red
      case '½P': return '#ff9800'; // Orange
      case 'SL': return '#2196f3'; // Blue
      case 'WFH': return '#9c27b0'; // Purple
      case 'WO': return '#607d8b'; // Blue Grey
      case 'H': return '#795548'; // Brown
      default: return '#9e9e9e'; // Grey
    }
  };

  // Status icon helper
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'P': return <CheckCircleIcon />;
      case 'A': return <EventBusy />;
      case '½P': return <ScheduleIcon />;
      case 'SL': return <AccessTime />;
      case 'WFH': return <HomeIcon />;
      case 'WO': return <WorkOff />;
      case 'H': return <EventAvailable />;
      default: return <ScheduleIcon />;
    }
  };

  // Calculate attendance summary
  const getAttendanceSummary = () => {
    if (!attendanceRecords.length) return null;
    
    const summary = attendanceRecords.reduce((acc, record) => {
      acc[record.status] = (acc[record.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    return {
      present: summary.P || 0,
      absent: summary.A || 0,
      halfDay: summary['½P'] || 0,
      shortLeave: summary.SL || 0,
      wfh: summary.WFH || 0,
      weekOff: summary.WO || 0,
      holiday: summary.H || 0,
      total: attendanceRecords.length
    };
  };

  const summary = getAttendanceSummary();

  return (
    <Box sx={{ flexGrow: 1, backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      {/* Header */}
      <AppBar 
        position="static" 
        elevation={0}
        sx={{ 
          backgroundColor: 'white',
          borderBottom: '1px solid #e1e5e9',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}
      >
        <Toolbar sx={{ px: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mr: 4 }}>
            <IconButton
              onClick={() => navigate('/dashboard')}
              sx={{ 
                color: '#64748b',
                backgroundColor: '#f7fafc',
                mr: 2,
                '&:hover': { backgroundColor: '#edf2f7' }
              }}
            >
              <ArrowBackIcon />
            </IconButton>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 2,
              }}
            >
              <BusinessIcon sx={{ color: 'white', fontSize: 20 }} />
            </Box>
            <Typography variant="h6" sx={{ color: '#1a202c', fontWeight: 'bold' }}>
              Attendance Management
            </Typography>
          </Box>
          
          <Box sx={{ flexGrow: 1 }} />
          
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton
              onClick={() => setViewMode(viewMode === 'calendar' ? 'list' : 'calendar')}
              sx={{ 
                color: '#64748b',
                backgroundColor: '#f7fafc',
                '&:hover': { backgroundColor: '#edf2f7' }
              }}
              title={`Switch to ${viewMode === 'calendar' ? 'List' : 'Calendar'} View`}
            >
              {viewMode === 'calendar' ? <ViewList /> : <CalendarMonth />}
            </IconButton>
            <IconButton
              onClick={handleMenuOpen}
              sx={{ 
                color: '#64748b',
                backgroundColor: '#f7fafc',
                '&:hover': { backgroundColor: '#edf2f7' }
              }}
            >
              <AccountCircle />
            </IconButton>
          </Stack>
          
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleMenuClose}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem onClick={handleLogout}>
              <ListItemIcon>
                <Logout fontSize="small" />
              </ListItemIcon>
              <ListItemText>Logout</ListItemText>
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Main Content */}
      <Box sx={{ p: 3 }}>
        {/* Filters */}
        <Card sx={{ mb: 3, borderRadius: 3, border: '1px solid #e2e8f0' }}>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 3 }}>
              <FilterList sx={{ mr: 1, verticalAlign: 'middle' }} />
              Filters & Selection
            </Typography>
            
            <Box sx={{ 
              display: 'grid', 
              gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr 1fr' }, 
              gap: 3,
              alignItems: 'center'
            }}>
              <FormControl fullWidth>
                <InputLabel>Select Employee</InputLabel>
                <Select
                  value={selectedEmployee?.employee_code || ''}
                  onChange={(e) => {
                    const emp = employees.find(emp => emp.employee_code === e.target.value);
                    setSelectedEmployee(emp || null);
                  }}
                  label="Select Employee"
                >
                  {employees.map((employee) => (
                    <MenuItem key={employee.employee_code} value={employee.employee_code}>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Avatar sx={{ width: 32, height: 32, mr: 2, fontSize: '0.875rem' }}>
                          {employee.name.charAt(0)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                            {employee.name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: '#64748b' }}>
                            {employee.employee_code} • {employee.department}
                          </Typography>
                        </Box>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              <FormControl fullWidth>
                <InputLabel>Month</InputLabel>
                <Select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  label="Month"
                >
                  {months.map((month) => (
                    <MenuItem key={month.value} value={month.value}>
                      {month.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              <FormControl fullWidth>
                <InputLabel>Year</InputLabel>
                <Select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  label="Year"
                >
                  {years.map((year) => (
                    <MenuItem key={year} value={year}>
                      {year}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              <Button
                variant="contained"
                onClick={fetchAttendanceData}
                disabled={!selectedEmployee || loading}
                startIcon={loading ? <CircularProgress size={20} /> : <RefreshIcon />}
                sx={{ 
                  width: '100%',
                  borderRadius: 2,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                  }
                }}
              >
                Refresh
              </Button>
            </Box>
          </CardContent>
        </Card>

        {/* Error/Success Messages */}
        {error && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            {error}
          </Alert>
        )}
        
        {success && (
          <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
            {success}
          </Alert>
        )}

        {/* Loading State */}
        {loading && (
          <Box sx={{ mb: 3 }}>
            <LinearProgress sx={{ borderRadius: 2 }} />
            <Typography variant="body2" sx={{ mt: 1, textAlign: 'center', color: '#64748b' }}>
              Loading attendance data...
            </Typography>
          </Box>
        )}

        {/* Content */}
        {selectedEmployee && (
          <Box sx={{ 
            display: 'grid', 
            gridTemplateColumns: { xs: '1fr', md: '1fr 2fr' }, 
            gap: 3 
          }}>
            {/* Employee Info & Leave Balance */}
            <Box>
              <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0', mb: 3 }}>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 3 }}>
                    <PersonIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Employee Details
                  </Typography>
                  
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                    <Avatar sx={{ width: 60, height: 60, mr: 2, fontSize: '1.5rem' }}>
                      {selectedEmployee.name.charAt(0)}
                    </Avatar>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                        {selectedEmployee.name}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#64748b' }}>
                        {selectedEmployee.employee_code}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#64748b' }}>
                        {selectedEmployee.department}
                      </Typography>
                    </Box>
                  </Box>
                  
                  {leaveBalance && (
                    <>
                      <Divider sx={{ my: 2 }} />
                      <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 2 }}>
                        Leave Balance
                      </Typography>
                      
                      <Stack spacing={2}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="body2">Earned Leaves</Typography>
                          <Chip 
                            label={leaveBalance.earned_leaves.toFixed(1)}
                            size="small"
                            sx={{ 
                              backgroundColor: leaveBalance.has_negative_balance ? '#fed7d7' : '#f0fff4',
                              color: leaveBalance.has_negative_balance ? '#e53e3e' : '#48bb78'
                            }}
                          />
                        </Box>
                        
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="body2">Short Leaves</Typography>
                          <Chip 
                            label={leaveBalance.short_leaves_remaining}
                            size="small"
                            sx={{ backgroundColor: '#f0f4ff', color: '#667eea' }}
                          />
                        </Box>
                        
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="body2">Comp-offs</Typography>
                          <Chip 
                            label={leaveBalance.comp_offs_available}
                            size="small"
                            sx={{ backgroundColor: '#fef5e7', color: '#f6ad55' }}
                          />
                        </Box>
                        
                        {leaveBalance.lop_days > 0 && (
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="body2">LOP Days</Typography>
                            <Chip 
                              label={leaveBalance.lop_days.toFixed(1)}
                              size="small"
                              sx={{ backgroundColor: '#fed7d7', color: '#e53e3e' }}
                            />
                          </Box>
                        )}
                      </Stack>
                    </>
                  )}
                </CardContent>
              </Card>
            </Box>

            {/* Attendance Summary & Calendar */}
            <Box>
              {/* Summary Cards */}
              {summary && (
                <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0', mb: 3 }}>
                  <CardContent sx={{ p: 3 }}>
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 3 }}>
                      <TrendingUp sx={{ mr: 1, verticalAlign: 'middle' }} />
                      Attendance Summary - {months.find(m => m.value === selectedMonth)?.label} {selectedYear}
                    </Typography>
                    
                    <Box sx={{ 
                      display: 'grid', 
                      gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, 
                      gap: 2 
                    }}>
                      <Box sx={{ textAlign: 'center', p: 2, backgroundColor: '#f0fff4', borderRadius: 2 }}>
                        <CheckCircleIcon sx={{ color: '#48bb78', fontSize: 32, mb: 1 }} />
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#48bb78' }}>
                          {summary.present}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#64748b' }}>
                          Present
                        </Typography>
                      </Box>
                      
                      <Box sx={{ textAlign: 'center', p: 2, backgroundColor: '#fed7d7', borderRadius: 2 }}>
                        <EventBusy sx={{ color: '#e53e3e', fontSize: 32, mb: 1 }} />
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#e53e3e' }}>
                          {summary.absent}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#64748b' }}>
                          Absent
                        </Typography>
                      </Box>
                      
                      <Box sx={{ textAlign: 'center', p: 2, backgroundColor: '#fef5e7', borderRadius: 2 }}>
                        <ScheduleIcon sx={{ color: '#f6ad55', fontSize: 32, mb: 1 }} />
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#f6ad55' }}>
                          {summary.halfDay}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#64748b' }}>
                          Half Day
                        </Typography>
                      </Box>
                      
                      <Box sx={{ textAlign: 'center', p: 2, backgroundColor: '#f0f4ff', borderRadius: 2 }}>
                        <AccessTime sx={{ color: '#667eea', fontSize: 32, mb: 1 }} />
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#667eea' }}>
                          {summary.shortLeave}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#64748b' }}>
                          Short Leave
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              )}

              {/* Attendance Calendar/List */}
              <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                      <CalendarIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                      Daily Attendance Records
                    </Typography>
                    
                    <Button
                      variant="outlined"
                      startIcon={<EditIcon />}
                      onClick={() => setEditDialogOpen(true)}
                      sx={{ borderRadius: 2 }}
                    >
                      Manual Adjust
                    </Button>
                  </Box>
                  
                  {attendanceRecords.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                      <CalendarIcon sx={{ fontSize: 64, color: '#e2e8f0', mb: 2 }} />
                      <Typography variant="body1" sx={{ color: '#64748b' }}>
                        No attendance records found for the selected period
                      </Typography>
                    </Box>
                  ) : (
                    <TableContainer>
                      <Table>
                        <TableHead>
                          <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                            <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Date</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Status</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>In Time</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Out Time</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Total Hours</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Actions</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {attendanceRecords.map((record, index) => (
                            <TableRow key={index} hover>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                                  {new Date(record.date).toLocaleDateString('en-US', {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric'
                                  })}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Chip
                                  icon={getStatusIcon(record.status)}
                                  label={record.status}
                                  size="small"
                                  sx={{
                                    backgroundColor: `${getStatusColor(record.status)}20`,
                                    color: getStatusColor(record.status),
                                    fontWeight: 'medium'
                                  }}
                                />
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" sx={{ color: '#64748b' }}>
                                  {record.in_time || '-'}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" sx={{ color: '#64748b' }}>
                                  {record.out_time || '-'}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" sx={{ color: '#64748b' }}>
                                  {record.total_hours || '-'}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <IconButton
                                  size="small"
                                  onClick={() => {
                                    setEditDialogOpen(true);
                                  }}
                                  sx={{ color: '#667eea' }}
                                >
                                  <EditIcon fontSize="small" />
                                </IconButton>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            </Box>
          </Box>
        )}

        {/* No Employee Selected State */}
        {!selectedEmployee && (
          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 6, textAlign: 'center' }}>
              <PersonIcon sx={{ fontSize: 64, color: '#e2e8f0', mb: 2 }} />
              <Typography variant="h6" sx={{ color: '#64748b', mb: 1 }}>
                Select an Employee
              </Typography>
              <Typography variant="body2" sx={{ color: '#9ca3af' }}>
                Choose an employee from the dropdown above to view their attendance records and leave balance
              </Typography>
            </CardContent>
          </Card>
        )}
      </Box>

      {/* Edit Dialog */}
      <Dialog 
        open={editDialogOpen} 
        onClose={() => setEditDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 }
        }}
      >
        <DialogTitle sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          pb: 2,
          borderBottom: '1px solid #e2e8f0'
        }}>
          <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
            Edit Attendance Record
          </Typography>
          <IconButton onClick={() => setEditDialogOpen(false)}>
            <Close />
          </IconButton>
        </DialogTitle>
        
        <DialogContent sx={{ p: 3 }}>
          <Typography variant="body1" sx={{ color: '#64748b' }}>
            Manual adjustment functionality will be implemented here.
          </Typography>
        </DialogContent>
        
        <DialogActions sx={{ p: 3, borderTop: '1px solid #e2e8f0' }}>
          <Button 
            onClick={() => setEditDialogOpen(false)}
            variant="outlined"
            sx={{ borderRadius: 2 }}
          >
            Cancel
          </Button>
          <Button 
            onClick={() => setEditDialogOpen(false)}
            variant="contained"
            sx={{ borderRadius: 2 }}
          >
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AttendanceManagement;