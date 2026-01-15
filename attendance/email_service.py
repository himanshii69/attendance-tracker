"""
Email service for sending leave balance notifications to employees
"""
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.conf import settings
from employees.models import Employee, LeaveBalance
from attendance.models import AttendanceRecord
from decimal import Decimal
from datetime import datetime


class EmailNotificationService:
    """
    Service to send email notifications to employees
    """
    
    def __init__(self, month_year):
        self.month_year = month_year
        
    def send_leave_balance_emails(self, user, employee_ids=None):
        """
        Send leave balance emails to all employees or specific employees
        
        Args:
            user: User object who triggered the email sending
            employee_ids: Optional list of employee IDs to send to specific employees
                          If None, sends to all active employees with email
        
        Returns:
            dict with success status, sent_count, failed_count, and errors
        """
        try:
            # Get employees to send emails to
            if employee_ids:
                employees = Employee.objects.filter(
                    id__in=employee_ids,
                    is_active=True,
                    email__isnull=False
                ).exclude(email='')
            else:
                employees = Employee.objects.filter(
                    is_active=True,
                    email__isnull=False
                ).exclude(email='')
            
            sent_count = 0
            failed_count = 0
            errors = []
            
            for employee in employees:
                try:
                    success = self._send_employee_email(employee)
                    if success:
                        sent_count += 1
                    else:
                        failed_count += 1
                        errors.append(f"Failed to send email to {employee.name} ({employee.email})")
                        
                except Exception as e:
                    failed_count += 1
                    error_msg = f"Error sending email to {employee.name}: {str(e)}"
                    errors.append(error_msg)
                    print(error_msg)
            
            return {
                'success': True,
                'message': f'Sent {sent_count} emails, {failed_count} failed',
                'sent_count': sent_count,
                'failed_count': failed_count,
                'errors': errors
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def _send_employee_email(self, employee):
        """
        Send email to a single employee
        
        Args:
            employee: Employee object
            
        Returns:
            bool: True if email sent successfully, False otherwise
        """
        try:
            # Get employee's leave balance
            leave_balance = LeaveBalance.objects.filter(
                employee=employee,
                month_year=self.month_year
            ).first()
            
            # Get attendance summary
            attendance_summary = self._get_attendance_summary(employee)
            
            # Calculate remaining short leaves
            short_leaves_remaining = max(0, 3 - (leave_balance.short_leaves_used if leave_balance else 0))
            
            # Prepare context for email template
            context = {
                'employee': employee,
                'month_year': self.month_year,
                'month_name': self._get_month_name(),
                'leave_balance': leave_balance,
                'attendance_summary': attendance_summary,
                'short_leaves_remaining': short_leaves_remaining,
            }
            
            # Render email templates
            subject = f'Your Leave Balance - {self._get_month_name()}'
            
            # Plain text version
            text_content = render_to_string('attendance/email/leave_balance.txt', context)
            
            # HTML version
            html_content = render_to_string('attendance/email/leave_balance.html', context)
            
            # Create email message
            email = EmailMultiAlternatives(
                subject=subject,
                body=text_content,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[employee.email]
            )
            
            # Attach HTML version
            email.attach_alternative(html_content, "text/html")
            
            # Send email
            email.send()
            
            return True
                
        except Exception as e:
            print(f"Error sending email to {employee.name} ({employee.email}): {str(e)}")
            return False
    
    def _get_attendance_summary(self, employee):
        """
        Get attendance summary for employee for the month
        
        Returns:
            dict with attendance statistics
        """
        # Parse month_year (format: YYYY-MM)
        year, month = self.month_year.split('-')
        
        # Get attendance records for the month
        records = AttendanceRecord.objects.filter(
            employee=employee,
            date__year=int(year),
            date__month=int(month)
        )
        
        summary = {
            'working_days': 0,
            'present_days': 0,
            'absent_days': 0,
            'wfh_days': 0,
            'half_days': 0,
            'short_leaves': 0
        }
        
        for record in records:
            if record.status in ['P', 'WFH']:
                summary['present_days'] += 1
                if record.status == 'WFH':
                    summary['wfh_days'] += 1
            elif record.status == 'A':
                summary['absent_days'] += 1
            elif record.status == '½P':
                summary['half_days'] += 1
            elif record.status == 'SL':
                summary['short_leaves'] += 1
            
            # Count working days (exclude weekends and holidays)
            from holidays.models import Holiday
            is_weekend = record.date.weekday() >= 5
            is_holiday = Holiday.is_holiday(record.date)
            
            if not is_weekend and not is_holiday:
                summary['working_days'] += 1
        
        return summary
    
    def _get_month_name(self):
        """Get formatted month name"""
        try:
            date_obj = datetime.strptime(self.month_year, '%Y-%m')
            return date_obj.strftime('%B %Y')
        except:
            return self.month_year

