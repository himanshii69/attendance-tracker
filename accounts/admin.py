from django.contrib import admin
from .models import HRProfile


@admin.register(HRProfile)
class HRProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'employee_id', 'phone', 'department', 'is_active']
    list_filter = ['department', 'is_active', 'created_at']
    search_fields = ['user__username', 'user__first_name', 'user__last_name', 'employee_id']
    readonly_fields = ['created_at', 'updated_at']
    ordering = ['user__username']