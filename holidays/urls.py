from django.urls import path
from . import views

app_name = 'holidays'

urlpatterns = [
    path('', views.holidays_view, name='list'),
    path('<uuid:holiday_id>/edit/', views.edit_holiday_view, name='edit'),
    path('<uuid:holiday_id>/delete/', views.delete_holiday_view, name='delete'),
]
