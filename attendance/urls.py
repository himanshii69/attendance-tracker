from django.urls import path
from . import views

app_name = 'attendance'

urlpatterns = [
    path('', views.dashboard_view, name='dashboard'),
    path('upload/', views.attendance_upload_view, name='upload'),
    path('month/<str:month_year>/', views.attendance_month_view, name='month'),
    path('month/<str:month_year>/finalize/', views.finalize_month_view, name='finalize_month'),
    path('comp-off/', views.comp_off_view, name='comp_off'),
]
