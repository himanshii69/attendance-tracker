"""
API URL patterns for holidays app
"""
from django.urls import path
from . import api_views

urlpatterns = [
    path('', api_views.holiday_list_api, name='api_holiday_list'),
    path('stats/', api_views.holiday_stats_api, name='api_holiday_stats'),
    path('create/', api_views.create_holiday_api, name='api_create_holiday'),
    path('<uuid:holiday_id>/', api_views.update_holiday_api, name='api_update_holiday'),
    path('<uuid:holiday_id>/delete/', api_views.delete_holiday_api, name='api_delete_holiday'),
]
