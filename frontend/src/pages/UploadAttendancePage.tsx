import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Button,
  AppBar,
  Toolbar,
  IconButton,
  Menu,
  MenuItem,
  LinearProgress,
  Alert,
  Chip,
  Stack,
  Tooltip,
  Fade,
  Zoom,
  Collapse,
  FormControl,
  Select,
  SelectChangeEvent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';
import {
  Business,
  AccountCircle,
  Logout,
  Upload as UploadIcon,
  CloudUpload,
  CheckCircle,
  ArrowBack,
  Refresh,
  FileUpload,
  Close,
  InsertDriveFile,
  Help,
  CalendarMonth,
  History,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

interface UploadAttendancePageProps {
  onLogout: () => void;
}

const UploadAttendancePage: React.FC<UploadAttendancePageProps> = ({ onLogout }) => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [showTips, setShowTips] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [uploadHistory, setUploadHistory] = useState<any[]>([]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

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

  // Note: Upload history functionality removed as per user request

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

  // Download PDF function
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
      // Simulate progress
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
                timeout: 300000, // 5 minutes timeout
              });

      clearInterval(progressInterval);
      setUploadProgress(100);
      
      setUploadResult(response.data);
      
      // Refresh upload history from API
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
        // Reset file input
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

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}>
      {/* Modern App Bar */}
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
              HR Attendance System
            </Typography>
          </Box>
          
          <Box sx={{ flexGrow: 1 }} />
          
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton
              onClick={() => setHistoryModalOpen(true)}
              sx={{ 
                color: '#64748b',
                backgroundColor: '#f7fafc',
                '&:hover': { backgroundColor: '#edf2f7' }
              }}
              title="View Upload History"
            >
              <History />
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
      <Container maxWidth="lg" sx={{ py: 4 }}>
        {/* Header Section */}
        <Box sx={{ mb: 4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Box>
              <Typography variant="h3" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 2 }}>
                Upload Attendance
              </Typography>
              <Typography variant="h6" sx={{ color: '#64748b', fontWeight: 400 }}>
                Upload your monthly attendance PDF to process employee data automatically
              </Typography>
            </Box>
            <Tooltip title="Upload Tips & Guidelines">
              <IconButton
                onClick={() => setShowTips(!showTips)}
                sx={{
                  backgroundColor: '#f0f4ff',
                  color: '#667eea',
                  '&:hover': { backgroundColor: '#e8f0ff' }
                }}
              >
                <Help />
              </IconButton>
            </Tooltip>
          </Box>
          
          {/* Tips Collapse */}
          <Collapse in={showTips}>
            <Fade in={showTips}>
              <Alert 
                severity="info" 
                sx={{ 
                  mt: 2,
                  borderRadius: 2,
                  backgroundColor: '#f0f4ff',
                  border: '1px solid #90cdf4',
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 1 }}>
                  💡 Upload Tips:
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  • Ensure PDF contains attendance data for the current month
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  • File should include employee codes, dates, and working hours
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  • Maximum file size: 10MB • Processing time: 1-2 minutes
                </Typography>
                <Typography variant="body2">
                  • Upload on the last day of each month for best results
                </Typography>
              </Alert>
            </Fade>
          </Collapse>
        </Box>

        {/* Month/Year Selection */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 3 }}>
            Select Period
          </Typography>
          <Box sx={{ 
            display: 'flex', 
            gap: 2, 
            alignItems: 'center',
            p: 3,
            backgroundColor: '#f8fafc',
            borderRadius: 2,
            border: '1px solid #e2e8f0'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarMonth sx={{ color: '#667eea', fontSize: 20 }} />
              <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 'medium' }}>
                For:
              </Typography>
            </Box>
            
            <FormControl sx={{ minWidth: 140 }}>
              <Select
                value={selectedMonth}
                onChange={handleMonthChange}
                displayEmpty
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
            
            <FormControl sx={{ minWidth: 100 }}>
              <Select
                value={selectedYear}
                onChange={handleYearChange}
                displayEmpty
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
                py: 1,
                backgroundColor: '#667eea',
                borderRadius: 2,
                color: 'white',
                fontWeight: 'bold',
                fontSize: '0.875rem'
              }}>
                {new Date(parseInt(selectedYear), parseInt(selectedMonth) - 1).toLocaleDateString('en-US', { 
                  month: 'long', 
                  year: 'numeric' 
                })}
              </Box>
            )}
          </Box>
        </Box>

        {/* Upload Section */}
        <Card sx={{ borderRadius: 4, border: '1px solid #e2e8f0', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
          <CardContent sx={{ p: 6 }}>
            {/* Upload Area */}
            <Box
              sx={{
                border: dragActive ? '2px solid #48bb78' : 
                        selectedFile ? '2px solid #667eea' : '2px dashed #cbd5e0',
                borderRadius: 3,
                p: 6,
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
                    <CloudUpload sx={{ fontSize: 80, color: '#48bb78', mb: 3 }} />
                    <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#2e7d32', mb: 2 }}>
                      Drop PDF here!
                    </Typography>
                    <Typography variant="h6" sx={{ color: '#38a169', mb: 3 }}>
                      Release to upload
                    </Typography>
                  </Box>
                </Zoom>
              ) : selectedFile ? (
                <Fade in={!!selectedFile}>
                  <Box>
                    <Box sx={{ position: 'relative', display: 'inline-block' }}>
                      <InsertDriveFile sx={{ fontSize: 64, color: '#667eea', mb: 2 }} />
                      <CheckCircle 
                        sx={{ 
                          position: 'absolute', 
                          top: -8, 
                          right: -8, 
                          fontSize: 24, 
                          color: '#48bb78',
                          backgroundColor: 'white',
                          borderRadius: '50%'
                        }} 
                      />
                    </Box>
                    <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#1a202c', mb: 1 }}>
                      File Selected Successfully
                    </Typography>
                    <Typography variant="h6" sx={{ color: '#667eea', mb: 2, fontWeight: 500 }}>
                      {selectedFile.name}
                    </Typography>
                    <Chip 
                      label={formatFileSize(selectedFile.size)} 
                      sx={{ 
                        backgroundColor: '#e8f5e8', 
                        color: '#2e7d32',
                        fontWeight: 'bold',
                        fontSize: '0.875rem'
                      }}
                    />
                  </Box>
                </Fade>
              ) : (
                <Box>
                  <CloudUpload sx={{ fontSize: 80, color: '#cbd5e0', mb: 3 }} />
                  <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#4a5568', mb: 2 }}>
                    Drop your PDF here
                  </Typography>
                  <Typography variant="h6" sx={{ color: '#64748b', mb: 3 }}>
                    or click to browse files
                  </Typography>
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<FileUpload />}
                    sx={{
                      backgroundColor: '#667eea',
                      px: 4,
                      py: 1.5,
                      fontSize: '1.1rem',
                      fontWeight: 'bold',
                      borderRadius: 2,
                      '&:hover': { backgroundColor: '#5a67d8' }
                    }}
                  >
                    Choose PDF File
                  </Button>
                  <Typography variant="body2" sx={{ color: '#9ca3af', mt: 2 }}>
                    Supported format: PDF only • Max size: 10MB
                  </Typography>
                </Box>
              )}
            </Box>

            {/* File Actions */}
            {selectedFile && (
              <Box sx={{ mt: 4, display: 'flex', justifyContent: 'center', gap: 3 }}>
                <Button
                  variant="outlined"
                  size="large"
                  onClick={handleRemoveFile}
                  startIcon={<Close />}
                  sx={{ 
                    borderColor: '#e2e8f0',
                    color: '#64748b',
                    px: 4,
                    py: 1.5,
                    fontSize: '1rem',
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
                  size="large"
                  onClick={handleUpload}
                  disabled={uploading || !selectedMonth || !selectedYear}
                  startIcon={uploading ? <Refresh /> : <UploadIcon />}
                  sx={{ 
                    backgroundColor: '#48bb78',
                    px: 6,
                    py: 1.5,
                    fontSize: '1.1rem',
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
              <Box sx={{ mt: 4 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="h6" sx={{ color: '#4a5568', fontWeight: 'bold' }}>
                    Processing PDF... This may take a few minutes for large files.
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#667eea' }}>
                    {uploadProgress}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={uploadProgress}
                  sx={{
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: '#e2e8f0',
                    '& .MuiLinearProgress-bar': {
                      backgroundColor: '#667eea',
                      borderRadius: 6,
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
                  mt: 4,
                  borderRadius: 3,
                  backgroundColor: '#fff5f5',
                  border: '1px solid #feb2b2',
                  fontSize: '1rem',
                  fontWeight: 'medium'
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
                  mt: 4,
                  borderRadius: 3,
                  backgroundColor: '#f0fff4',
                  border: '1px solid #9ae6b4',
                  fontSize: '1rem',
                  fontWeight: 'medium'
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 1 }}>
                  Upload Successful! 🎉
                </Typography>
                <Typography variant="body1">
                  PDF processed successfully! {uploadResult.processed_employees || 0} employees processed.
                </Typography>
              </Alert>
            )}
          </CardContent>
        </Card>
      </Container>

      {/* Upload History Modal */}
      <Dialog 
        open={historyModalOpen} 
        onClose={() => setHistoryModalOpen(false)}
        maxWidth="lg"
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
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <History sx={{ color: '#667eea', mr: 1, fontSize: 24 }} />
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a202c' }}>
              Upload History
            </Typography>
            <Chip 
              label={`${uploadHistory.length} upload${uploadHistory.length > 1 ? 's' : ''}`}
              size="small"
              sx={{ ml: 2, backgroundColor: '#f0f4ff', color: '#667eea' }}
            />
          </Box>
          <IconButton onClick={() => setHistoryModalOpen(false)}>
            <Close />
          </IconButton>
        </DialogTitle>
        
        <DialogContent sx={{ p: 0 }}>
          {uploadHistory.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body1" sx={{ color: '#64748b' }}>
                No upload history available
              </Typography>
            </Box>
          ) : (
            <TableContainer component={Paper} sx={{ boxShadow: 'none' }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>File Name</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Month/Year</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Size</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Employees</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Uploaded At</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', color: '#1a202c' }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {uploadHistory.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <InsertDriveFile sx={{ color: '#667eea', mr: 1, fontSize: 20 }} />
                          <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                            {item.file_name}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#64748b' }}>
                          {item.month_year}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#64748b' }}>
                          {item.file_size_mb} MB
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#64748b' }}>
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
                            fontWeight: 'medium'
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#64748b' }}>
                          {item.uploaded_at}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {item.file_url && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => downloadPDF(item.id, item.file_name)}
                            sx={{ 
                              minWidth: 'auto',
                              px: 2,
                              py: 0.5,
                              fontSize: '0.75rem'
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
            </TableContainer>
          )}
        </DialogContent>
        
        <DialogActions sx={{ p: 3, borderTop: '1px solid #e2e8f0' }}>
          <Button 
            onClick={() => setHistoryModalOpen(false)}
            variant="outlined"
            sx={{ borderRadius: 2 }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default UploadAttendancePage;