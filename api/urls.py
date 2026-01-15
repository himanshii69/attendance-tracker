"""
Main API URL configuration
"""
from django.urls import path, include

urlpatterns = [
    # Authentication endpoints
    path('auth/', include('accounts.api_urls')),
    
    # Employee management endpoints
    path('employees/', include('employees.api_urls')),
    
    # Attendance management endpoints
    path('attendance/', include('attendance.api_urls')),
    
    # Holiday management endpoints
    path('holidays/', include('holidays.api_urls')),
    
    # Reports endpoints
    path('reports/', include('reports.api_urls')),
]
