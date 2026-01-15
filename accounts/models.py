from django.db import models
from django.contrib.auth.models import User
import uuid


class HRProfile(models.Model):
    """
    Extended profile for HR users
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='hr_profile')
    employee_id = models.CharField(max_length=20, blank=True, verbose_name="Employee ID")
    phone = models.CharField(max_length=15, blank=True, verbose_name="Phone Number")
    department = models.CharField(max_length=50, default="HR", verbose_name="Department")
    is_active = models.BooleanField(default=True, verbose_name="Active")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "HR Profile"
        verbose_name_plural = "HR Profiles"

    def __str__(self):
        return f"{self.user.get_full_name()} - HR"

    def save(self, *args, **kwargs):
        # Ensure user is staff
        self.user.is_staff = True
        self.user.save()
        super().save(*args, **kwargs)