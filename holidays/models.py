from django.db import models
import uuid


class Holiday(models.Model):
    """
    Company holidays
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    date = models.DateField(unique=True, verbose_name="Date")
    name = models.CharField(max_length=100, verbose_name="Holiday Name")
    description = models.TextField(blank=True, verbose_name="Description")
    is_active = models.BooleanField(default=True, verbose_name="Active")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Holiday"
        verbose_name_plural = "Holidays"
        ordering = ['date']

    def __str__(self):
        return f"{self.name} - {self.date}"

    @classmethod
    def is_holiday(cls, date):
        """Check if a date is a holiday"""
        return cls.objects.filter(date=date, is_active=True).exists()