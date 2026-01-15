"""
Models for attendance management
"""
from django.db import models
from django.contrib.auth.models import User
from employees.models import Employee


class AttendanceRecord(models.Model):
    """Individual attendance record for each employee per day"""
    STATUS_CHOICES = [
        ('P', 'Present'),
        ('A', 'Absent'),
        ('½P', 'Half Day'),
        ('SL', 'Short Leave'),
        ('WFH', 'Work From Home'),
        ('WO', 'Week Off'),
        ('H', 'Holiday'),
    ]
    
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='attendance_records')
    date = models.DateField()
    status = models.CharField(max_length=3, choices=STATUS_CHOICES)
    in_time = models.TimeField(null=True, blank=True)
    out_time = models.TimeField(null=True, blank=True)
    total_hours = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    is_manual_override = models.BooleanField(default=False, verbose_name="Manual Override")
    override_reason = models.CharField(max_length=200, blank=True, verbose_name="Override Reason")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ['employee', 'date']
        ordering = ['-date', 'employee__name']
    
    def __str__(self):
        return f"{self.employee.name} - {self.date} - {self.status}"


class AttendanceMonth(models.Model):
    """Monthly attendance summary"""
    month_year = models.CharField(max_length=7, unique=True)  # Format: YYYY-MM
    is_finalized = models.BooleanField(default=False)
    finalized_at = models.DateTimeField(null=True, blank=True)
    finalized_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-month_year']
    
    def __str__(self):
        return f"Attendance Month: {self.month_year}"


class AttendanceAuditLog(models.Model):
    """Audit log for attendance changes"""
    ACTION_CHOICES = [
        ('CREATE', 'Create'),
        ('UPDATE', 'Update'),
        ('DELETE', 'Delete'),
        ('FINALIZE', 'Finalize'),
        ('UNLOCK', 'Unlock'),
    ]
    
    attendance_month = models.ForeignKey(AttendanceMonth, on_delete=models.CASCADE, related_name='audit_logs')
    action = models.CharField(max_length=10, choices=ACTION_CHOICES)
    changed_by = models.ForeignKey(User, on_delete=models.CASCADE)
    reason = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.action} by {self.changed_by.username} - {self.created_at}"


class PDFUpload(models.Model):
    """Track PDF uploads for history and file management"""
    file_name = models.CharField(max_length=255)
    file_path = models.FileField(upload_to='attendance_pdfs/%Y/%m/')
    file_size = models.BigIntegerField()  # Size in bytes
    month_year = models.CharField(max_length=7)  # Format: YYYY-MM
    uploaded_by = models.ForeignKey(User, on_delete=models.CASCADE)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    processed_employees = models.IntegerField(default=0)
    processing_status = models.CharField(
        max_length=20,
        choices=[
            ('PENDING', 'Pending'),
            ('PROCESSING', 'Processing'),
            ('COMPLETED', 'Completed'),
            ('FAILED', 'Failed'),
        ],
        default='PENDING'
    )
    error_message = models.TextField(blank=True, null=True)
    
    class Meta:
        ordering = ['-uploaded_at']
    
    def __str__(self):
        return f"{self.file_name} - {self.month_year} - {self.uploaded_at.strftime('%Y-%m-%d %H:%M')}"
    
    @property
    def file_size_mb(self):
        """Return file size in MB"""
        return round(self.file_size / (1024 * 1024), 2)