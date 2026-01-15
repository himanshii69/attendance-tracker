"""
API views for attendance management
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.http import FileResponse, Http404
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.conf import settings
import os
from datetime import datetime, date, timedelta
from attendance.models import AttendanceRecord, AttendanceMonth, PDFUpload
from attendance.pdf_processor import AttendancePDFProcessor
from attendance.leave_calculator import LeaveCalculationService
from employees.models import Employee, LeaveBalance, CompOff
from django.db.models import Q, Count, Sum
from collections import defaultdict


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_attendance_pdf_api(request):
    """
    API endpoint to upload and process attendance PDF
    """
    pdf_file = request.FILES.get('pdf_file')
    month_year = request.data.get('month_year')
    
    if not pdf_file or not month_year:
        return Response(
            {'error': 'PDF file and month_year are required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Check if upload is allowed (last day of month)
    today = date.today()
    last_day_of_month = (today.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    
    # TEMPORARY: Allow uploads for testing (remove this in production)
    upload_allowed = True  # Set to False in production: today == last_day_of_month
    
    if not upload_allowed:
        return Response(
            {'error': 'PDF upload is only allowed on the last day of the month'}, 
            status=status.HTTP_403_FORBIDDEN
        )
    
    try:
        # Create PDFUpload record
        pdf_upload = PDFUpload.objects.create(
            file_name=pdf_file.name,
            file_path=pdf_file,
            file_size=pdf_file.size,
            month_year=month_year,
            uploaded_by=request.user,
            processing_status='PROCESSING'
        )
        
        # Save uploaded file temporarily for processing
        file_path = os.path.join(settings.MEDIA_ROOT, 'temp_attendance.pdf')
        with open(file_path, 'wb') as f:
            for chunk in pdf_file.chunks():
                f.write(chunk)
        
        # Process PDF
        processor = AttendancePDFProcessor(file_path, month_year)
        result = processor.process_pdf()
        
        # Update PDFUpload record with results
        pdf_upload.processed_employees = result['processed_employees']
        if result['success']:
            pdf_upload.processing_status = 'COMPLETED'
        else:
            pdf_upload.processing_status = 'FAILED'
            pdf_upload.error_message = '; '.join(result['errors'])
        pdf_upload.save()
        
        # Clean up temporary file
        if os.path.exists(file_path):
            os.remove(file_path)
        
        if result['success']:
            return Response({
                'message': 'PDF processed successfully',
                'processed_employees': result['processed_employees'],
                'errors': result['errors']
            }, status=status.HTTP_200_OK)
        else:
            print(f"DEBUG: PDF Processing failed with errors: {result['errors']}")
            return Response({
                'error': 'Failed to process PDF',
                'errors': result['errors'],
                'message': f"Processing failed: {'; '.join(result['errors'])}"
            }, status=status.HTTP_400_BAD_REQUEST)
            
    except Exception as e:
        # Clean up temporary file if it exists
        if 'file_path' in locals() and os.path.exists(file_path):
            os.remove(file_path)
        
        return Response(
            {'error': f'Error processing PDF: {str(e)}'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def attendance_stats_api(request):
    """
    API endpoint to get attendance statistics
    """
    today = date.today()
    current_month = today.strftime('%Y-%m')
    
    # Get current month attendance
    try:
        attendance_month = AttendanceMonth.objects.get(month_year=current_month)
        
        # Count attendance records for current month
        total_records = AttendanceRecord.objects.filter(
            date__year=today.year,
            date__month=today.month
        ).count()
        
        present_count = AttendanceRecord.objects.filter(
            date__year=today.year,
            date__month=today.month,
            status='P'
        ).count()
        
        absent_count = AttendanceRecord.objects.filter(
            date__year=today.year,
            date__month=today.month,
            status='A'
        ).count()
        
        wfh_count = AttendanceRecord.objects.filter(
            date__year=today.year,
            date__month=today.month,
            status='WFH'
        ).count()
        
        # Calculate attendance rate
        total_working_days = total_records
        attendance_rate = (present_count / total_working_days * 100) if total_working_days > 0 else 0
        
        return Response({
            'current_month': current_month,
            'total_records': total_records,
            'present_count': present_count,
            'absent_count': absent_count,
            'wfh_count': wfh_count,
            'attendance_rate': round(attendance_rate, 2),
            'is_finalized': attendance_month.is_finalized,
        }, status=status.HTTP_200_OK)
        
    except AttendanceMonth.DoesNotExist:
        return Response({
            'current_month': current_month,
            'total_records': 0,
            'present_count': 0,
            'absent_count': 0,
            'wfh_count': 0,
            'attendance_rate': 0,
            'is_finalized': False,
        }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def attendance_records_api(request):
    """
    API endpoint to get attendance records for a specific employee and month
    """
    employee_code = request.GET.get('employee_code')
    month_year = request.GET.get('month_year')
    
    if not employee_code or not month_year:
        return Response(
            {'error': 'employee_code and month_year are required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        employee = Employee.objects.get(employee_code=employee_code, is_active=True)
        
        # Parse month_year (format: YYYY-MM)
        year, month = month_year.split('-')
        
        records = AttendanceRecord.objects.filter(
            employee=employee,
            date__year=int(year),
            date__month=int(month)
        ).order_by('date')
        
        attendance_data = []
        for record in records:
            attendance_data.append({
                'date': record.date.strftime('%Y-%m-%d'),
                'status': record.status,
                'in_time': record.in_time.strftime('%H:%M') if record.in_time else None,
                'out_time': record.out_time.strftime('%H:%M') if record.out_time else None,
                'total_hours': str(record.total_hours),
                'is_manual_override': record.is_manual_override,
            })
        
        return Response({
            'employee_code': employee_code,
            'employee_name': employee.name,
            'month_year': month_year,
            'records': attendance_data,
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


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def calculate_leaves_api(request):
    """Manually trigger leave calculations for a specific month"""
    try:
        month_year = request.data.get('month_year')
        if not month_year:
            return Response(
                {'error': 'month_year is required'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        calculator = LeaveCalculationService(month_year)
        result = calculator.calculate_monthly_leaves()
        
        if result['success']:
            return Response({
                'message': result['message'],
                'employees_processed': result['employees_processed']
            }, status=status.HTTP_200_OK)
        else:
            return Response(
                {'error': result['error']}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def upload_history_api(request):
    """
    Get upload history for PDF files
    """
    try:
        uploads = PDFUpload.objects.all().order_by('-uploaded_at')
        
        history = []
        for upload in uploads:
            history.append({
                'id': upload.id,
                'file_name': upload.file_name,
                'file_size_mb': upload.file_size_mb,
                'month_year': upload.month_year,
                'uploaded_by': upload.uploaded_by.username,
                'uploaded_at': upload.uploaded_at.strftime('%Y-%m-%d %H:%M:%S'),
                'processed_employees': upload.processed_employees,
                'processing_status': upload.processing_status,
                'error_message': upload.error_message,
                'file_url': upload.file_path.url if upload.file_path else None
            })
        
        return Response({
            'history': history,
            'total_uploads': len(history)
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_pdf_api(request, upload_id):
    """
    Download a previously uploaded PDF file
    """
    try:
        pdf_upload = PDFUpload.objects.get(id=upload_id)
        
        if not pdf_upload.file_path:
            return Response(
                {'error': 'File not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        
        file_path = pdf_upload.file_path.path
        if not os.path.exists(file_path):
            return Response(
                {'error': 'File no longer exists on server'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        
        response = FileResponse(
            open(file_path, 'rb'),
            content_type='application/pdf',
            filename=pdf_upload.file_name
        )
        return response
        
    except PDFUpload.DoesNotExist:
        return Response(
            {'error': 'Upload record not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def leave_stats_api(request):
    """Get detailed leave statistics"""
    try:
        # Get current month
        current_date = date.today()
        current_month = f"{current_date.year}-{current_date.month:02d}"
        
        # Get all employees with their leave balances
        employees = Employee.objects.filter(is_active=True)
        leave_stats = []
        
        for employee in employees:
            try:
                leave_balance = LeaveBalance.objects.get(
                    employee=employee,
                    month_year=current_month
                )
                
                # Get comp-offs
                comp_offs = CompOff.objects.filter(
                    employee=employee,
                    is_used=False,
                    expiry_date__gte=current_date
                )
                
                # Calculate expiring comp-offs (within 30 days)
                expiring_soon = comp_offs.filter(
                    expiry_date__lte=current_date + timedelta(days=30)
                ).count()
                
                leave_stats.append({
                    'employee_id': employee.id,
                    'employee_code': employee.employee_code,
                    'employee_name': employee.name,
                    'department': employee.department,
                    'earned_leaves': float(leave_balance.earned_leaves),
                    'short_leaves_remaining': max(0, settings.SHORT_LEAVES_PER_MONTH - leave_balance.short_leaves_used),
                    'comp_offs_available': comp_offs.count(),
                    'comp_offs_expiring_soon': expiring_soon,
                    'lop_days': float(leave_balance.lop_days),
                    'has_negative_balance': leave_balance.earned_leaves < 0 or leave_balance.lop_days > 0
                })
                
            except LeaveBalance.DoesNotExist:
                # Employee has no leave balance yet
                leave_stats.append({
                    'employee_id': employee.id,
                    'employee_code': employee.employee_code,
                    'employee_name': employee.name,
                    'department': employee.department,
                    'earned_leaves': 0,
                    'short_leaves_remaining': settings.SHORT_LEAVES_PER_MONTH,
                    'comp_offs_available': 0,
                    'comp_offs_expiring_soon': 0,
                    'lop_days': 0,
                    'has_negative_balance': False
                })
        
        # Calculate summary statistics
        total_employees = len(leave_stats)
        negative_balance_employees = sum(1 for stat in leave_stats if stat['has_negative_balance'])
        total_expiring_comp_offs = sum(stat['comp_offs_expiring_soon'] for stat in leave_stats)
        total_lop_days = sum(stat['lop_days'] for stat in leave_stats)
        
        return Response({
            'current_month': current_month,
            'summary': {
                'total_employees': total_employees,
                'negative_balance_employees': negative_balance_employees,
                'expiring_comp_offs': total_expiring_comp_offs,
                'total_lop_days': total_lop_days
            },
            'employee_details': leave_stats
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def attendance_records_api(request):
    """
    Get attendance records for review
    """
    month = request.GET.get('month')
    year = request.GET.get('year')
    
    if not month or not year:
        return Response(
            {'error': 'Month and year are required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Create month_year string
        month_year = f"{year}-{month.zfill(2)}"
        
        # Get all attendance records for the month using date parts
        year_int = int(year)
        month_int = int(month)
        records = AttendanceRecord.objects.filter(
            date__year=year_int,
            date__month=month_int,
        ).select_related('employee').order_by('employee__employee_code', 'date')
        
        # Group records by employee
        employee_summaries = defaultdict(lambda: {
            'employee_code': '',
            'employee_name': '',
            'department': '',
            'total_days': 0,
            'present': 0,
            'absent': 0,
            'half_day': 0,
            'short_leave': 0,
            'wfh': 0,
            'earned_leaves': 0,
            'short_leaves_used': 0,
            'comp_offs': 0,
            'lop_days': 0,
            'records': []
        })
        
        for record in records:
            emp_code = record.employee.employee_code
            summary = employee_summaries[emp_code]
            
            # Set employee info (only once)
            if not summary['employee_code']:
                summary['employee_code'] = record.employee.employee_code
                summary['employee_name'] = record.employee.name
                summary['department'] = record.employee.department
            
            # Add record
            summary['records'].append({
                'id': record.id,
                'employee_code': record.employee.employee_code,
                'employee_name': record.employee.name,
                'department': record.employee.department,
                'date': record.date.strftime('%Y-%m-%d'),
                'status': record.status,
                'in_time': record.in_time.strftime('%H:%M') if record.in_time else None,
                'out_time': record.out_time.strftime('%H:%M') if record.out_time else None,
                'total_hours': str(record.total_hours) if record.total_hours else None,
                'is_manual_override': record.is_manual_override,
                'created_at': record.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'updated_at': record.updated_at.strftime('%Y-%m-%d %H:%M:%S')
            })
            
            # Count statuses
            summary['total_days'] += 1
            if record.status == 'P':
                summary['present'] += 1
            elif record.status == 'A':
                summary['absent'] += 1
            elif record.status == '½P':
                summary['half_day'] += 1
            elif record.status == 'SL':
                summary['short_leave'] += 1
            elif record.status == 'WFH':
                summary['wfh'] += 1
        
        # Get leave balances for each employee
        for emp_code, summary in employee_summaries.items():
            try:
                employee = Employee.objects.get(employee_code=emp_code)
                leave_balance = LeaveBalance.objects.filter(
                    employee=employee,
                    month_year=month_year
                ).first()
                
                if leave_balance:
                    summary['earned_leaves'] = float(leave_balance.earned_leaves)
                    summary['short_leaves_used'] = leave_balance.short_leaves_used
                    summary['comp_offs'] = float(leave_balance.comp_offs)
                    summary['lop_days'] = float(leave_balance.lop_days)
            except Employee.DoesNotExist:
                pass
        
        # Convert to list
        summaries = list(employee_summaries.values())
        
        return Response({
            'summaries': summaries,
            'month_year': month_year,
            'total_employees': len(summaries)
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_attendance_record_api(request, record_id):
    """
    Update a specific attendance record
    """
    try:
        record = AttendanceRecord.objects.get(id=record_id)
        
        # Update fields
        if 'status' in request.data:
            record.status = request.data['status']
        if 'in_time' in request.data:
            record.in_time = request.data['in_time'] if request.data['in_time'] else None
        if 'out_time' in request.data:
            record.out_time = request.data['out_time'] if request.data['out_time'] else None
        if 'reason' in request.data:
            record.reason = request.data['reason']
        
        record.is_manual_override = True
        record.save()
        
        return Response({
            'message': 'Record updated successfully',
            'record': {
                'id': record.id,
                'status': record.status,
                'in_time': record.in_time.strftime('%H:%M') if record.in_time else None,
                'out_time': record.out_time.strftime('%H:%M') if record.out_time else None,
                'is_manual_override': record.is_manual_override
            }
        }, status=status.HTTP_200_OK)
        
    except AttendanceRecord.DoesNotExist:
        return Response(
            {'error': 'Record not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_teams_test_api(request):
    """
    API endpoint to send a test Teams message to one employee
    """
    employee_id = request.data.get('employee_id')
    month_year = request.data.get('month_year', '2024-08')
    
    if not employee_id:
        return Response(
            {'error': 'employee_id is required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Get employee
        employee = Employee.objects.get(id=employee_id)
        
        if not employee.email:
            return Response(
                {'error': f'Employee {employee.name} does not have an email address'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Import and use Teams service
        from attendance.teams_service import TeamsIntegrationService
        
        service = TeamsIntegrationService(month_year)
        
        # Send test message
        success = service._send_employee_message(employee)
        
        if success:
            return Response({
                'success': True,
                'message': f'Test message sent successfully to {employee.name} ({employee.email})'
            })
        else:
            return Response({
                'success': False,
                'error': 'Failed to send message (check console/logs for details)'
            })
            
    except Employee.DoesNotExist:
        return Response(
            {'error': 'Employee not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_leave_balance_emails_api(request):
    """
    API endpoint to send leave balance emails to employees
    
    Expected payload:
    {
        "month_year": "2024-08",  # Optional, defaults to last uploaded month
        "employee_ids": ["uuid1", "uuid2"]  # Optional, if provided sends only to these employees
    }
    """
    month_year = request.data.get('month_year')
    employee_ids = request.data.get('employee_ids', [])
    
    if not month_year:
        # Try to get the latest month from upload history
        latest_upload = PDFUpload.objects.filter(
            processing_status='COMPLETED'
        ).order_by('-created_at').first()
        
        if latest_upload:
            month_year = latest_upload.month_year
        else:
            return Response(
                {'error': 'month_year is required. No upload history found.'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
    
    try:
        # Import email service
        from attendance.email_service import EmailNotificationService
        
        service = EmailNotificationService(month_year)
        
        # Send emails
        result = service.send_leave_balance_emails(
            user=request.user,
            employee_ids=employee_ids if employee_ids else None
        )
        
        if result['success']:
            return Response({
                'success': True,
                'message': result['message'],
                'sent_count': result['sent_count'],
                'failed_count': result['failed_count'],
                'errors': result.get('errors', [])
            })
        else:
            return Response(
                {'success': False, 'error': result.get('error', 'Failed to send emails')}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
            
    except Exception as e:
        return Response(
            {'error': str(e)}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )