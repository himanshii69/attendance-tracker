from django.contrib import admin
from .models import Employee, LeaveBalance, CompOff


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ['employee_code', 'name', 'email', 'department', 'is_active', 'created_at']
    list_filter = ['department', 'is_active', 'created_at']
    search_fields = ['employee_code', 'name', 'email']
    readonly_fields = ['id', 'created_at', 'updated_at']
    ordering = ['employee_code']


@admin.register(LeaveBalance)
class LeaveBalanceAdmin(admin.ModelAdmin):
    list_display = ['employee', 'month_year', 'earned_leaves', 'short_leaves_used', 'comp_offs', 'lop_days']
    list_filter = ['month_year', 'created_at']
    search_fields = ['employee__name', 'employee__employee_code']
    readonly_fields = ['created_at', 'updated_at']
    ordering = ['-month_year', 'employee']


@admin.register(CompOff)
class CompOffAdmin(admin.ModelAdmin):
    list_display = ['employee', 'earned_date', 'expiry_date', 'amount', 'reason', 'is_used']
    list_filter = ['is_used', 'earned_date', 'expiry_date']
    search_fields = ['employee__name', 'employee__employee_code', 'reason']
    readonly_fields = ['created_at', 'updated_at']
    ordering = ['-earned_date']