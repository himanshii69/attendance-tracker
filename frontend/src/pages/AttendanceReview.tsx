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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  CircularProgress,
  Avatar,
  Container,
  Menu,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Divider,
  Tooltip,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  TablePagination,
  Alert,
  Snackbar,
} from '@mui/material';
import {
  Business,
  AccountCircle,
  Logout,
  Refresh as RefreshIcon,
  Edit as EditIcon,
  Save as SaveIcon,
  FilterList,
  Search,
  Visibility,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  Cancel,
  Schedule,
  Work,
  Email,
  Send,
} from '@mui/icons-material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';

interface AttendanceRecord {
  id: number;
  employee_code: string;
  employee_name: string;
  department: string;
  date: string;
  status: string;
  in_time?: string;
  out_time?: string;
  total_hours?: string;
  is_manual_override: boolean;
  created_at: string;
  updated_at: string;
}

interface AttendanceSummary {
  employee_code: string;
  employee_name: string;
  department: string;
  total_days: number;
  present: number;
  absent: number;
  half_day: number;
  short_leave: number;
  wfh: number;
  earned_leaves: number;
  short_leaves_used: number;
  comp_offs: number;
  lop_days: number;
  records: AttendanceRecord[];
}

interface AttendanceReviewProps {
  onLogout: () => void;
}

const AttendanceReview: React.FC<AttendanceReviewProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [attendanceData, setAttendanceData] = useState<AttendanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  // const [statusFilter, setStatusFilter] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [editForm, setEditForm] = useState({
    status: '',
    in_time: '',
    out_time: '',
    reason: ''
  });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [sendingEmails, setSendingEmails] = useState(false);
  const [emailResult, setEmailResult] = useState<{
    success: boolean;
    message?: string;
    sent_count?: number;
    failed_count?: number;
    errors?: string[];
  } | null>(null);

  // Generate month and year options
  const currentDate = useMemo(() => new Date(), []);
  const months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' }
  ];
  const years = Array.from({ length: 5 }, (_, i) => currentDate.getFullYear() - i);

  // Set default month/year and handle URL parameters
  useEffect(() => {
    const urlMonth = searchParams.get('month');
    const urlYear = searchParams.get('year');
    
    if (urlMonth && urlYear) {
      // Use URL parameters if provided
      setSelectedMonth(urlMonth);
      setSelectedYear(urlYear);
    } else {
      // Set defaults if no URL parameters
      if (!selectedMonth) {
        setSelectedMonth('8'); // August as default
      }
      if (!selectedYear) {
        setSelectedYear(currentDate.getFullYear().toString());
      }
    }
  }, [selectedMonth, selectedYear, currentDate, searchParams]);

  // Fetch attendance data
  const fetchAttendanceData = useCallback(async () => {
    if (!selectedMonth || !selectedYear) return;
    
    try {
      setLoading(true);
      const response = await api.get('/attendance/records/', {
        params: {
          month: selectedMonth,
          year: selectedYear
        }
      });
      setAttendanceData(response.data.summaries || []);
    } catch (error) {
      console.error('Error fetching attendance data:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    fetchAttendanceData();
  }, [fetchAttendanceData]);

  // Filter employees based on search and filters
  const filteredEmployees = attendanceData.filter(employee => {
    const matchesSearch = employee.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         employee.employee_code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = !departmentFilter || employee.department === departmentFilter;
    
    return matchesSearch && matchesDepartment;
  });

  // Get unique departments
  const departments = Array.from(new Set(attendanceData.map(emp => emp.department)));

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

  const handleEditRecord = (record: AttendanceRecord) => {
    setSelectedRecord(record);
    setEditForm({
      status: record.status,
      in_time: record.in_time || '',
      out_time: record.out_time || '',
      reason: ''
    });
    setEditDialogOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedRecord) return;
    
    try {
      await api.put(`/attendance/records/${selectedRecord.id}/`, {
        status: editForm.status,
        in_time: editForm.in_time,
        out_time: editForm.out_time,
        reason: editForm.reason,
        is_manual_override: true
      });
      
      setEditDialogOpen(false);
      fetchAttendanceData(); // Refresh data
    } catch (error) {
      console.error('Error updating record:', error);
    }
  };

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleApproveAndSendEmails = async () => {
    if (!selectedMonth || !selectedYear) {
      alert('Please select a month and year first.');
      return;
    }

    setApproveDialogOpen(false);
    setSendingEmails(true);
    setEmailResult(null);

    try {
      const monthYear = `${selectedYear}-${selectedMonth.padStart(2, '0')}`;
      const response = await api.post('/attendance/send-emails/', {
        month_year: monthYear
      });

      if (response.data.success) {
        setEmailResult({
          success: true,
          message: response.data.message,
          sent_count: response.data.sent_count,
          failed_count: response.data.failed_count,
          errors: response.data.errors
        });
      } else {
        setEmailResult({
          success: false,
          message: response.data.error || 'Failed to send emails'
        });
      }
    } catch (error: any) {
      console.error('Error sending emails:', error);
      setEmailResult({
        success: false,
        message: error.response?.data?.error || 'An error occurred while sending emails'
      });
    } finally {
      setSendingEmails(false);
    }
  };

  // const getStatusColor = (status: string) => {
  //   switch (status) {
  //     case 'P': return '#48bb78';
  //     case 'A': return '#e53e3e';
  //     case '½P': return '#f6ad55';
  //     case 'SL': return '#667eea';
  //     case 'WFH': return '#9f7aea';
  //     case 'WO': return '#a0aec0';
  //     case 'H': return '#f56565';
  //     default: return '#64748b';
  //   }
  // };

  // const getStatusText = (status: string) => {
  //   switch (status) {
  //     case 'P': return 'Present';
  //     case 'A': return 'Absent';
  //     case '½P': return 'Half Day';
  //     case 'SL': return 'Short Leave';
  //     case 'WFH': return 'Work From Home';
  //     case 'WO': return 'Week Off';
  //     case 'H': return 'Holiday';
  //     default: return status;
  //   }
  // };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#f5f7fa', display: 'flex' }}>
      {/* Side Panel */}
      <Box
        sx={{
          width: 260,
          backgroundColor: 'white',
          borderRight: '1px solid #e2e8f0',
          boxShadow: '2px 0 12px rgba(0,0,0,0.08)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Side Panel Header */}
        <Box sx={{ p: 3, borderBottom: '1px solid #e2e8f0', background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 2,
                boxShadow: '0 2px 8px rgba(102, 126, 234, 0.3)',
              }}
            >
              <Business sx={{ color: 'white', fontSize: 18 }} />
            </Box>
            <Typography variant="h6" sx={{ color: '#1a202c', fontWeight: 'bold', fontSize: '1.1rem' }}>
              HR System
            </Typography>
          </Box>
        </Box>

        {/* Navigation List */}
        <Box sx={{ flexGrow: 1, overflow: 'auto', py: 1 }}>
          <List sx={{ p: 0 }}>
            {[
              {
                title: 'Upload Attendance',
                color: '#667eea',
                urgent: true,
                route: '/dashboard',
              },
              {
                title: 'Review Attendance',
                color: '#f6ad55',
                urgent: false,
                route: '/attendance-review',
              },
              {
                title: 'Manage Employees',
                color: '#48bb78',
                urgent: false,
                route: '/employees',
              },
              {
                title: 'Holiday Calendar',
                color: '#ed8936',
                urgent: false,
                route: '/holidays',
              },
            ].map((item, index) => (
              <ListItem key={index} disablePadding sx={{ px: 2 }}>
                <ListItemButton
                  onClick={() => {
                    if (item.title === 'Upload Attendance') {
                      navigate('/dashboard');
                    } else {
                      navigate(item.route);
                    }
                  }}
                  selected={item.title === 'Review Attendance'}
                  sx={{
                    px: 2,
                    py: 1.2,
                    borderRadius: 2,
                    mx: 1,
                    transition: 'all 0.2s ease',
                    '&.Mui-selected': {
                      backgroundColor: `${item.color}15`,
                      borderLeft: `3px solid ${item.color}`,
                      '&:hover': {
                        backgroundColor: `${item.color}20`,
                      },
                    },
                    '&:hover': {
                      backgroundColor: '#f8fafc',
                      transform: 'translateX(2px)',
                    },
                  }}
                >
                  <ListItemText
                    primary={
                      <Typography 
                        variant="body2" 
                        sx={{ 
                          fontWeight: item.title === 'Review Attendance' ? 'bold' : 'medium',
                          color: item.title === 'Review Attendance' ? item.color : '#1a202c',
                          fontSize: '0.9rem',
                        }}
                      >
                        {item.title}
                      </Typography>
                    }
                  />
                  {item.urgent && (
                    <Box
                      sx={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        backgroundColor: '#e53e3e',
                        ml: 1,
                      }}
                    />
                  )}
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>

        {/* Side Panel Footer */}
        <Box sx={{ p: 2, borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
          <Button
            fullWidth
            variant="outlined"
            startIcon={<Logout />}
            onClick={handleLogout}
            sx={{
              borderColor: '#e2e8f0',
              color: '#64748b',
              textTransform: 'none',
              fontSize: '0.85rem',
              py: 1,
              borderRadius: 2,
              '&:hover': {
                borderColor: '#e53e3e',
                backgroundColor: '#fef5f5',
                color: '#e53e3e',
              },
            }}
          >
            Logout
          </Button>
        </Box>
      </Box>

      {/* Main Content Area */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Top App Bar */}
        <AppBar 
          position="static" 
          elevation={0}
          sx={{ 
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e1e5e9',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}
        >
          <Toolbar sx={{ px: 3 }}>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="h5" sx={{ color: '#1a202c', fontWeight: 'bold' }}>
                Attendance Review
              </Typography>
              <Typography variant="body2" sx={{ color: '#64748b' }}>
                Review and adjust calculated attendance data
              </Typography>
            </Box>
            
            <Stack direction="row" spacing={1} alignItems="center">
              <Button
                variant="contained"
                startIcon={sendingEmails ? <CircularProgress size={16} color="inherit" /> : <Email />}
                onClick={() => setApproveDialogOpen(true)}
                disabled={sendingEmails || !selectedMonth || !selectedYear}
                sx={{ 
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  px: 3,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                  },
                  '&:disabled': {
                    background: '#cbd5e0',
                  }
                }}
              >
                {sendingEmails ? 'Sending Emails...' : 'Approve & Send Emails'}
              </Button>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={fetchAttendanceData}
                sx={{ 
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 500,
                  px: 3
                }}
              >
                Refresh Data
              </Button>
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
              PaperProps={{
                sx: {
                  backgroundColor: 'white',
                  borderRadius: 2,
                  mt: 1,
                  minWidth: 200,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                }
              }}
            >
              <MenuItem onClick={handleLogout}>
                <Logout sx={{ mr: 2, color: '#e53e3e' }} />
                Logout
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

      <Container maxWidth="xl" sx={{ py: 4 }}>

        {/* Modern Filters */}
        <Card sx={{ 
          borderRadius: 3, 
          border: '1px solid #e2e8f0', 
          mb: 4,
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}>
          <CardContent sx={{ p: 4 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
              <FilterList sx={{ mr: 2, color: '#667eea', fontSize: 24 }} />
              <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                Filters & Search
              </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr 1fr 1fr' }, gap: 3 }}>
              <Box>
                <TextField
                  fullWidth
                  placeholder="Search by name or employee code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  InputProps={{
                    startAdornment: <Search sx={{ color: '#64748b', mr: 1 }} />
                  }}
                  sx={{ 
                    '& .MuiOutlinedInput-root': { 
                      borderRadius: 2,
                      backgroundColor: '#f8fafc',
                      '&:hover': { backgroundColor: '#f1f5f9' }
                    } 
                  }}
                />
              </Box>
              
              <Box>
                <FormControl fullWidth>
                  <InputLabel>Month</InputLabel>
                  <Select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    sx={{ 
                      borderRadius: 2,
                      backgroundColor: '#f8fafc',
                      '&:hover': { backgroundColor: '#f1f5f9' }
                    }}
                  >
                    {months.map(month => (
                      <MenuItem key={month.value} value={month.value.toString()}>
                        {month.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              <Box>
                <FormControl fullWidth>
                  <InputLabel>Year</InputLabel>
                  <Select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    sx={{ 
                      borderRadius: 2,
                      backgroundColor: '#f8fafc',
                      '&:hover': { backgroundColor: '#f1f5f9' }
                    }}
                  >
                    {years.map(year => (
                      <MenuItem key={year} value={year.toString()}>
                        {year}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
              
              <Box>
                <FormControl fullWidth>
                  <InputLabel>Department</InputLabel>
                  <Select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    sx={{ 
                      borderRadius: 2,
                      backgroundColor: '#f8fafc',
                      '&:hover': { backgroundColor: '#f1f5f9' }
                    }}
                  >
                    <MenuItem value="">All Departments</MenuItem>
                    {departments.map(dept => (
                      <MenuItem key={dept} value={dept}>{dept}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              <Box>
                <Button
                  variant="contained"
                  onClick={fetchAttendanceData}
                  startIcon={<RefreshIcon />}
                  sx={{ 
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 500,
                    height: '56px',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
                      transform: 'translateY(-1px)',
                      boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                    }
                  }}
                >
                  Refresh
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>

        {/* Modern Employee Attendance Table */}
        <Card sx={{ 
          borderRadius: 3, 
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          overflow: 'hidden'
        }}>
          <Box sx={{ 
            p: 4, 
            borderBottom: '1px solid #e2e8f0',
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 1 }}>
                  Employee Attendance Summary
                </Typography>
                <Typography variant="body2" sx={{ color: '#64748b' }}>
                  {months.find(m => m.value.toString() === selectedMonth)?.label} {selectedYear} • {filteredEmployees.length} employees
                </Typography>
              </Box>
              <Chip 
                label={`${filteredEmployees.length} Records`}
                sx={{ 
                  backgroundColor: '#667eea',
                  color: 'white',
                  fontWeight: 500
                }}
              />
            </Box>
          </Box>
          
          {loading ? (
            <Box sx={{ p: 6, textAlign: 'center' }}>
              <CircularProgress size={48} sx={{ color: '#667eea', mb: 2 }} />
              <Typography variant="h6" sx={{ color: '#64748b', fontWeight: 500 }}>
                Loading attendance data...
              </Typography>
              <Typography variant="body2" sx={{ color: '#94a3b8', mt: 1 }}>
                Please wait while we fetch the latest records
              </Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3 }}>Employee</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3 }}>Department</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <CheckCircle sx={{ fontSize: 16, mr: 1, color: '#48bb78' }} />
                        Present
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Cancel sx={{ fontSize: 16, mr: 1, color: '#e53e3e' }} />
                        Absent
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Schedule sx={{ fontSize: 16, mr: 1, color: '#f6ad55' }} />
                        Half Day
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Work sx={{ fontSize: 16, mr: 1, color: '#667eea' }} />
                        Short Leave
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <TrendingDown sx={{ fontSize: 16, mr: 1, color: '#f56565' }} />
                        LOP Days
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <TrendingUp sx={{ fontSize: 16, mr: 1, color: '#48bb78' }} />
                        Earned Leaves
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', py: 3, textAlign: 'center' }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredEmployees.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((employee, index) => (
                    <TableRow 
                      key={employee.employee_code} 
                      hover
                      sx={{ 
                        '&:nth-of-type(even)': { backgroundColor: '#f8fafc' },
                        '&:hover': { backgroundColor: '#f1f5f9' }
                      }}
                    >
                      <TableCell sx={{ py: 3 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Avatar sx={{ 
                            width: 40, 
                            height: 40, 
                            mr: 3, 
                            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            fontWeight: 'bold',
                            fontSize: '1rem'
                          }}>
                            {employee.employee_name.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="body1" sx={{ fontWeight: '600', color: '#1a202c', mb: 0.5 }}>
                              {employee.employee_name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.75rem' }}>
                              ID: {employee.employee_code}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ py: 3 }}>
                        <Chip 
                          label={employee.department}
                          size="small"
                          sx={{ 
                            backgroundColor: '#e2e8f0',
                            color: '#475569',
                            fontWeight: 500
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#48bb78' }}>
                          {employee.present}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#e53e3e' }}>
                          {employee.absent}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#f6ad55' }}>
                          {employee.half_day}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#667eea' }}>
                          {employee.short_leave}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#f56565' }}>
                          {employee.lop_days.toFixed(1)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#48bb78' }}>
                          {employee.earned_leaves.toFixed(1)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 3, textAlign: 'center' }}>
                        <Tooltip title="Review attendance records">
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<Visibility />}
                            onClick={() => {
                              // Create a sample record for testing
                              const sampleRecord: AttendanceRecord = {
                                id: 1,
                                employee_code: employee.employee_code,
                                employee_name: employee.employee_name,
                                department: employee.department,
                                date: '2024-08-15',
                                status: 'P',
                                in_time: '09:00',
                                out_time: '18:00',
                                total_hours: '8:00',
                                is_manual_override: false,
                                created_at: '2024-08-15T09:00:00Z',
                                updated_at: '2024-08-15T18:00:00Z'
                              };
                              handleEditRecord(sampleRecord);
                            }}
                            sx={{ 
                              minWidth: 'auto',
                              px: 2,
                              py: 1,
                              fontSize: '0.75rem',
                              borderRadius: 2,
                              textTransform: 'none',
                              fontWeight: 500,
                              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                              '&:hover': {
                                background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
                                transform: 'translateY(-1px)',
                                boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                              }
                            }}
                          >
                            Review
                          </Button>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination
                rowsPerPageOptions={[5, 10, 25, 50]}
                component="div"
                count={filteredEmployees.length}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                sx={{ 
                  borderTop: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc'
                }}
              />
            </TableContainer>
          )}
        </Card>

        {/* Modern Edit Record Dialog */}
        <Dialog 
          open={editDialogOpen} 
          onClose={() => setEditDialogOpen(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: { 
              borderRadius: 4,
              boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
            }
          }}
        >
          <DialogTitle sx={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            pb: 3,
            borderBottom: '1px solid #e2e8f0',
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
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
                <EditIcon sx={{ color: 'white', fontSize: 20 }} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 0.5 }}>
                  Edit Attendance Record
                </Typography>
                <Typography variant="body2" sx={{ color: '#64748b' }}>
                  Modify employee attendance details
                </Typography>
              </Box>
            </Box>
            <IconButton 
              onClick={() => setEditDialogOpen(false)}
              sx={{ 
                color: '#64748b',
                backgroundColor: '#f1f5f9',
                '&:hover': { backgroundColor: '#e2e8f0' }
              }}
            >
              <Logout />
            </IconButton>
          </DialogTitle>
          
          <DialogContent sx={{ p: 4 }}>
            <Stack spacing={4}>
              <Box>
                <Typography variant="subtitle2" sx={{ color: '#64748b', mb: 1, fontWeight: 600 }}>
                  Employee Information
                </Typography>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <TextField
                    fullWidth
                    label="Employee Name"
                    value={selectedRecord?.employee_name || ''}
                    disabled
                    sx={{ 
                      '& .MuiOutlinedInput-root': { 
                        borderRadius: 2,
                        backgroundColor: '#f8fafc'
                      } 
                    }}
                  />
                  <TextField
                    fullWidth
                    label="Date"
                    value={selectedRecord?.date || ''}
                    disabled
                    sx={{ 
                      '& .MuiOutlinedInput-root': { 
                        borderRadius: 2,
                        backgroundColor: '#f8fafc'
                      } 
                    }}
                  />
                </Box>
              </Box>
              
              <Divider />
              
              <Box>
                <Typography variant="subtitle2" sx={{ color: '#64748b', mb: 2, fontWeight: 600 }}>
                  Attendance Details
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 3 }}>
                  <Box sx={{ gridColumn: { xs: '1', sm: '1 / span 2' } }}>
                    <FormControl fullWidth>
                      <InputLabel>Status</InputLabel>
                      <Select
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                        sx={{ 
                          borderRadius: 2,
                          backgroundColor: '#f8fafc',
                          '&:hover': { backgroundColor: '#f1f5f9' }
                        }}
                      >
                        <MenuItem value="P">Present</MenuItem>
                        <MenuItem value="A">Absent</MenuItem>
                        <MenuItem value="½P">Half Day</MenuItem>
                        <MenuItem value="SL">Short Leave</MenuItem>
                        <MenuItem value="WFH">Work From Home</MenuItem>
                        <MenuItem value="WO">Week Off</MenuItem>
                        <MenuItem value="H">Holiday</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                  
                  <Box>
                    <TextField
                      fullWidth
                      label="In Time"
                      type="time"
                      value={editForm.in_time}
                      onChange={(e) => setEditForm({ ...editForm, in_time: e.target.value })}
                      InputLabelProps={{ shrink: true }}
                      sx={{ 
                        '& .MuiOutlinedInput-root': { 
                          borderRadius: 2,
                          backgroundColor: '#f8fafc',
                          '&:hover': { backgroundColor: '#f1f5f9' }
                        } 
                      }}
                    />
                  </Box>
                  
                  <Box>
                    <TextField
                      fullWidth
                      label="Out Time"
                      type="time"
                      value={editForm.out_time}
                      onChange={(e) => setEditForm({ ...editForm, out_time: e.target.value })}
                      InputLabelProps={{ shrink: true }}
                      sx={{ 
                        '& .MuiOutlinedInput-root': { 
                          borderRadius: 2,
                          backgroundColor: '#f8fafc',
                          '&:hover': { backgroundColor: '#f1f5f9' }
                        } 
                      }}
                    />
                  </Box>
                  
                  <Box sx={{ gridColumn: { xs: '1', sm: '1 / span 2' } }}>
                    <TextField
                      fullWidth
                      label="Reason for Change"
                      placeholder="Enter reason for attendance modification..."
                      multiline
                      rows={3}
                      value={editForm.reason}
                      onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                      sx={{ 
                        '& .MuiOutlinedInput-root': { 
                          borderRadius: 2,
                          backgroundColor: '#f8fafc',
                          '&:hover': { backgroundColor: '#f1f5f9' }
                        } 
                      }}
                    />
                  </Box>
                </Box>
              </Box>
            </Stack>
          </DialogContent>
          
          <DialogActions sx={{ 
            p: 4, 
            borderTop: '1px solid #e2e8f0',
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
          }}>
            <Button 
              onClick={() => setEditDialogOpen(false)}
              variant="outlined"
              sx={{ 
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 500,
                px: 4,
                py: 1.5
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSaveEdit}
              variant="contained"
              startIcon={<SaveIcon />}
              sx={{ 
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 500,
                px: 4,
                py: 1.5,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
                  transform: 'translateY(-1px)',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                }
              }}
            >
              Save Changes
            </Button>
          </DialogActions>
        </Dialog>

        {/* Approve & Send Emails Confirmation Dialog */}
        <Dialog 
          open={approveDialogOpen} 
          onClose={() => setApproveDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Email sx={{ color: '#667eea' }} />
              <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                Approve & Send Emails
              </Typography>
            </Box>
          </DialogTitle>
          <DialogContent>
            <Typography variant="body1" sx={{ mb: 2, color: '#4a5568' }}>
              Are you sure you want to approve the attendance calculations and send leave balance emails to all employees?
            </Typography>
            <Alert severity="info" sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 'medium', mb: 0.5 }}>
                This will:
              </Typography>
              <Box component="ul" sx={{ pl: 2, m: 0 }}>
                <li>Send leave balance emails to all employees with valid email addresses</li>
                <li>Include their attendance summary and leave balances for {selectedMonth && selectedYear && `${months.find(m => m.value === parseInt(selectedMonth))?.label || selectedMonth} ${selectedYear}`}</li>
              </Box>
            </Alert>
            {attendanceData.length > 0 && (
              <Typography variant="body2" sx={{ color: '#64748b', fontStyle: 'italic' }}>
                Ready to send emails to {attendanceData.length} employee(s).
              </Typography>
            )}
          </DialogContent>
          <DialogActions sx={{ p: 3, pt: 1 }}>
            <Button 
              onClick={() => setApproveDialogOpen(false)}
              sx={{ color: '#64748b' }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleApproveAndSendEmails}
              variant="contained"
              startIcon={<Send />}
              sx={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                }
              }}
            >
              Approve & Send
            </Button>
          </DialogActions>
        </Dialog>

        {/* Email Result Snackbar */}
        <Snackbar
          open={!!emailResult}
          autoHideDuration={6000}
          onClose={() => setEmailResult(null)}
          anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          <Alert
            onClose={() => setEmailResult(null)}
            severity={emailResult?.success ? 'success' : 'error'}
            sx={{ width: '100%' }}
            variant="filled"
          >
            {emailResult?.success ? (
              <Box>
                <Typography variant="body1" sx={{ fontWeight: 'bold', mb: 0.5 }}>
                  Emails Sent Successfully! ✅
                </Typography>
                <Typography variant="body2">
                  {emailResult.sent_count || 0} email(s) sent successfully.
                  {emailResult.failed_count && emailResult.failed_count > 0 && (
                    <> {emailResult.failed_count} email(s) failed.</>
                  )}
                </Typography>
                {emailResult.errors && emailResult.errors.length > 0 && (
                  <Box sx={{ mt: 1, fontSize: '0.75rem' }}>
                    {emailResult.errors.slice(0, 3).map((error, idx) => (
                      <Typography key={idx} variant="caption" display="block">
                        • {error}
                      </Typography>
                    ))}
                  </Box>
                )}
              </Box>
            ) : (
              <Typography variant="body1">
                {emailResult?.message || 'Failed to send emails. Please try again.'}
              </Typography>
            )}
          </Alert>
        </Snackbar>
      </Container>
      </Box>
    </Box>
  );
};

export default AttendanceReview;
