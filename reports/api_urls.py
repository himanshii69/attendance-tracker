"""
API URL patterns for reports app
"""
from django.urls import path
from . import api_views

urlpatterns = [
    path('monthly/', api_views.monthly_report_api, name='api_monthly_report'),
    path('employee/', api_views.employee_report_api, name='api_employee_report'),
]
