"""
API URL patterns for attendance app
"""
from django.urls import path
from . import api_views

urlpatterns = [
    path('upload/', api_views.upload_attendance_pdf_api, name='api_upload_pdf'),
    path('stats/', api_views.attendance_stats_api, name='api_attendance_stats'),
    path('records/', api_views.attendance_records_api, name='api_attendance_records'),
    path('records/<int:record_id>/', api_views.update_attendance_record_api, name='api_update_record'),
    path('calculate-leaves/', api_views.calculate_leaves_api, name='api_calculate_leaves'),
    path('leave-stats/', api_views.leave_stats_api, name='api_leave_stats'),
    path('upload-history/', api_views.upload_history_api, name='api_upload_history'),
    path('download-pdf/<int:upload_id>/', api_views.download_pdf_api, name='api_download_pdf'),
    path('send-teams-test/', api_views.send_teams_test_api, name='api_send_teams_test'),
    path('send-emails/', api_views.send_leave_balance_emails_api, name='api_send_emails'),
]
