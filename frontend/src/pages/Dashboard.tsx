import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  AppBar,
  Toolbar,
  IconButton,
  Menu,
  MenuItem,
  Chip,
  Paper,
  Button,
  Stack,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  LinearProgress,
  Alert,
  FormControl,
  Select,
  SelectChangeEvent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Fade,
  Zoom,
} from '@mui/material';
import {
  Assessment,
  Upload as UploadIcon,
  AccountCircle,
  Logout,
  Business,
  ArrowForward,
  PersonAdd,
  Event,
  CloudUpload,
  CheckCircle,
  FileUpload,
  Close,
  InsertDriveFile,
  CalendarMonth,
  Refresh,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

interface DashboardProps {
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [selectedNav, setSelectedNav] = React.useState('Upload Attendance');
  
  // Upload functionality states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [uploadHistory, setUploadHistory] = useState<any[]>([]);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyRowsPerPage, setHistoryRowsPerPage] = useState(5);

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

  // Fetch upload history
  useEffect(() => {
    const fetchUploadHistory = async () => {
      try {
        const response = await api.get('/attendance/upload-history/');
        setUploadHistory(response.data.history || []);
      } catch (error) {
        console.error('Error fetching upload history:', error);
      }
    };

    fetchUploadHistory();
  }, []);

  // Upload functions
  const handleMonthChange = (event: SelectChangeEvent) => {
    setSelectedMonth(event.target.value);
  };

  const handleYearChange = (event: SelectChangeEvent) => {
    setSelectedYear(event.target.value);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type === 'application/pdf') {
        setSelectedFile(file);
        setError('');
        setUploadResult(null);
      } else {
        setError('Please select a PDF file only.');
        setSelectedFile(null);
      }
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    const files = e.dataTransfer.files;
    if (files && files[0]) {
      const file = files[0];
      if (file.type === 'application/pdf') {
        setSelectedFile(file);
        setError('');
        setUploadResult(null);
      } else {
        setError('Please drop a PDF file only.');
        setSelectedFile(null);
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a PDF file to upload.');
      return;
    }

    if (!selectedMonth || !selectedYear) {
      setError('Please select both month and year.');
      return;
    }

    setUploading(true);
    setError('');
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('pdf_file', selectedFile);
    formData.append('month_year', `${selectedYear}-${selectedMonth.padStart(2, '0')}`);

    try {
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const response = await api.post('/attendance/upload/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 300000,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);
      
      setUploadResult(response.data);
      
      // Refresh upload history
      try {
        const historyResponse = await api.get('/attendance/upload-history/');
        setUploadHistory(historyResponse.data.history || []);
      } catch (historyError) {
        console.error('Error refreshing upload history:', historyError);
      }
      
      // Reset after success
      setTimeout(() => {
        setSelectedFile(null);
        setUploadProgress(0);
        setUploadResult(null);
        const fileInput = document.getElementById('pdf-upload') as HTMLInputElement;
        if (fileInput) fileInput.value = '';
      }, 3000);

    } catch (err: any) {
      console.error('Upload error:', err);
      const errorMessage = err.response?.data?.message || 
                         err.response?.data?.error || 
                         'Upload failed. Please try again.';
      setError(errorMessage);
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setError('');
    setUploadResult(null);
    const fileInput = document.getElementById('pdf-upload') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const downloadPDF = async (uploadId: number, fileName: string) => {
    try {
      const response = await api.get(`/attendance/download-pdf/${uploadId}/`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading PDF:', error);
    }
  };

  const handleHistoryPageChange = (event: unknown, newPage: number) => {
    setHistoryPage(newPage);
  };

  const handleHistoryRowsPerPageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setHistoryRowsPerPage(parseInt(event.target.value, 10));
    setHistoryPage(0);
  };

  const navigationItems = [
    {
      title: 'Upload Attendance',
      color: '#667eea',
      urgent: true,
      route: '/upload',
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
  ];

  const handleNavClick = (item: typeof navigationItems[0]) => {
    setSelectedNav(item.title);
    if (item.title === 'Upload Attendance') {
      // Stay on dashboard for upload functionality
      return;
    }
    navigate(item.route);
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
                  onClick={() => handleNavClick(item)}
                  selected={selectedNav === item.title}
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
                          fontWeight: selectedNav === item.title ? 'bold' : 'medium',
                          color: selectedNav === item.title ? item.color : '#1a202c',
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
                Dashboard
              </Typography>
              <Typography variant="body2" sx={{ color: '#64748b' }}>
                Welcome back! Here's your attendance overview for October 2024.
              </Typography>
            </Box>
            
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

        {/* Main Content */}
        <Container maxWidth="xl" sx={{ py: 3, flexGrow: 1 }}>
          {selectedNav === 'Upload Attendance' ? (
            <Box>
              {/* Upload Section */}
              <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0', mb: 3 }}>
                <CardContent sx={{ p: 4 }}>
                  {/* Month/Year Selection */}
                  <Box sx={{ mb: 3 }}>
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 2 }}>
                      Select Period
                    </Typography>
                    <Box sx={{ 
                      display: 'flex', 
                      gap: 2, 
                      alignItems: 'center',
                      p: 2,
                      backgroundColor: '#f8fafc',
                      borderRadius: 2,
                      border: '1px solid #e2e8f0'
                    }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CalendarMonth sx={{ color: '#667eea', fontSize: 18 }} />
                        <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 'medium' }}>
                          For:
                        </Typography>
                      </Box>
                      
                      <FormControl sx={{ minWidth: 120 }}>
                        <Select
                          value={selectedMonth}
                          onChange={handleMonthChange}
                          displayEmpty
                          size="small"
                          sx={{ 
                            backgroundColor: 'white',
                            borderRadius: 2,
                            '& .MuiOutlinedInput-notchedOutline': {
                              borderColor: '#e2e8f0',
                            },
                            '&:hover .MuiOutlinedInput-notchedOutline': {
                              borderColor: '#667eea',
                            },
                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                              borderColor: '#667eea',
                            }
                          }}
                        >
                          <MenuItem value="" disabled>
                            <em>Select Month</em>
                          </MenuItem>
                          <MenuItem value="01">January</MenuItem>
                          <MenuItem value="02">February</MenuItem>
                          <MenuItem value="03">March</MenuItem>
                          <MenuItem value="04">April</MenuItem>
                          <MenuItem value="05">May</MenuItem>
                          <MenuItem value="06">June</MenuItem>
                          <MenuItem value="07">July</MenuItem>
                          <MenuItem value="08">August</MenuItem>
                          <MenuItem value="09">September</MenuItem>
                          <MenuItem value="10">October</MenuItem>
                          <MenuItem value="11">November</MenuItem>
                          <MenuItem value="12">December</MenuItem>
                        </Select>
                      </FormControl>
                      
                      <Typography variant="body2" sx={{ color: '#64748b' }}>
                        of
                      </Typography>
                      
                      <FormControl sx={{ minWidth: 80 }}>
                        <Select
                          value={selectedYear}
                          onChange={handleYearChange}
                          displayEmpty
                          size="small"
                          sx={{ 
                            backgroundColor: 'white',
                            borderRadius: 2,
                            '& .MuiOutlinedInput-notchedOutline': {
                              borderColor: '#e2e8f0',
                            },
                            '&:hover .MuiOutlinedInput-notchedOutline': {
                              borderColor: '#667eea',
                            },
                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                              borderColor: '#667eea',
                            }
                          }}
                        >
                          <MenuItem value="" disabled>
                            <em>Year</em>
                          </MenuItem>
                          <MenuItem value="2024">2024</MenuItem>
                          <MenuItem value="2025">2025</MenuItem>
                          <MenuItem value="2026">2026</MenuItem>
                        </Select>
                      </FormControl>
                      
                      {selectedMonth && selectedYear && (
                        <Box sx={{ 
                          ml: 2,
                          px: 2,
                          py: 0.5,
                          backgroundColor: '#667eea',
                          borderRadius: 2,
                          color: 'white',
                          fontWeight: 'bold',
                          fontSize: '0.8rem'
                        }}>
                          {new Date(parseInt(selectedYear), parseInt(selectedMonth) - 1).toLocaleDateString('en-US', { 
                            month: 'long', 
                            year: 'numeric' 
                          })}
                        </Box>
                      )}
                    </Box>
                  </Box>

                  {/* Upload Area */}
                  <Box
                    sx={{
                      border: dragActive ? '2px solid #48bb78' : 
                              selectedFile ? '2px solid #667eea' : '2px dashed #cbd5e0',
                      borderRadius: 3,
                      p: 4,
                      textAlign: 'center',
                      backgroundColor: dragActive ? '#f0fff4' :
                                      selectedFile ? '#f0f4ff' : '#fafbfc',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      position: 'relative',
                      transform: dragActive ? 'scale(1.02)' : 'scale(1)',
                      '&:hover': {
                        borderColor: '#667eea',
                        backgroundColor: '#f0f4ff',
                        transform: 'translateY(-2px)',
                      },
                    }}
                    onClick={() => document.getElementById('pdf-upload')?.click()}
                    onDragEnter={handleDragEnter}
                    onDragLeave={handleDragLeave}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                  >
                    <input
                      id="pdf-upload"
                      type="file"
                      accept=".pdf"
                      onChange={handleFileSelect}
                      style={{ display: 'none' }}
                    />
                    
                    {dragActive ? (
                      <Zoom in={dragActive}>
                        <Box>
                          <CloudUpload sx={{ fontSize: 60, color: '#48bb78', mb: 2 }} />
                          <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#2e7d32', mb: 1 }}>
                            Drop PDF here!
                          </Typography>
                          <Typography variant="body1" sx={{ color: '#38a169' }}>
                            Release to upload
                          </Typography>
                        </Box>
                      </Zoom>
                    ) : selectedFile ? (
                      <Fade in={!!selectedFile}>
                        <Box>
                          <Box sx={{ position: 'relative', display: 'inline-block' }}>
                            <InsertDriveFile sx={{ fontSize: 48, color: '#667eea', mb: 1 }} />
                            <CheckCircle 
                              sx={{ 
                                position: 'absolute', 
                                top: -6, 
                                right: -6, 
                                fontSize: 20, 
                                color: '#48bb78',
                                backgroundColor: 'white',
                                borderRadius: '50%'
                              }} 
                            />
                          </Box>
                          <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 1 }}>
                            File Selected Successfully
                          </Typography>
                          <Typography variant="body1" sx={{ color: '#667eea', mb: 1, fontWeight: 500 }}>
                            {selectedFile.name}
                          </Typography>
                          <Chip 
                            label={formatFileSize(selectedFile.size)} 
                            size="small"
                            sx={{ 
                              backgroundColor: '#e8f5e8', 
                              color: '#2e7d32',
                              fontWeight: 'bold',
                            }}
                          />
                        </Box>
                      </Fade>
                    ) : (
                      <Box>
                        <CloudUpload sx={{ fontSize: 60, color: '#cbd5e0', mb: 2 }} />
                        <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#4a5568', mb: 1 }}>
                          Drop your PDF here
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#64748b', mb: 2 }}>
                          or click to browse files
                        </Typography>
                        <Button
                          variant="contained"
                          startIcon={<FileUpload />}
                          sx={{
                            backgroundColor: '#667eea',
                            px: 3,
                            py: 1,
                            fontSize: '1rem',
                            fontWeight: 'bold',
                            borderRadius: 2,
                            '&:hover': { backgroundColor: '#5a67d8' }
                          }}
                        >
                          Choose PDF File
                        </Button>
                        <Typography variant="body2" sx={{ color: '#9ca3af', mt: 1 }}>
                          Supported format: PDF only • Max size: 10MB
                        </Typography>
                      </Box>
                    )}
                  </Box>

                  {/* File Actions */}
                  {selectedFile && (
                    <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', gap: 2 }}>
                      <Button
                        variant="outlined"
                        onClick={handleRemoveFile}
                        startIcon={<Close />}
                        sx={{ 
                          borderColor: '#e2e8f0',
                          color: '#64748b',
                          px: 3,
                          py: 1,
                          fontSize: '0.9rem',
                          fontWeight: 'bold',
                          borderRadius: 2,
                          '&:hover': { 
                            borderColor: '#cbd5e0', 
                            backgroundColor: '#f7fafc',
                            color: '#4a5568'
                          }
                        }}
                      >
                        Remove File
                      </Button>
                      <Button
                        variant="contained"
                        onClick={handleUpload}
                        disabled={uploading || !selectedMonth || !selectedYear}
                        startIcon={uploading ? <Refresh /> : <UploadIcon />}
                        sx={{ 
                          backgroundColor: '#48bb78',
                          px: 4,
                          py: 1,
                          fontSize: '1rem',
                          fontWeight: 'bold',
                          borderRadius: 2,
                          '&:hover': { backgroundColor: '#38a169' },
                          '&:disabled': { backgroundColor: '#cbd5e0' }
                        }}
                      >
                        {uploading ? 'Processing...' : 'Upload & Process'}
                      </Button>
                    </Box>
                  )}

                  {/* Progress Bar */}
                  {uploading && (
                    <Box sx={{ mt: 3 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body1" sx={{ color: '#4a5568', fontWeight: 'bold' }}>
                          Processing PDF... This may take a few minutes for large files.
                        </Typography>
                        <Typography variant="body1" sx={{ fontWeight: 'bold', color: '#667eea' }}>
                          {uploadProgress}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={uploadProgress}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: '#e2e8f0',
                          '& .MuiLinearProgress-bar': {
                            backgroundColor: '#667eea',
                            borderRadius: 4,
                          },
                        }}
                      />
                    </Box>
                  )}

                  {/* Error Display */}
                  {error && (
                    <Alert 
                      severity="error" 
                      sx={{ 
                        mt: 3,
                        borderRadius: 2,
                        backgroundColor: '#fff5f5',
                        border: '1px solid #feb2b2',
                      }}
                    >
                      {error}
                    </Alert>
                  )}

                  {/* Success Display */}
                  {uploadResult && (
                    <Alert 
                      severity="success" 
                      sx={{ 
                        mt: 3,
                        borderRadius: 2,
                        backgroundColor: '#f0fff4',
                        border: '1px solid #9ae6b4',
                      }}
                    >
                      <Typography variant="body1" sx={{ fontWeight: 'bold', mb: 0.5 }}>
                        Upload Successful! 🎉
                      </Typography>
                      <Typography variant="body2">
                        PDF processed successfully! {uploadResult.processed_employees || 0} employees processed.
                      </Typography>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* Upload History */}
              <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
                  <CardContent sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                        Upload History
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip 
                          label={`${uploadHistory.length} upload${uploadHistory.length > 1 ? 's' : ''}`}
                          size="small"
                          sx={{ backgroundColor: '#f0f4ff', color: '#667eea' }}
                        />
                        <IconButton
                          size="small"
                          onClick={async () => {
                            try {
                              const response = await api.get('/attendance/upload-history/');
                              setUploadHistory(response.data.history || []);
                            } catch (error) {
                              console.error('Error refreshing upload history:', error);
                            }
                          }}
                          sx={{ 
                            color: '#667eea',
                            '&:hover': { backgroundColor: '#f0f4ff' }
                          }}
                        >
                          <Refresh sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Box>
                    </Box>
                    
                    {uploadHistory.length === 0 ? (
                      <Box sx={{ p: 3, textAlign: 'center' }}>
                        <Typography variant="body1" sx={{ color: '#64748b' }}>
                          No upload history available
                        </Typography>
                      </Box>
                    ) : (
                      <TableContainer component={Paper} sx={{ boxShadow: 'none', border: '1px solid #e2e8f0', borderRadius: 2 }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>File Name</TableCell>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>Month/Year</TableCell>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>Size</TableCell>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>Employees</TableCell>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>Status</TableCell>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>Uploaded At</TableCell>
                              <TableCell sx={{ fontWeight: 'bold', color: '#1a202c', fontSize: '0.8rem' }}>Actions</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {uploadHistory.slice(historyPage * historyRowsPerPage, historyPage * historyRowsPerPage + historyRowsPerPage).map((item) => (
                              <TableRow 
                                key={item.id} 
                                hover
                                sx={{ 
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease-in-out',
                                  '&:hover': {
                                    backgroundColor: '#f0f4ff',
                                    transform: 'translateY(-1px)',
                                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.15)',
                                    '& .MuiTableCell-root': {
                                      color: '#667eea',
                                    },
                                    '& .MuiChip-root': {
                                      transform: 'scale(1.05)',
                                    },
                                    '& .MuiButton-root': {
                                      backgroundColor: '#667eea',
                                      color: 'white',
                                      transform: 'scale(1.05)',
                                    }
                                  }
                                }}
                                onClick={() => {
                                  // Parse month_year to get month and year
                                  const [year, month] = item.month_year.split('-');
                                  // Navigate to review attendance with the specific month/year
                                  navigate(`/attendance-review?month=${month}&year=${year}`);
                                }}
                              >
                                <TableCell>
                                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <InsertDriveFile sx={{ color: '#667eea', mr: 1, fontSize: 16 }} />
                                    <Typography variant="body2" sx={{ fontWeight: 'medium', fontSize: '0.8rem' }}>
                                      {item.file_name}
                                    </Typography>
                                  </Box>
                                </TableCell>
                                <TableCell>
                                  <Typography variant="body2" sx={{ color: '#64748b', fontSize: '0.8rem' }}>
                                    {item.month_year}
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  <Typography variant="body2" sx={{ color: '#64748b', fontSize: '0.8rem' }}>
                                    {item.file_size_mb} MB
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  <Typography variant="body2" sx={{ color: '#64748b', fontSize: '0.8rem' }}>
                                    {item.processed_employees}
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    label={item.processing_status}
                                    size="small"
                                    sx={{
                                      backgroundColor: item.processing_status === 'COMPLETED' ? '#f0fff4' : 
                                                     item.processing_status === 'FAILED' ? '#fed7d7' : '#fef5e7',
                                      color: item.processing_status === 'COMPLETED' ? '#48bb78' : 
                                             item.processing_status === 'FAILED' ? '#e53e3e' : '#f6ad55',
                                      fontWeight: 'medium',
                                      fontSize: '0.7rem',
                                      height: 20,
                                    }}
                                  />
                                </TableCell>
                                <TableCell>
                                  <Typography variant="body2" sx={{ color: '#64748b', fontSize: '0.8rem' }}>
                                    {item.uploaded_at}
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  {item.file_url && (
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      onClick={(e) => {
                                        e.stopPropagation(); // Prevent row click
                                        downloadPDF(item.id, item.file_name);
                                      }}
                                      sx={{ 
                                        minWidth: 'auto',
                                        px: 1.5,
                                        py: 0.5,
                                        fontSize: '0.7rem',
                                        height: 24,
                                      }}
                                    >
                                      Download
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <TablePagination
                          rowsPerPageOptions={[5, 10, 25]}
                          component="div"
                          count={uploadHistory.length}
                          rowsPerPage={historyRowsPerPage}
                          page={historyPage}
                          onPageChange={handleHistoryPageChange}
                          onRowsPerPageChange={handleHistoryRowsPerPageChange}
                          sx={{ borderTop: '1px solid #e2e8f0' }}
                        />
                      </TableContainer>
                    )}
                  </CardContent>
                </Card>
            </Box>
          ) : (
            /* Quick Actions for other navigation items */
            <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                  <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                    Quick Actions
                  </Typography>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(5, 1fr)' }, gap: 2 }}>
                  {navigationItems.map((action, index) => (
                    <Paper
                      key={index}
                      elevation={0}
                      sx={{
                        p: 3,
                        borderRadius: 2,
                        border: action.urgent ? '2px solid #667eea' : '1px solid #e2e8f0',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        backgroundColor: action.urgent ? '#f0f4ff' : 'white',
                        '&:hover': {
                          borderColor: action.color,
                          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                          transform: 'translateY(-1px)',
                        },
                      }}
                      onClick={() => handleNavClick(action)}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                        <Box
                          sx={{
                            width: 40,
                            height: 40,
                            borderRadius: 2,
                            backgroundColor: `${action.color}20`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mr: 2,
                            color: action.color,
                          }}
                        >
                          {action.title === 'Upload Attendance' && <UploadIcon />}
                          {action.title === 'Review Attendance' && <Assessment />}
                          {action.title === 'Manage Employees' && <PersonAdd />}
                          {action.title === 'Holiday Calendar' && <Event />}
                        </Box>
                        <Box sx={{ flexGrow: 1 }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
                            {action.title}
                          </Typography>
                        </Box>
                        {action.urgent && (
                          <Chip label="Urgent" size="small" color="primary" />
                        )}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', color: action.color }}>
                        <Typography variant="body2" sx={{ fontWeight: 'bold', fontSize: '0.875rem' }}>
                          Access Now
                        </Typography>
                        <ArrowForward sx={{ fontSize: 16, ml: 0.5 }} />
                      </Box>
                    </Paper>
                  ))}
                </Box>
              </CardContent>
            </Card>
          )}
        </Container>
      </Box>
    </Box>
  );
};

export default Dashboard;
