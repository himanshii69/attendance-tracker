from django.contrib import admin
from .models import AttendanceRecord, AttendanceMonth, AttendanceAuditLog, PDFUpload


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = ['employee', 'date', 'status', 'in_time', 'out_time', 'total_hours', 'is_manual_override']
    list_filter = ['status', 'date', 'is_manual_override']
    search_fields = ['employee__name', 'employee__employee_code']
    readonly_fields = ['id', 'created_at', 'updated_at']
    ordering = ['-date', 'employee']


@admin.register(AttendanceMonth)
class AttendanceMonthAdmin(admin.ModelAdmin):
    list_display = ['month_year', 'is_finalized', 'finalized_at', 'finalized_by', 'created_at']
    list_filter = ['is_finalized', 'created_at']
    search_fields = ['month_year']
    readonly_fields = ['created_at', 'updated_at']
    ordering = ['-month_year']


@admin.register(AttendanceAuditLog)
class AttendanceAuditLogAdmin(admin.ModelAdmin):
    list_display = ['action', 'attendance_month', 'changed_by', 'reason', 'created_at']
    list_filter = ['action', 'created_at']
    # Fallback search by month_year text stored in reason or related, since AttendanceRecord has no attendance_month FK
    search_fields = ['changed_by__username', 'reason']
    readonly_fields = ['id', 'created_at']
    ordering = ['-created_at']


@admin.register(PDFUpload)
class PDFUploadAdmin(admin.ModelAdmin):
    list_display = ['file_name', 'month_year', 'uploaded_by', 'uploaded_at', 'processed_employees', 'processing_status']
    list_filter = ['processing_status', 'month_year', 'uploaded_at']
    search_fields = ['file_name', 'month_year', 'uploaded_by__username']
    readonly_fields = ['id', 'uploaded_at', 'file_size']
    ordering = ['-uploaded_at']