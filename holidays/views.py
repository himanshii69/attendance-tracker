from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from .models import Holiday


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
                from datetime import datetime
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
@require_http_methods(["POST"])
def edit_holiday_view(request, holiday_id):
    """
    Edit holiday view
    """
    try:
        holiday = Holiday.objects.get(id=holiday_id)
        
        date_str = request.POST.get('date')
        name = request.POST.get('name')
        description = request.POST.get('description', '')
        is_active = request.POST.get('is_active') == 'on'
        
        if date_str and name:
            from datetime import datetime
            holiday.date = datetime.strptime(date_str, '%Y-%m-%d').date()
            holiday.name = name
            holiday.description = description
            holiday.is_active = is_active
            holiday.save()
            
            messages.success(request, 'Holiday updated successfully.')
        else:
            messages.error(request, 'Please fill in all required fields.')
            
    except Holiday.DoesNotExist:
        messages.error(request, 'Holiday not found.')
    except ValueError:
        messages.error(request, 'Invalid date format.')
    except Exception as e:
        messages.error(request, f'Error updating holiday: {str(e)}')
    
    return redirect('holidays:list')


@login_required
@require_http_methods(["POST"])
def delete_holiday_view(request, holiday_id):
    """
    Delete holiday view
    """
    try:
        holiday = Holiday.objects.get(id=holiday_id)
        holiday_name = holiday.name
        holiday.delete()
        messages.success(request, f'Holiday "{holiday_name}" deleted successfully.')
    except Holiday.DoesNotExist:
        messages.error(request, 'Holiday not found.')
    except Exception as e:
        messages.error(request, f'Error deleting holiday: {str(e)}')
    
    return redirect('holidays:list')