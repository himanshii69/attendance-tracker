from datetime import datetime, date
from decimal import Decimal
from django.conf import settings
from django.db import transaction, models
from employees.models import Employee, LeaveBalance, CompOff
from attendance.models import AttendanceRecord, AttendanceMonth, AttendanceAuditLog
from holidays.models import Holiday
from dateutil.relativedelta import relativedelta


class LeaveCalculationService:
    """
    Service to calculate leave balances and deductions
    """
    
    def __init__(self, month_year):
        self.month_year = month_year
        self.attendance_month = None
        
    def calculate_monthly_leaves(self):
        """
        Calculate leave balances for all employees for the month
        """
        try:
            with transaction.atomic():
                # Get or create attendance month
                self.attendance_month, created = AttendanceMonth.objects.get_or_create(
                    month_year=self.month_year,
                    defaults={'is_finalized': False}
                )
                
                if self.attendance_month.is_finalized:
                    raise Exception("Month is already finalized")
                
                # Process each active employee
                employees = Employee.objects.filter(is_active=True)
                
                for employee in employees:
                    self._calculate_employee_leaves(employee)
                
                return {
                    'success': True,
                    'message': f'Leave calculations completed for {self.month_year}',
                    'employees_processed': employees.count()
                }
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def _calculate_employee_leaves(self, employee):
        """Calculate leaves for a single employee"""
        try:
            # Get or create leave balance
            leave_balance, created = LeaveBalance.objects.get_or_create(
                employee=employee,
                month_year=self.month_year,
                defaults={
                    'earned_leaves': Decimal('0'),
                    'short_leaves_used': 0,
                    'comp_offs': Decimal('0'),
                    'lop_days': Decimal('0')
                }
            )
            
            # Add monthly earned leaves (1.5 per month)
            monthly_earned_leaves = Decimal(str(settings.EARNED_LEAVES_PER_MONTH))
            if created:
                # New employee - start with 1.5 earned leaves
                leave_balance.earned_leaves = monthly_earned_leaves
            else:
                # Existing employee - add 1.5 earned leaves to existing balance
                leave_balance.earned_leaves = Decimal(str(leave_balance.earned_leaves)) + monthly_earned_leaves
            
            # Reset short leaves for new month
            leave_balance.short_leaves_used = 0
            
            # Add available comp-offs
            available_comp_offs = self._get_available_comp_offs(employee)
            leave_balance.comp_offs = Decimal(str(available_comp_offs))
            
            # Process attendance records
            attendance_records = AttendanceRecord.objects.filter(
                employee=employee,
                date__year=int(self.month_year.split('-')[0]),
                date__month=int(self.month_year.split('-')[1])
            )
            
            # Calculate deductions
            deductions = self._calculate_deductions(employee, attendance_records)
            
            # Apply deductions
            leave_balance.earned_leaves = Decimal(str(leave_balance.earned_leaves)) - deductions['earned_leaves_deducted']
            leave_balance.short_leaves_used = deductions['short_leaves_used']
            leave_balance.comp_offs = Decimal(str(leave_balance.comp_offs)) - deductions['comp_offs_deducted']
            leave_balance.lop_days = deductions['lop_days']
            
            # Ensure non-negative values
            leave_balance.earned_leaves = max(Decimal('0'), leave_balance.earned_leaves)
            leave_balance.comp_offs = max(Decimal('0'), leave_balance.comp_offs)
            
            leave_balance.save()
            
        except Exception as e:
            raise Exception(f"Error calculating leaves for {employee.employee_code}: {str(e)}")
    
    def _get_available_comp_offs(self, employee):
        """Get available comp-offs for employee"""
        try:
            # Get unused comp-offs that haven't expired
            current_date = date.today()
            available_comp_offs = CompOff.objects.filter(
                employee=employee,
                is_used=False,
                expiry_date__gte=current_date
            ).aggregate(total=models.Sum('amount'))['total']
            
            return available_comp_offs or Decimal('0')
            
        except Exception:
            return Decimal('0')
    
    def _calculate_deductions(self, employee, attendance_records):
        """Calculate leave deductions based on attendance"""
        deductions = {
            'earned_leaves_deducted': Decimal('0'),
            'short_leaves_used': 0,
            'comp_offs_deducted': Decimal('0'),
            'lop_days': Decimal('0')
        }
        
        # Get available comp-offs
        available_comp_offs = self._get_available_comp_offs(employee)
        
        for record in attendance_records:
            # Determine if this date is weekend or holiday
            is_weekend = record.date.weekday() >= 5  # 5=Sat, 6=Sun
            is_holiday = Holiday.is_holiday(record.date)

            # If worked on weekend/holiday -> earn 1 comp-off
            if (is_weekend or is_holiday) and record.status in ['P', 'WOP']:
                # Create a comp-off entry if not already created for this date
                CompOff.objects.get_or_create(
                    employee=employee,
                    earned_date=record.date,
                    defaults={
                        'expiry_date': record.date + relativedelta(months=3),
                        'amount': Decimal('1'),
                        'reason': 'Worked on holiday/weekend',
                        'is_used': False,
                    }
                )
                # Update available comp-offs snapshot for this loop
                available_comp_offs = self._get_available_comp_offs(employee)

            # Deduction rules should not apply on holidays/weekends
            if is_weekend or is_holiday:
                continue

            if record.status == 'A':  # Absent
                deduction_amount = Decimal('1')
                deductions = self._apply_deduction(
                    deductions, deduction_amount, available_comp_offs
                )
                
            elif record.status == '½P':  # Half Day
                deduction_amount = Decimal('0.5')
                deductions = self._apply_deduction(
                    deductions, deduction_amount, available_comp_offs
                )
                
            elif record.status == 'SL':  # Short Leave
                deductions['short_leaves_used'] += 1
                
                # If short leave quota exceeded, treat as half day
                if deductions['short_leaves_used'] > settings.SHORT_LEAVES_PER_MONTH:
                    excess_sl = deductions['short_leaves_used'] - settings.SHORT_LEAVES_PER_MONTH
                    deduction_amount = Decimal('0.5') * Decimal(str(excess_sl))
                    deductions = self._apply_deduction(
                        deductions, deduction_amount, available_comp_offs
                    )
        
        return deductions
    
    def _apply_deduction(self, deductions, amount, available_comp_offs):
        """Apply deduction with priority: comp-off -> earned leave -> LOP"""
        remaining_amount = Decimal(str(amount))
        
        # First, use comp-offs
        if available_comp_offs > 0 and remaining_amount > 0:
            comp_off_to_use = min(available_comp_offs, remaining_amount)
            deductions['comp_offs_deducted'] += comp_off_to_use
            remaining_amount -= comp_off_to_use
            available_comp_offs -= comp_off_to_use
        
        # Then, use earned leaves
        if remaining_amount > 0:
            deductions['earned_leaves_deducted'] += remaining_amount
        
        # Finally, mark as LOP
        if remaining_amount > 0:
            deductions['lop_days'] += remaining_amount
        
        return deductions
    
    def finalize_month(self, user):
        """Finalize the month and prevent further changes"""
        try:
            with transaction.atomic():
                if not self.attendance_month:
                    self.attendance_month = AttendanceMonth.objects.get(month_year=self.month_year)
                
                if self.attendance_month.is_finalized:
                    raise Exception("Month is already finalized")
                
                # Mark as finalized
                self.attendance_month.is_finalized = True
                self.attendance_month.finalized_at = datetime.now()
                self.attendance_month.finalized_by = user
                self.attendance_month.save()
                
                # Create audit log
                AttendanceAuditLog.objects.create(
                    attendance_month=self.attendance_month,
                    action='FINALIZE',
                    changed_by=user,
                    reason='Month finalized'
                )
                
                return {
                    'success': True,
                    'message': f'Month {self.month_year} has been finalized'
                }
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def expire_comp_offs(self):
        """Remove expired comp-offs"""
        try:
            current_date = date.today()
            expired_comp_offs = CompOff.objects.filter(
                expiry_date__lt=current_date,
                is_used=False
            )
            
            count = expired_comp_offs.count()
            expired_comp_offs.delete()
            
            return {
                'success': True,
                'message': f'Removed {count} expired comp-offs'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
