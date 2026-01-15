import React from 'react';
import { Box, Container, Typography, Button } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

const PlaceholderPage: React.FC<{ title: string; description: string }> = ({ title, description }) => {
  const navigate = useNavigate();

  return (
    <Box sx={{ flexGrow: 1, minHeight: '100vh', backgroundColor: '#f5f5f5' }}>
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => navigate('/dashboard')}
          sx={{ mb: 3 }}
        >
          Back to Dashboard
        </Button>
        
        <Box textAlign="center" mt={8}>
          <Typography variant="h3" component="h1" gutterBottom fontWeight="bold">
            {title}
          </Typography>
          <Typography variant="h6" color="text.secondary" mb={4}>
            {description}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            This page is under development. Coming soon!
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default PlaceholderPage;
