from django.urls import path
from . import views

app_name = 'employees'

urlpatterns = [
    path('', views.employees_view, name='list'),
    path('<uuid:employee_id>/', views.employee_detail_view, name='detail'),
]
