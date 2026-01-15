#!/usr/bin/env python
"""
Test script for Teams integration
"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hr_attendance_system.settings')
django.setup()

from employees.models import Employee
from attendance.teams_service import TeamsIntegrationService

# Get employee with email
try:
    employee = Employee.objects.get(email='test@example.com')
    print(f"Found employee: {employee.name} ({employee.email})")
    
    # Create service instance
    service = TeamsIntegrationService('2024-08')
    
    # Send test message
    print("\nSending Teams message...")
    success = service._send_employee_message(employee)
    
    if success:
        print("\n✅ SUCCESS: Test message sent!")
    else:
        print("\n⚠️  Message logged to console (webhook not configured)")
    
except Employee.DoesNotExist:
    print("Employee not found with email 'test@example.com'")
except Exception as e:
    print(f"Error: {str(e)}")
    import traceback
    traceback.print_exc()

