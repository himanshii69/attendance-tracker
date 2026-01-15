from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.core.paginator import Paginator
from django.db.models import Q
from .models import Employee, LeaveBalance, CompOff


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
        return redirect('employees:list')
    
    # Get current month leave balance
    from datetime import datetime
    current_month = datetime.now().strftime('%Y-%m')
    try:
        leave_balance = LeaveBalance.objects.get(
            employee=employee,
            month_year=current_month
        )
    except LeaveBalance.DoesNotExist:
        leave_balance = None
    
    # Get recent attendance records
    from attendance.models import AttendanceRecord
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