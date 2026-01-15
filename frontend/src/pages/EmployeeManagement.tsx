import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  AppBar,
  Toolbar,
  IconButton,
  TextField,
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  InputAdornment,
  Pagination,
  Stack,
  CircularProgress,
  Avatar,
  Menu,
  MenuItem as MenuItemComponent,
  ListItemIcon,
  ListItemText,
  List,
  ListItem,
  ListItemButton,
  Container
} from '@mui/material';
import {
  Search as SearchIcon,
  Add as AddIcon,
  Edit as EditIcon,
  MoreVert as MoreVertIcon,
  Person as PersonIcon,
  CalendarToday as CalendarIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon,
  Business,
  Logout
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

interface Employee {
  id: string; // UUID
  employee_code: string;
  name: string;
  email?: string;
  department: string;
  joining_date?: string;
  is_active: boolean;
  leave_balances?: any[];
  comp_offs?: any[];
}

interface DashboardProps {
  onLogout: () => void;
}

const EmployeeManagement: React.FC<DashboardProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  
  // Form state for new employee
  const [newEmployee, setNewEmployee] = useState({
    employee_code: '',
    name: '',
    email: '',
    department: 'Default',
    joining_date: '',
    is_active: true,
  });

  // Fetch employees
  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        search: searchTerm,
        department: departmentFilter,
        status: statusFilter,
      });
      
      const response = await api.get(`/employees/?${params}`);
      setEmployees(response.data.employees || response.data.results || response.data);
      setTotalPages(response.data.pagination?.total_pages || response.data.total_pages || 1);
    } catch (error) {
      console.error('Error fetching employees:', error);
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm, departmentFilter, statusFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value);
    setPage(1);
  };

  const handleDepartmentFilter = (event: any) => {
    setDepartmentFilter(event.target.value);
    setPage(1);
  };

  const handleStatusFilter = (event: any) => {
    setStatusFilter(event.target.value);
    setPage(1);
  };

  const handleEditEmployee = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsEditMode(true);
    setEditDialogOpen(true);
  };

  const handleAddEmployee = () => {
    setNewEmployee({
      employee_code: '',
      name: '',
      email: '',
      department: 'Default',
      joining_date: '',
      is_active: true,
    });
    setIsEditMode(false);
    setAddDialogOpen(true);
  };

  const handleSaveEmployee = async () => {
    if (isEditMode) {
      // Update existing employee
      if (!selectedEmployee) return;
      
      try {
        await api.put(`/employees/${selectedEmployee.id}/update/`, selectedEmployee);
        setEditDialogOpen(false);
        setSelectedEmployee(null);
        setIsEditMode(false);
        fetchEmployees();
      } catch (error: any) {
        console.error('Error updating employee:', error);
        alert(error.response?.data?.error || 'Failed to update employee. Please try again.');
      }
    } else {
      // Create new employee
      try {
        await api.post('/employees/create/', newEmployee);
        setAddDialogOpen(false);
        setNewEmployee({
          employee_code: '',
          name: '',
          email: '',
          department: 'Default',
          joining_date: '',
          is_active: true,
        });
        fetchEmployees();
      } catch (error: any) {
        console.error('Error creating employee:', error);
        const errorMsg = error.response?.data?.error || error.response?.data?.employee_code?.[0] || 'Failed to create employee. Please try again.';
        alert(errorMsg);
      }
    }
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, employeeId: string) => {
    setAnchorEl(event.currentTarget);
    setSelectedEmployeeId(employeeId);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedEmployeeId(null);
  };

  const handleExportEmployees = async () => {
    try {
      const response = await api.get('/employees/export/', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'employees.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Error exporting employees:', error);
    }
  };

  const getDepartmentColor = (department: string) => {
    const colors: { [key: string]: string } = {
      'Default': '#667eea',
      'MCT': '#764ba2',
      'IT': '#f093fb',
      'HR': '#f5576c',
      'Finance': '#4facfe',
    };
    return colors[department] || '#667eea';
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    onLogout();
  };

  const navigationItems = [
    { title: 'Upload Attendance', route: '/dashboard', color: '#667eea' },
    { title: 'Review Attendance', route: '/attendance-review', color: '#f6ad55' },
    { title: 'Manage Employees', route: '/employees', color: '#48bb78' },
    { title: 'Holiday Calendar', route: '/holidays', color: '#ed8936' },
  ];

  const departments = Array.from(new Set(employees.map(emp => emp.department)));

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
            {navigationItems.map((item, index) => (
              <ListItem key={index} disablePadding sx={{ px: 2 }}>
                <ListItemButton
                  onClick={() => {
                    if (item.title === 'Upload Attendance') {
                      navigate('/dashboard');
                    } else {
                      navigate(item.route);
                    }
                  }}
                  selected={item.title === 'Manage Employees'}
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
                          fontWeight: item.title === 'Manage Employees' ? 'bold' : 'medium',
                          color: item.title === 'Manage Employees' ? item.color : '#1a202c',
                          fontSize: '0.9rem',
                        }}
                      >
                        {item.title}
                      </Typography>
                    }
                  />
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
        {/* App Bar */}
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
              Employee Management
            </Typography>
            <Typography variant="body2" sx={{ color: '#64748b' }}>
              Manage employee information and email addresses
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExportEmployees}
              sx={{ 
                borderColor: '#e2e8f0',
                color: '#64748b',
                '&:hover': { borderColor: '#667eea', color: '#667eea' }
              }}
            >
              Export
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddEmployee}
              sx={{ 
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                '&:hover': { background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)' }
              }}
            >
              Add Employee
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 3 }}>
        {/* Filters and Search */}
        <Card sx={{ mb: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <CardContent>
            <Stack direction="row" spacing={2} alignItems="center">
              <TextField
                placeholder="Search employees..."
                value={searchTerm}
                onChange={handleSearch}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ color: '#64748b' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{ 
                  flexGrow: 1,
                  '& .MuiOutlinedInput-root': {
                    backgroundColor: '#f7fafc',
                    '&:hover': { backgroundColor: '#edf2f7' }
                  }
                }}
              />
              
              <FormControl sx={{ minWidth: 150 }}>
                <InputLabel>Department</InputLabel>
                <Select
                  value={departmentFilter}
                  onChange={handleDepartmentFilter}
                  label="Department"
                >
                  <MenuItem value="">All Departments</MenuItem>
                  {departments.map(dept => (
                    <MenuItem key={dept} value={dept}>{dept}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              <FormControl sx={{ minWidth: 120 }}>
                <InputLabel>Status</InputLabel>
                <Select
                  value={statusFilter}
                  onChange={handleStatusFilter}
                  label="Status"
                >
                  <MenuItem value="">All Status</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                </Select>
              </FormControl>
              
              <IconButton onClick={fetchEmployees} sx={{ color: '#64748b' }}>
                <RefreshIcon />
              </IconButton>
            </Stack>
          </CardContent>
        </Card>

        {/* Employees Table */}
        <Card sx={{ boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <CardContent sx={{ p: 0 }}>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ backgroundColor: '#f7fafc' }}>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Employee</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Code</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Department</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Email</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Joining Date</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Status</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {employees.map((employee) => (
                        <TableRow 
                          key={employee.id}
                          sx={{ 
                            '&:hover': { backgroundColor: '#f7fafc' },
                            '&:last-child td': { borderBottom: 0 }
                          }}
                        >
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                              <Avatar
                                sx={{
                                  width: 40,
                                  height: 40,
                                  backgroundColor: getDepartmentColor(employee.department),
                                  mr: 2,
                                  fontSize: '14px',
                                  fontWeight: 'bold'
                                }}
                              >
                                {employee.name.charAt(0).toUpperCase()}
                              </Avatar>
                              <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                                  {employee.name}
                                </Typography>
                                <Typography variant="caption" sx={{ color: '#64748b' }}>
                                  Code: {employee.employee_code}
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 'bold', color: '#667eea' }}>
                              {employee.employee_code}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={employee.department}
                              size="small"
                              sx={{
                                backgroundColor: getDepartmentColor(employee.department),
                                color: 'white',
                                fontWeight: 'bold'
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ color: '#64748b' }}>
                              {employee.email || 'Not provided'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ color: '#64748b' }}>
                              {employee.joining_date ? new Date(employee.joining_date).toLocaleDateString() : 'Not set'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={employee.is_active ? 'Active' : 'Inactive'}
                              size="small"
                              color={employee.is_active ? 'success' : 'default'}
                              variant={employee.is_active ? 'filled' : 'outlined'}
                            />
                          </TableCell>
                          <TableCell>
                            <IconButton
                              onClick={(e) => handleMenuOpen(e, employee.id)}
                              sx={{ color: '#64748b' }}
                            >
                              <MoreVertIcon />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                {/* Pagination */}
                {totalPages > 1 && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                    <Pagination
                      count={totalPages}
                      page={page}
                      onChange={(_, newPage) => setPage(newPage)}
                      color="primary"
                    />
                  </Box>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </Container>

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItemComponent onClick={() => {
          const employee = employees.find(emp => emp.id === selectedEmployeeId);
          if (employee) handleEditEmployee(employee);
          handleMenuClose();
        }}>
          <ListItemIcon>
            <EditIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Edit Employee</ListItemText>
        </MenuItemComponent>
        <MenuItemComponent onClick={() => {
          // Handle view attendance
          navigate(`/attendance/employee/${selectedEmployeeId}`);
          handleMenuClose();
        }}>
          <ListItemIcon>
            <CalendarIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>View Attendance</ListItemText>
        </MenuItemComponent>
        <MenuItemComponent onClick={() => {
          // Handle view leave balance
          navigate(`/employees/${selectedEmployeeId}/leaves`);
          handleMenuClose();
        }}>
          <ListItemIcon>
            <PersonIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Leave Balance</ListItemText>
        </MenuItemComponent>
      </Menu>

      {/* Edit Employee Dialog */}
      <Dialog 
        open={editDialogOpen} 
        onClose={() => {
          setEditDialogOpen(false);
          setSelectedEmployee(null);
          setIsEditMode(false);
        }} 
        maxWidth="sm" 
        fullWidth
      >
        <DialogTitle>Edit Employee</DialogTitle>
        <DialogContent>
          {selectedEmployee && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Employee Code"
                value={selectedEmployee.employee_code}
                onChange={(e) => setSelectedEmployee({...selectedEmployee, employee_code: e.target.value})}
                fullWidth
              />
              <TextField
                label="Name"
                value={selectedEmployee.name}
                onChange={(e) => setSelectedEmployee({...selectedEmployee, name: e.target.value})}
                fullWidth
              />
              <TextField
                label="Email"
                value={selectedEmployee.email || ''}
                onChange={(e) => setSelectedEmployee({...selectedEmployee, email: e.target.value})}
                fullWidth
                type="email"
              />
              <TextField
                label="Department"
                value={selectedEmployee.department}
                onChange={(e) => setSelectedEmployee({...selectedEmployee, department: e.target.value})}
                fullWidth
              />
              <TextField
                label="Joining Date"
                type="date"
                value={selectedEmployee.joining_date || ''}
                onChange={(e) => setSelectedEmployee({...selectedEmployee, joining_date: e.target.value})}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setEditDialogOpen(false);
            setSelectedEmployee(null);
            setIsEditMode(false);
          }}>Cancel</Button>
          <Button onClick={handleSaveEmployee} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Add Employee Dialog */}
      <Dialog 
        open={addDialogOpen} 
        onClose={() => {
          setAddDialogOpen(false);
          setNewEmployee({
            employee_code: '',
            name: '',
            email: '',
            department: 'Default',
            joining_date: '',
            is_active: true,
          });
        }} 
        maxWidth="sm" 
        fullWidth
      >
        <DialogTitle>Add New Employee</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Employee Code"
              value={newEmployee.employee_code}
              onChange={(e) => setNewEmployee({...newEmployee, employee_code: e.target.value})}
              fullWidth
              required
              helperText="Unique employee code/ID"
            />
            <TextField
              label="Name"
              value={newEmployee.name}
              onChange={(e) => setNewEmployee({...newEmployee, name: e.target.value})}
              fullWidth
              required
            />
            <TextField
              label="Email"
              value={newEmployee.email}
              onChange={(e) => setNewEmployee({...newEmployee, email: e.target.value})}
              fullWidth
              type="email"
              helperText="Employee email address (optional)"
            />
            <TextField
              label="Department"
              value={newEmployee.department}
              onChange={(e) => setNewEmployee({...newEmployee, department: e.target.value})}
              fullWidth
            />
            <TextField
              label="Joining Date"
              type="date"
              value={newEmployee.joining_date}
              onChange={(e) => setNewEmployee({...newEmployee, joining_date: e.target.value})}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setAddDialogOpen(false);
            setNewEmployee({
              employee_code: '',
              name: '',
              email: '',
              department: 'Default',
              joining_date: '',
              is_active: true,
            });
          }}>Cancel</Button>
          <Button 
            onClick={handleSaveEmployee} 
            variant="contained"
            disabled={!newEmployee.employee_code || !newEmployee.name}
          >
            Create Employee
          </Button>
        </DialogActions>
      </Dialog>
      </Box>
    </Box>
  );
};

export default EmployeeManagement;
