"""
API views for reports
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.http import HttpResponse
import openpyxl
from io import BytesIO
from datetime import datetime, date
from employees.models import Employee
from attendance.models import AttendanceRecord


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def monthly_report_api(request):
    """
    API endpoint to generate monthly attendance report
    """
    month_year = request.GET.get('month_year')
    
    if not month_year:
        return Response(
            {'error': 'month_year parameter is required (format: YYYY-MM)'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        year, month = month_year.split('-')
        
        # Create Excel workbook
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = f"Attendance Report {month_year}"
        
        # Headers
        headers = [
            'Employee ID', 'Employee Name', 'Department', 'Total Days',
            'Present Days', 'Absent Days', 'WFH Days', 'Half Days',
            'Short Leaves', 'Attendance Rate (%)'
        ]
        
        for col, header in enumerate(headers, 1):
            ws.cell(row=1, column=col, value=header)
        
        # Get all active employees
        employees = Employee.objects.filter(is_active=True).order_by('employee_id')
        
        row = 2
        for employee in employees:
            # Get attendance records for the month
            records = AttendanceRecord.objects.filter(
                employee=employee,
                date__year=int(year),
                date__month=int(month)
            )
            
            total_days = records.count()
            present_days = records.filter(status='P').count()
            absent_days = records.filter(status='A').count()
            wfh_days = records.filter(status='WFH').count()
            half_days = records.filter(status='½P').count()
            short_leaves = records.filter(status='SL').count()
            
            attendance_rate = (present_days / total_days * 100) if total_days > 0 else 0
            
            # Write data to Excel
            ws.cell(row=row, column=1, value=employee.employee_id)
            ws.cell(row=row, column=2, value=employee.name)
            ws.cell(row=row, column=3, value=employee.department)
            ws.cell(row=row, column=4, value=total_days)
            ws.cell(row=row, column=5, value=present_days)
            ws.cell(row=row, column=6, value=absent_days)
            ws.cell(row=row, column=7, value=wfh_days)
            ws.cell(row=row, column=8, value=half_days)
            ws.cell(row=row, column=9, value=short_leaves)
            ws.cell(row=row, column=10, value=round(attendance_rate, 2))
            
            row += 1
        
        # Save to BytesIO
        output = BytesIO()
        wb.save(output)
        output.seek(0)
        
        # Create HTTP response
        response = HttpResponse(
            output.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = f'attachment; filename="attendance_report_{month_year}.xlsx"'
        
        return response
        
    except ValueError:
        return Response(
            {'error': 'Invalid month_year format. Use YYYY-MM'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    except Exception as e:
        return Response(
            {'error': f'Error generating report: {str(e)}'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def employee_report_api(request):
    """
    API endpoint to get detailed employee attendance report
    """
    employee_id = request.GET.get('employee_id')
    month_year = request.GET.get('month_year')
    
    if not employee_id or not month_year:
        return Response(
            {'error': 'employee_id and month_year are required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        employee = Employee.objects.get(employee_id=employee_id, is_active=True)
        year, month = month_year.split('-')
        
        # Get attendance records
        records = AttendanceRecord.objects.filter(
            employee=employee,
            date__year=int(year),
            date__month=int(month)
        ).order_by('date')
        
        # Calculate statistics
        total_days = records.count()
        present_days = records.filter(status='P').count()
        absent_days = records.filter(status='A').count()
        wfh_days = records.filter(status='WFH').count()
        half_days = records.filter(status='½P').count()
        short_leaves = records.filter(status='SL').count()
        holidays = records.filter(status='H').count()
        week_offs = records.filter(status='WO').count()
        
        attendance_rate = (present_days / total_days * 100) if total_days > 0 else 0
        
        # Prepare detailed records
        detailed_records = []
        for record in records:
            detailed_records.append({
                'date': record.date.strftime('%Y-%m-%d'),
                'status': record.status,
                'in_time': record.in_time.strftime('%H:%M') if record.in_time else None,
                'out_time': record.out_time.strftime('%H:%M') if record.out_time else None,
                'total_hours': str(record.total_hours),
                'is_manual_entry': record.is_manual_entry,
            })
        
        return Response({
            'employee': {
                'employee_id': employee.employee_id,
                'name': employee.name,
                'department': employee.department,
            },
            'month_year': month_year,
            'statistics': {
                'total_days': total_days,
                'present_days': present_days,
                'absent_days': absent_days,
                'wfh_days': wfh_days,
                'half_days': half_days,
                'short_leaves': short_leaves,
                'holidays': holidays,
                'week_offs': week_offs,
                'attendance_rate': round(attendance_rate, 2),
            },
            'detailed_records': detailed_records,
        }, status=status.HTTP_200_OK)
        
    except Employee.DoesNotExist:
        return Response(
            {'error': 'Employee not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except ValueError:
        return Response(
            {'error': 'Invalid month_year format. Use YYYY-MM'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
