from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse, HttpResponse
from django.views.decorators.http import require_http_methods
from django.core.paginator import Paginator
from django.db.models import Q, Sum, Count
from datetime import datetime, date, timedelta
from decimal import Decimal
import json

from employees.models import Employee, LeaveBalance, CompOff
from attendance.models import AttendanceRecord, AttendanceMonth, AttendanceAuditLog
from holidays.models import Holiday
from attendance.pdf_processor import AttendancePDFProcessor
from attendance.leave_calculator import LeaveCalculationService
from attendance.teams_service import TeamsIntegrationService


@login_required
def dashboard_view(request):
    """
    Main dashboard view
    """
    # Get current month
    current_month = datetime.now().strftime('%Y-%m')
    
    # Get attendance month status
    try:
        attendance_month = AttendanceMonth.objects.get(month_year=current_month)
    except AttendanceMonth.DoesNotExist:
        attendance_month = None
    
    # Get statistics
    stats = {
        'total_employees': Employee.objects.filter(is_active=True).count(),
        'total_holidays': Holiday.objects.filter(is_active=True).count(),
        'current_month_finalized': attendance_month.is_finalized if attendance_month else False,
        'teams_messages_sent': attendance_month.teams_messages_sent if attendance_month else False,
    }
    
    # Get recent activities
    recent_activities = AttendanceAuditLog.objects.select_related(
        'attendance_record__employee',
        'changed_by'
    ).order_by('-created_at')[:10]
    
    # Get employees with negative balance
    negative_balance_employees = LeaveBalance.objects.filter(
        earned_leaves__lt=0,
        month_year=current_month
    ).select_related('employee')[:5]
    
    context = {
        'stats': stats,
        'recent_activities': recent_activities,
        'negative_balance_employees': negative_balance_employees,
        'current_month': current_month,
        'attendance_month': attendance_month,
    }
    
    return render(request, 'dashboard.html', context)


@login_required
def employees_view(request):
    """
    Employee management view
    """
    search_query = request.GET.get('search', '')
    page_number = request.GET.get('page', 1)
    
    employees = Employee.objects.filter(is_active=True)
    
    if search_query:
        employees = employees.filter(
            Q(name__icontains=search_query) |
            Q(employee_code__icontains=search_query) |
            Q(department__icontains=search_query)
        )
    
    paginator = Paginator(employees, 20)
    page_obj = paginator.get_page(page_number)
    
    context = {
        'employees': page_obj,
        'search_query': search_query,
    }
    
    return render(request, 'employees/list.html', context)


@login_required
def employee_detail_view(request, employee_id):
    """
    Employee detail view
    """
    try:
        employee = Employee.objects.get(id=employee_id)
    except Employee.DoesNotExist:
        messages.error(request, 'Employee not found.')
        return redirect('employees')
    
    # Get current month leave balance
    current_month = datetime.now().strftime('%Y-%m')
    try:
        leave_balance = LeaveBalance.objects.get(
            employee=employee,
            month_year=current_month
        )
    except LeaveBalance.DoesNotExist:
        leave_balance = None
    
    # Get recent attendance records
    recent_attendance = AttendanceRecord.objects.filter(
        employee=employee
    ).order_by('-date')[:30]
    
    # Get comp-offs
    comp_offs = CompOff.objects.filter(
        employee=employee,
        is_used=False
    ).order_by('-earned_date')
    
    context = {
        'employee': employee,
        'leave_balance': leave_balance,
        'recent_attendance': recent_attendance,
        'comp_offs': comp_offs,
    }
    
    return render(request, 'employees/detail.html', context)


@login_required
def attendance_upload_view(request):
    """
    PDF upload view
    """
    # Check if upload is allowed (last day of month)
    from datetime import datetime, date, timedelta
    today = date.today()
    last_day_of_month = (today.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    
    # TEMPORARY: Allow uploads for testing (remove this in production)
    # To revert to production mode, change the next line to:
    # upload_allowed = today == last_day_of_month
    upload_allowed = True  # Set to False in production: today == last_day_of_month
    
    if request.method == 'POST':
        if not upload_allowed:
            messages.error(request, 'PDF upload is only allowed on the last day of the month.')
            return render(request, 'attendance/upload.html', {'upload_allowed': upload_allowed})
        
        pdf_file = request.FILES.get('pdf_file')
        month_year = request.POST.get('month_year')
        
        if not pdf_file or not month_year:
            messages.error(request, 'Please select a PDF file and specify the month.')
            return render(request, 'attendance/upload.html', {'upload_allowed': upload_allowed})
        
        # Check if month is already finalized
        try:
            attendance_month = AttendanceMonth.objects.get(month_year=month_year)
            if attendance_month.is_finalized:
                messages.error(request, 'This month is already finalized.')
                return render(request, 'attendance/upload.html', {'upload_allowed': upload_allowed})
        except AttendanceMonth.DoesNotExist:
            pass
        
        # Save uploaded file
        import os
        from django.conf import settings
        
        upload_dir = os.path.join(settings.MEDIA_ROOT, 'uploads')
        os.makedirs(upload_dir, exist_ok=True)
        
        file_path = os.path.join(upload_dir, f"{month_year}_{pdf_file.name}")
        with open(file_path, 'wb') as f:
            for chunk in pdf_file.chunks():
                f.write(chunk)
        
        # Process PDF
        processor = AttendancePDFProcessor(file_path, month_year)
        result = processor.process_pdf()
        
        if result['success']:
            messages.success(
                request, 
                f"PDF processed successfully. {result['processed_employees']} employees processed."
            )
            if result['errors']:
                for error in result['errors']:
                    messages.warning(request, error)
        else:
            messages.error(request, f"Error processing PDF: {result['errors']}")
        
        # Clean up uploaded file
        try:
            os.remove(file_path)
        except:
            pass
    
    return render(request, 'attendance/upload.html', {'upload_allowed': upload_allowed})


@login_required
def attendance_month_view(request, month_year):
    """
    Monthly attendance view
    """
    try:
        attendance_month = AttendanceMonth.objects.get(month_year=month_year)
    except AttendanceMonth.DoesNotExist:
        messages.error(request, 'Attendance month not found.')
        return redirect('attendance:dashboard')
    
    # Get all employees with their attendance
    employees = Employee.objects.filter(is_active=True)
    
    # Get attendance records for the month
    year, month = month_year.split('-')
    attendance_records = AttendanceRecord.objects.filter(
        date__year=int(year),
        date__month=int(month)
    ).select_related('employee')
    
    # Group by employee
    employee_attendance = {}
    for record in attendance_records:
        emp_id = record.employee.id
        if emp_id not in employee_attendance:
            employee_attendance[emp_id] = {
                'employee': record.employee,
                'records': []
            }
        employee_attendance[emp_id]['records'].append(record)
    
    context = {
        'attendance_month': attendance_month,
        'month_year': month_year,
        'employee_attendance': employee_attendance,
        'employees': employees,
    }
    
    return render(request, 'attendance/month.html', context)


@login_required
@require_http_methods(["POST"])
def finalize_month_view(request, month_year):
    """
    Finalize month and send Teams messages
    """
    try:
        # Calculate leaves
        calculator = LeaveCalculationService(month_year)
        result = calculator.calculate_monthly_leaves()
        
        if not result['success']:
            messages.error(request, f"Error calculating leaves: {result['error']}")
            return redirect('attendance_month', month_year=month_year)
        
        # Finalize month
        result = calculator.finalize_month(request.user)
        
        if not result['success']:
            messages.error(request, f"Error finalizing month: {result['error']}")
            return redirect('attendance_month', month_year=month_year)
        
        # Send Teams messages
        teams_service = TeamsIntegrationService(month_year)
        teams_result = teams_service.send_leave_balance_messages(request.user)
        
        if teams_result['success']:
            messages.success(request, f"Month finalized and {teams_result['sent_count']} Teams messages sent.")
        else:
            messages.warning(request, f"Month finalized but Teams messages failed: {teams_result['error']}")
        
        return redirect('attendance_month', month_year=month_year)
        
    except Exception as e:
        messages.error(request, f"Error: {str(e)}")
        return redirect('attendance_month', month_year=month_year)


@login_required
def holidays_view(request):
    """
    Holiday management view
    """
    if request.method == 'POST':
        date_str = request.POST.get('date')
        name = request.POST.get('name')
        description = request.POST.get('description', '')
        
        if date_str and name:
            try:
                holiday_date = datetime.strptime(date_str, '%Y-%m-%d').date()
                Holiday.objects.create(
                    date=holiday_date,
                    name=name,
                    description=description
                )
                messages.success(request, 'Holiday added successfully.')
            except ValueError:
                messages.error(request, 'Invalid date format.')
            except Exception as e:
                messages.error(request, f'Error adding holiday: {str(e)}')
        else:
            messages.error(request, 'Please fill in all required fields.')
    
    holidays = Holiday.objects.filter(is_active=True).order_by('date')
    
    context = {
        'holidays': holidays,
    }
    
    return render(request, 'holidays/list.html', context)


@login_required
def comp_off_view(request):
    """
    Comp-off management view
    """
    if request.method == 'POST':
        employee_id = request.POST.get('employee_id')
        earned_date = request.POST.get('earned_date')
        amount = request.POST.get('amount')
        reason = request.POST.get('reason', '')
        
        if employee_id and earned_date and amount:
            try:
                employee = Employee.objects.get(id=employee_id)
                earned_date_obj = datetime.strptime(earned_date, '%Y-%m-%d').date()
                
                CompOff.objects.create(
                    employee=employee,
                    earned_date=earned_date_obj,
                    amount=Decimal(amount),
                    reason=reason
                )
                messages.success(request, 'Comp-off added successfully.')
            except Employee.DoesNotExist:
                messages.error(request, 'Employee not found.')
            except ValueError:
                messages.error(request, 'Invalid date or amount format.')
            except Exception as e:
                messages.error(request, f'Error adding comp-off: {str(e)}')
        else:
            messages.error(request, 'Please fill in all required fields.')
    
    comp_offs = CompOff.objects.filter(is_used=False).select_related('employee').order_by('-earned_date')
    
    context = {
        'comp_offs': comp_offs,
    }
    
    return render(request, 'comp_off/list.html', context)