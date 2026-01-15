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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  CircularProgress,
  Avatar,
  InputLabel,
  Select,
  MenuItem,
  FormControl,
  Tooltip,
  Badge,
  Container,
  Menu,
} from '@mui/material';
import {
  Business,
  AccountCircle,
  Logout,
  ArrowBack,
  Add as AddIcon,
  Refresh as RefreshIcon,
  Warning,
  Schedule,
  TrendingUp,
  TrendingDown,
  People,
  CalendarMonth,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

interface LeaveStats {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  department: string;
  earned_leaves: number;
  short_leaves_remaining: number;
  comp_offs_available: number;
  comp_offs_expiring_soon: number;
  lop_days: number;
  has_negative_balance: boolean;
}

// interface CompOffData {
//   id: number;
//   employee: number;
//   days: number;
//   earned_date: string;
//   expiry_date: string;
//   reason: string;
//   is_used: boolean;
// }

interface LeaveManagementProps {
  onLogout: () => void;
}

const LeaveManagement: React.FC<LeaveManagementProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const [leaveStats, setLeaveStats] = useState<LeaveStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [addCompOffDialogOpen, setAddCompOffDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<LeaveStats | null>(null);
  const [newCompOff, setNewCompOff] = useState({
    days: 1,
    earned_date: '',
    reason: ''
  });

  // Generate month and year options
  const currentDate = useMemo(() => new Date(), []);
  const months = useMemo(() => [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ], []);
  // const years = Array.from({ length: 5 }, (_, i) => currentDate.getFullYear() - i);

  // Set default month/year
  useEffect(() => {
    if (!selectedMonth) {
      setSelectedMonth(months[currentDate.getMonth()]);
    }
    if (!selectedYear) {
      setSelectedYear(currentDate.getFullYear().toString());
    }
  }, [selectedMonth, selectedYear, currentDate, months]);

  // Fetch leave statistics
  const fetchLeaveStats = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/attendance/leave-stats/');
      setLeaveStats(response.data.leave_stats || []);
    } catch (error) {
      console.error('Error fetching leave stats:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaveStats();
  }, [fetchLeaveStats]);

  // Filter employees based on search and filters
  const filteredEmployees = leaveStats.filter(employee => {
    const matchesSearch = employee.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         employee.employee_code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = !departmentFilter || employee.department === departmentFilter;
    const matchesStatus = !statusFilter || 
      (statusFilter === 'negative' && employee.has_negative_balance) ||
      (statusFilter === 'expiring' && employee.comp_offs_expiring_soon > 0) ||
      (statusFilter === 'lop' && employee.lop_days > 0);
    
    return matchesSearch && matchesDepartment && matchesStatus;
  });

  // Get unique departments
  const departments = Array.from(new Set(leaveStats.map(emp => emp.department)));

  // Calculate summary statistics
  const summaryStats = {
    totalEmployees: leaveStats.length,
    negativeBalance: leaveStats.filter(emp => emp.has_negative_balance).length,
    expiringCompOffs: leaveStats.reduce((sum, emp) => sum + emp.comp_offs_expiring_soon, 0),
    totalLOPDays: leaveStats.reduce((sum, emp) => sum + emp.lop_days, 0),
    totalEarnedLeaves: leaveStats.reduce((sum, emp) => sum + emp.earned_leaves, 0),
    totalCompOffs: leaveStats.reduce((sum, emp) => sum + emp.comp_offs_available, 0),
  };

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

  const handleAddCompOff = (employee: LeaveStats) => {
    setSelectedEmployee(employee);
    setNewCompOff({
      days: 1,
      earned_date: new Date().toISOString().split('T')[0],
      reason: ''
    });
    setAddCompOffDialogOpen(true);
  };

  const handleCompOffSubmit = async () => {
    if (!selectedEmployee) return;
    
    try {
      await api.post('/employees/comp-off/add/', {
        employee_id: selectedEmployee.employee_id,
        days: newCompOff.days,
        earned_date: newCompOff.earned_date,
        reason: newCompOff.reason
      });
      
      setAddCompOffDialogOpen(false);
      fetchLeaveStats(); // Refresh data
    } catch (error) {
      console.error('Error adding comp-off:', error);
    }
  };

  const getStatusColor = (employee: LeaveStats) => {
    if (employee.has_negative_balance) return '#e53e3e';
    if (employee.comp_offs_expiring_soon > 0) return '#f6ad55';
    if (employee.lop_days > 0) return '#f56565';
    return '#48bb78';
  };

  const getStatusText = (employee: LeaveStats) => {
    if (employee.has_negative_balance) return 'Negative Balance';
    if (employee.comp_offs_expiring_soon > 0) return 'Expiring Soon';
    if (employee.lop_days > 0) return 'LOP Days';
    return 'Good Standing';
  };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}>
      {/* Header */}
      <AppBar 
        position="static" 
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
              <ArrowBack />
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
              <Business sx={{ color: 'white', fontSize: 20 }} />
            </Box>
            <Typography variant="h6" sx={{ color: '#1a202c', fontWeight: 'bold' }}>
              Leave Management
            </Typography>
          </Box>
          
          <Box sx={{ flexGrow: 1 }} />
          
          <Stack direction="row" spacing={1} alignItems="center">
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
              sx: { borderRadius: 2, mt: 1 }
            }}
          >
            <MenuItem onClick={handleLogout}>
              <Logout sx={{ mr: 1, fontSize: 20 }} />
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Summary Cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 3, mb: 4 }}>
          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                    Total Employees
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                    {summaryStats.totalEmployees}
                  </Typography>
                </Box>
                <People sx={{ color: '#667eea', fontSize: 32 }} />
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                    Negative Balance
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#e53e3e' }}>
                    {summaryStats.negativeBalance}
                  </Typography>
                </Box>
                <TrendingDown sx={{ color: '#e53e3e', fontSize: 32 }} />
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                    Expiring Comp-offs
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#f6ad55' }}>
                    {summaryStats.expiringCompOffs}
                  </Typography>
                </Box>
                <Schedule sx={{ color: '#f6ad55', fontSize: 32 }} />
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                    Total LOP Days
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#f56565' }}>
                    {summaryStats.totalLOPDays}
                  </Typography>
                </Box>
                <Warning sx={{ color: '#f56565', fontSize: 32 }} />
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                    Total Earned Leaves
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#48bb78' }}>
                    {summaryStats.totalEarnedLeaves.toFixed(1)}
                  </Typography>
                </Box>
                <TrendingUp sx={{ color: '#48bb78', fontSize: 32 }} />
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                    Available Comp-offs
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#667eea' }}>
                    {summaryStats.totalCompOffs}
                  </Typography>
                </Box>
                <CalendarMonth sx={{ color: '#667eea', fontSize: 32 }} />
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Filters */}
        <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0', mb: 4 }}>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 3 }}>
              Filters & Search
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
              <TextField
                fullWidth
                placeholder="Search by name or employee code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              
              <FormControl fullWidth>
                <InputLabel>Department</InputLabel>
                <Select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  sx={{ borderRadius: 2 }}
                >
                  <MenuItem value="">All Departments</MenuItem>
                  {departments.map(dept => (
                    <MenuItem key={dept} value={dept}>{dept}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  sx={{ borderRadius: 2 }}
                >
                  <MenuItem value="">All Status</MenuItem>
                  <MenuItem value="negative">Negative Balance</MenuItem>
                  <MenuItem value="expiring">Expiring Comp-offs</MenuItem>
                  <MenuItem value="lop">LOP Days</MenuItem>
                </Select>
              </FormControl>

              <Button
                variant="outlined"
                onClick={fetchLeaveStats}
                startIcon={<RefreshIcon />}
                sx={{ borderRadius: 2 }}
              >
                Refresh
              </Button>
            </Box>
          </CardContent>
        </Card>

        {/* Employee Leave Table */}
        <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
          <CardContent sx={{ p: 0 }}>
            <Box sx={{ p: 3, borderBottom: '1px solid #e2e8f0' }}>
              <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                Employee Leave Balances
              </Typography>
            </Box>
            
            {loading ? (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <CircularProgress />
                <Typography variant="body2" sx={{ color: '#64748b', mt: 2 }}>
                  Loading leave data...
                </Typography>
              </Box>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Employee</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Department</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Earned Leaves</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Short Leaves</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Comp-offs</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>LOP Days</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredEmployees.map((employee) => (
                      <TableRow key={employee.employee_id} hover>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <Avatar sx={{ width: 32, height: 32, mr: 2, backgroundColor: '#667eea' }}>
                              {employee.employee_name.charAt(0)}
                            </Avatar>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                                {employee.employee_name}
                              </Typography>
                              <Typography variant="caption" sx={{ color: '#64748b' }}>
                                {employee.employee_code}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ color: '#64748b' }}>
                            {employee.department}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography 
                            variant="body2" 
                            sx={{ 
                              fontWeight: 'medium',
                              color: employee.earned_leaves < 0 ? '#e53e3e' : '#1a202c'
                            }}
                          >
                            {employee.earned_leaves.toFixed(1)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ color: '#64748b' }}>
                            {employee.short_leaves_remaining}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <Typography variant="body2" sx={{ color: '#64748b', mr: 1 }}>
                              {employee.comp_offs_available}
                            </Typography>
                            {employee.comp_offs_expiring_soon > 0 && (
                              <Tooltip title={`${employee.comp_offs_expiring_soon} expiring soon`}>
                                <Badge badgeContent={employee.comp_offs_expiring_soon} color="warning">
                                  <Schedule sx={{ fontSize: 16, color: '#f6ad55' }} />
                                </Badge>
                              </Tooltip>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography 
                            variant="body2" 
                            sx={{ 
                              fontWeight: 'medium',
                              color: employee.lop_days > 0 ? '#e53e3e' : '#64748b'
                            }}
                          >
                            {employee.lop_days.toFixed(1)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={getStatusText(employee)}
                            size="small"
                            sx={{
                              backgroundColor: getStatusColor(employee) + '20',
                              color: getStatusColor(employee),
                              fontWeight: 'medium'
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<AddIcon />}
                            onClick={() => handleAddCompOff(employee)}
                            sx={{ 
                              minWidth: 'auto',
                              px: 2,
                              py: 0.5,
                              fontSize: '0.75rem',
                              borderRadius: 2
                            }}
                          >
                            Add Comp-off
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        {/* Add Comp-off Dialog */}
        <Dialog 
          open={addCompOffDialogOpen} 
          onClose={() => setAddCompOffDialogOpen(false)}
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
              Add Comp-off for {selectedEmployee?.employee_name}
            </Typography>
            <IconButton onClick={() => setAddCompOffDialogOpen(false)}>
              <Logout />
            </IconButton>
          </DialogTitle>
          
          <DialogContent sx={{ p: 3 }}>
            <Stack spacing={3}>
              <TextField
                fullWidth
                label="Days"
                type="number"
                value={newCompOff.days}
                onChange={(e) => setNewCompOff({ ...newCompOff, days: parseInt(e.target.value) || 1 })}
                inputProps={{ min: 0.5, step: 0.5 }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              
              <TextField
                fullWidth
                label="Earned Date"
                type="date"
                value={newCompOff.earned_date}
                onChange={(e) => setNewCompOff({ ...newCompOff, earned_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              
              <TextField
                fullWidth
                label="Reason"
                multiline
                rows={3}
                value={newCompOff.reason}
                onChange={(e) => setNewCompOff({ ...newCompOff, reason: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Stack>
          </DialogContent>
          
          <DialogActions sx={{ p: 3, borderTop: '1px solid #e2e8f0' }}>
            <Button 
              onClick={() => setAddCompOffDialogOpen(false)}
              variant="outlined"
              sx={{ borderRadius: 2 }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleCompOffSubmit}
              variant="contained"
              sx={{ borderRadius: 2 }}
            >
              Add Comp-off
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Box>
  );
};

export default LeaveManagement;