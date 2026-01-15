"""
API views for holiday management
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.core.paginator import Paginator
from holidays.models import Holiday
from .serializers import HolidaySerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def holiday_list_api(request):
    """
    API endpoint to list all holidays
    """
    holidays = Holiday.objects.all().order_by('date')
    
    # Pagination
    page = request.GET.get('page', 1)
    per_page = request.GET.get('per_page', 20)
    
    paginator = Paginator(holidays, per_page)
    page_obj = paginator.get_page(page)
    
    serializer = HolidaySerializer(page_obj, many=True)
    
    return Response({
        'holidays': serializer.data,
        'pagination': {
            'current_page': page_obj.number,
            'total_pages': paginator.num_pages,
            'total_count': paginator.count,
            'has_next': page_obj.has_next(),
            'has_previous': page_obj.has_previous(),
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_holiday_api(request):
    """
    API endpoint to create a new holiday
    """
    serializer = HolidaySerializer(data=request.data)
    
    if serializer.is_valid():
        holiday = serializer.save()
        return Response({
            'message': 'Holiday created successfully',
            'holiday': HolidaySerializer(holiday).data
        }, status=status.HTTP_201_CREATED)
    else:
        return Response({
            'error': 'Invalid data',
            'details': serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_holiday_api(request, holiday_id):
    """
    API endpoint to update a holiday
    """
    try:
        holiday = Holiday.objects.get(id=holiday_id)
        serializer = HolidaySerializer(holiday, data=request.data, partial=True)
        
        if serializer.is_valid():
            holiday = serializer.save()
            return Response({
                'message': 'Holiday updated successfully',
                'holiday': HolidaySerializer(holiday).data
            }, status=status.HTTP_200_OK)
        else:
            return Response({
                'error': 'Invalid data',
                'details': serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)
            
    except Holiday.DoesNotExist:
        return Response(
            {'error': 'Holiday not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_holiday_api(request, holiday_id):
    """
    API endpoint to delete a holiday
    """
    try:
        holiday = Holiday.objects.get(id=holiday_id)
        holiday.delete()
        
        return Response({
            'message': 'Holiday deleted successfully'
        }, status=status.HTTP_200_OK)
        
    except Holiday.DoesNotExist:
        return Response(
            {'error': 'Holiday not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def holiday_stats_api(request):
    """
    API endpoint to get holiday statistics
    """
    from datetime import date
    
    current_year = date.today().year
    
    # Get holidays for current year
    holidays_this_year = Holiday.objects.filter(
        date__year=current_year
    ).count()
    
    # Get holidays for current month
    current_month = date.today().month
    holidays_this_month = Holiday.objects.filter(
        date__year=current_year,
        date__month=current_month
    ).count()
    
    # Get upcoming holidays (next 30 days)
    from datetime import timedelta
    upcoming_date = date.today() + timedelta(days=30)
    upcoming_holidays = Holiday.objects.filter(
        date__gte=date.today(),
        date__lte=upcoming_date
    ).order_by('date')
    
    upcoming_serializer = HolidaySerializer(upcoming_holidays, many=True)
    
    return Response({
        'holidays_this_year': holidays_this_year,
        'holidays_this_month': holidays_this_month,
        'upcoming_holidays': upcoming_serializer.data,
    }, status=status.HTTP_200_OK)
