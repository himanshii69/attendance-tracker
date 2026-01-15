import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  IconButton,
  Stack,
  TablePagination,
  Chip,
  AppBar,
  Toolbar,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
} from '@mui/material';
import { Delete, Add, Event, Business, Logout } from '@mui/icons-material';
import api from '../services/api';

interface Holiday {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  description?: string;
  is_active: boolean;
  created_at: string;
}

interface HolidayCalendarProps {
  onLogout: () => void;
}

const HolidayCalendar: React.FC<HolidayCalendarProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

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

  const fetchHolidays = useCallback(async () => {
    try {
      const res = await api.get('/holidays/', { params: { page: 1, per_page: 1000 } });
      setHolidays(res.data.holidays || []);
    } catch (e) {
      console.error('Failed to fetch holidays', e);
    }
  }, []);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  const handleAdd = async () => {
    if (!name || !date) return;
    try {
      await api.post('/holidays/create/', { name, date, description, is_active: true });
      setName('');
      setDate('');
      setDescription('');
      fetchHolidays();
    } catch (e) {
      console.error('Failed to add holiday', e);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/holidays/${id}/delete/`);
      fetchHolidays();
    } catch (e) {
      console.error('Failed to delete holiday', e);
    }
  };

  const handleChangePage = (event: unknown, newPage: number) => setPage(newPage);
  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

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
                  selected={item.title === 'Holiday Calendar'}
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
                          fontWeight: item.title === 'Holiday Calendar' ? 'bold' : 'medium',
                          color: item.title === 'Holiday Calendar' ? item.color : '#1a202c',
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
        {/* Top App Bar */}
        <AppBar
          position="static"
          elevation={0}
          sx={{
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e1e5e9',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
          }}
        >
          <Toolbar sx={{ px: 3 }}>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="h5" sx={{ color: '#1a202c', fontWeight: 'bold' }}>
                Holiday Calendar
              </Typography>
              <Typography variant="body2" sx={{ color: '#64748b' }}>
                Manage company holidays and special days
              </Typography>
            </Box>
          </Toolbar>
        </AppBar>

        <Container maxWidth="lg" sx={{ py: 4 }}>
          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0', mb: 3 }}>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                alignItems={{ xs: 'stretch', sm: 'center' }}
              >
                <TextField
                  label="Holiday Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  size="small"
                  fullWidth
                />
                <TextField
                  label="Date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  size="small"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                />
                <TextField
                  label="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  size="small"
                  fullWidth
                />
                <Button
                  variant="contained"
                  startIcon={<Add />}
                  onClick={handleAdd}
                  disabled={!name || !date}
                  sx={{ minWidth: '120px' }}
                >
                  Add Holiday
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <Event sx={{ color: '#667eea' }} />
                <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                  Company Holidays
                </Typography>
                <Chip label={`${holidays.length}`} size="small" sx={{ ml: 'auto' }} />
              </Stack>

              <Table size="small">
                <TableHead>
                  <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                    <TableCell sx={{ fontWeight: 'bold' }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Description</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }} align="right">
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {holidays
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((h) => (
                      <TableRow key={h.id} hover>
                        <TableCell>{new Date(h.date).toLocaleDateString()}</TableCell>
                        <TableCell>{h.name}</TableCell>
                        <TableCell>{h.description || '-'}</TableCell>
                        <TableCell align="right">
                          <IconButton color="error" onClick={() => handleDelete(h.id)}>
                            <Delete />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
              <TablePagination
                rowsPerPageOptions={[5, 10, 25]}
                component="div"
                count={holidays.length}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                sx={{ borderTop: '1px solid #e2e8f0' }}
              />
            </CardContent>
          </Card>
        </Container>
      </Box>
    </Box>
  );
};

export default HolidayCalendar;
