from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator, MaxValueValidator
from decimal import Decimal
import uuid


class Employee(models.Model):
    """
    Employee model to store employee information
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    employee_code = models.CharField(max_length=20, unique=True, verbose_name="Employee Code")
    name = models.CharField(max_length=100, verbose_name="Full Name")
    email = models.EmailField(blank=True, null=True, verbose_name="Email Address")
    department = models.CharField(max_length=50, default="Default", verbose_name="Department")
    joining_date = models.DateField(blank=True, null=True, verbose_name="Joining Date")
    is_active = models.BooleanField(default=True, verbose_name="Active")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Employee"
        verbose_name_plural = "Employees"
        ordering = ['employee_code']

    def __str__(self):
        return f"{self.employee_code} - {self.name}"

    @property
    def current_leave_balance(self):
        """Get current leave balance for the employee"""
        try:
            latest_balance = self.leave_balances.latest('created_at')
            return latest_balance
        except LeaveBalance.DoesNotExist:
            return None


class LeaveBalance(models.Model):
    """
    Leave balance tracking for employees
    """
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='leave_balances')
    earned_leaves = models.DecimalField(
        max_digits=5, 
        decimal_places=2, 
        default=0,
        validators=[MinValueValidator(Decimal('0'))],
        verbose_name="Earned Leaves"
    )
    short_leaves_used = models.IntegerField(default=0, verbose_name="Short Leaves Used")
    comp_offs = models.DecimalField(
        max_digits=5, 
        decimal_places=2, 
        default=0,
        validators=[MinValueValidator(Decimal('0'))],
        verbose_name="Comp-offs"
    )
    lop_days = models.DecimalField(
        max_digits=5, 
        decimal_places=2, 
        default=0,
        validators=[MinValueValidator(Decimal('0'))],
        verbose_name="Loss of Pay Days"
    )
    month_year = models.CharField(max_length=7, verbose_name="Month-Year")  # Format: YYYY-MM
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Leave Balance"
        verbose_name_plural = "Leave Balances"
        unique_together = ['employee', 'month_year']
        ordering = ['-month_year', 'employee']

    def __str__(self):
        return f"{self.employee.name} - {self.month_year}"


class CompOff(models.Model):
    """
    Comp-off entries for employees
    """
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='comp_offs')
    earned_date = models.DateField(verbose_name="Earned Date")
    expiry_date = models.DateField(verbose_name="Expiry Date")
    amount = models.DecimalField(
        max_digits=5, 
        decimal_places=2, 
        default=1,
        validators=[MinValueValidator(Decimal('0.5'))],
        verbose_name="Amount"
    )
    reason = models.CharField(max_length=200, verbose_name="Reason")
    is_used = models.BooleanField(default=False, verbose_name="Used")
    used_date = models.DateField(blank=True, null=True, verbose_name="Used Date")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Comp-off"
        verbose_name_plural = "Comp-offs"
        ordering = ['-earned_date']

    def __str__(self):
        return f"{self.employee.name} - {self.amount} comp-off ({self.earned_date})"

    def save(self, *args, **kwargs):
        if not self.expiry_date:
            from datetime import date
            from dateutil.relativedelta import relativedelta
            self.expiry_date = self.earned_date + relativedelta(months=3)
        super().save(*args, **kwargs)