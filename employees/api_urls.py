"""
API URL patterns for employees app
"""
from django.urls import path
from . import api_views

urlpatterns = [
    path('', api_views.employee_list_api, name='api_employee_list'),
    path('create/', api_views.create_employee_api, name='api_create_employee'),
    path('stats/', api_views.employee_stats_api, name='api_employee_stats'),
    path('<uuid:employee_id>/', api_views.employee_detail_api, name='api_employee_detail'),
    path('<uuid:employee_id>/update/', api_views.update_employee_api, name='api_update_employee'),
    path('comp-off/add/', api_views.add_comp_off_api, name='api_add_comp_off'),
]
