"""
API views for employee management
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.core.paginator import Paginator
from employees.models import Employee, LeaveBalance, CompOff
from .serializers import EmployeeSerializer, LeaveBalanceSerializer, CompOffSerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def employee_list_api(request):
    """
    API endpoint to list all employees with pagination
    """
    employees = Employee.objects.filter(is_active=True).order_by('employee_code')
    
    # Pagination
    page = request.GET.get('page', 1)
    per_page = request.GET.get('per_page', 20)
    
    paginator = Paginator(employees, per_page)
    page_obj = paginator.get_page(page)
    
    serializer = EmployeeSerializer(page_obj, many=True)
    
    return Response({
        'employees': serializer.data,
        'pagination': {
            'current_page': page_obj.number,
            'total_pages': paginator.num_pages,
            'total_count': paginator.count,
            'has_next': page_obj.has_next(),
            'has_previous': page_obj.has_previous(),
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def employee_detail_api(request, employee_id):
    """
    API endpoint to get employee details including leave balances
    """
    try:
        employee = Employee.objects.get(id=employee_id, is_active=True)
        serializer = EmployeeSerializer(employee)
        
        # Get leave balances
        leave_balances = LeaveBalance.objects.filter(employee=employee)
        leave_serializer = LeaveBalanceSerializer(leave_balances, many=True)
        
        # Get comp-offs
        comp_offs = CompOff.objects.filter(employee=employee, is_used=False)
        comp_off_serializer = CompOffSerializer(comp_offs, many=True)
        
        return Response({
            'employee': serializer.data,
            'leave_balances': leave_serializer.data,
            'comp_offs': comp_off_serializer.data,
        }, status=status.HTTP_200_OK)
        
    except Employee.DoesNotExist:
        return Response(
            {'error': 'Employee not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_comp_off_api(request):
    """
    API endpoint to add comp-off for an employee
    """
    employee_id = request.data.get('employee_id')
    days = request.data.get('days')
    reason = request.data.get('reason', '')
    earned_date = request.data.get('earned_date')
    
    if not all([employee_id, days, earned_date]):
        return Response(
            {'error': 'employee_id, days, and earned_date are required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        employee = Employee.objects.get(id=employee_id, is_active=True)
        
        from decimal import Decimal
        comp_off = CompOff.objects.create(
            employee=employee,
            amount=Decimal(str(days)),
            reason=reason,
            earned_date=earned_date
        )
        
        serializer = CompOffSerializer(comp_off)
        return Response({
            'message': 'Comp-off added successfully',
            'comp_off': serializer.data
        }, status=status.HTTP_201_CREATED)
        
    except Employee.DoesNotExist:
        return Response(
            {'error': 'Employee not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        return Response(
            {'error': f'Error adding comp-off: {str(e)}'}, 
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def employee_stats_api(request):
    """
    API endpoint to get employee statistics
    """
    total_employees = Employee.objects.filter(is_active=True).count()
    
    # Get employees with negative leave balance
    negative_balance_employees = Employee.objects.filter(
        is_active=True,
        leave_balances__earned_leaves__lt=0
    ).distinct().count()
    
    # Get employees with expiring comp-offs (next 30 days)
    from datetime import date, timedelta
    expiry_date = date.today() + timedelta(days=30)
    expiring_comp_offs = CompOff.objects.filter(
        employee__is_active=True,
        is_used=False,
        expiry_date__lte=expiry_date
    ).count()
    
    return Response({
        'total_employees': total_employees,
        'negative_balance_employees': negative_balance_employees,
        'expiring_comp_offs': expiring_comp_offs,
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_employee_api(request):
    """
    API endpoint to create a new employee
    """
    serializer = EmployeeSerializer(data=request.data)
    
    if serializer.is_valid():
        serializer.save()
        return Response({
            'success': True,
            'message': 'Employee created successfully',
            'employee': serializer.data
        }, status=status.HTTP_201_CREATED)
    else:
        return Response(
            {'error': serializer.errors}, 
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def update_employee_api(request, employee_id):
    """
    API endpoint to update employee information including email
    """
    try:
        employee = Employee.objects.get(id=employee_id, is_active=True)
        serializer = EmployeeSerializer(employee, data=request.data, partial=True)
        
        if serializer.is_valid():
            serializer.save()
            return Response({
                'success': True,
                'message': 'Employee updated successfully',
                'employee': serializer.data
            })
        else:
            return Response(
                {'error': serializer.errors}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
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
