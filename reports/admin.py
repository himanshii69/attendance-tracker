from django.contrib import admin
from .models import MonthlyReport


@admin.register(MonthlyReport)
class MonthlyReportAdmin(admin.ModelAdmin):
    list_display = ['month_year', 'total_employees', 'total_working_days', 'attendance_percentage', 'generated_at']
    list_filter = ['generated_at']
    search_fields = ['month_year']
    readonly_fields = ['generated_at']
    ordering = ['-month_year']