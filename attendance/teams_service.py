import requests
import json
from datetime import datetime
from django.conf import settings
from django.contrib.auth.models import User
from employees.models import Employee, LeaveBalance
from attendance.models import AttendanceMonth, AttendanceAuditLog


class TeamsIntegrationService:
    """
    Service to send Teams messages to employees
    """
    
    def __init__(self, month_year):
        self.month_year = month_year
        self.attendance_month = None
        
    def send_leave_balance_messages(self, user):
        """
        Send leave balance messages to all employees
        """
        try:
            # Get attendance month
            self.attendance_month = AttendanceMonth.objects.get(month_year=self.month_year)
            
            if not self.attendance_month.is_finalized:
                return {
                    'success': False,
                    'error': 'Month must be finalized before sending messages'
                }
            
            if self.attendance_month.teams_messages_sent:
                return {
                    'success': False,
                    'error': 'Messages already sent for this month'
                }
            
            # Get all active employees with email addresses
            employees = Employee.objects.filter(
                is_active=True,
                email__isnull=False
            ).exclude(email='')
            
            sent_count = 0
            failed_count = 0
            errors = []
            
            for employee in employees:
                try:
                    success = self._send_employee_message(employee)
                    if success:
                        sent_count += 1
                    else:
                        failed_count += 1
                        errors.append(f"Failed to send message to {employee.name}")
                        
                except Exception as e:
                    failed_count += 1
                    errors.append(f"Error sending message to {employee.name}: {str(e)}")
            
            # Update attendance month
            self.attendance_month.teams_messages_sent = True
            self.attendance_month.teams_sent_at = datetime.now()
            self.attendance_month.save()
            
            # Create audit log
            AttendanceAuditLog.objects.create(
                attendance_month=self.attendance_month,
                action='TEAMS_SENT',
                changed_by=user,
                reason=f'Sent {sent_count} messages, {failed_count} failed'
            )
            
            return {
                'success': True,
                'message': f'Sent {sent_count} messages, {failed_count} failed',
                'sent_count': sent_count,
                'failed_count': failed_count,
                'errors': errors
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def _send_employee_message(self, employee):
        """
        Send message to a single employee
        """
        try:
            # Get employee's leave balance
            leave_balance = LeaveBalance.objects.filter(
                employee=employee,
                month_year=self.month_year
            ).first()
            
            if not leave_balance:
                return False
            
            # Create message content
            message = self._create_message_content(employee, leave_balance)
            
            # Send message via Teams webhook or Graph API
            if settings.TEAMS_WEBHOOK_URL:
                return self._send_via_webhook(message)
            elif settings.TEAMS_CLIENT_ID and settings.TEAMS_CLIENT_SECRET:
                return self._send_via_graph_api(employee.email, message)
            else:
                # For development, just log the message
                print(f"Teams message for {employee.name}:")
                print(message)
                return True
                
        except Exception as e:
            print(f"Error sending message to {employee.name}: {str(e)}")
            return False
    
    def _create_message_content(self, employee, leave_balance):
        """
        Create message content for employee
        """
        month_name = self._get_month_name()
        
        # Calculate attendance summary
        attendance_summary = self._get_attendance_summary(employee)
        
        # Format leave balance
        earned_leaves = float(leave_balance.earned_leaves)
        comp_offs = float(leave_balance.comp_offs)
        lop_days = float(leave_balance.lop_days)
        
        # Create Teams message card
        message = {
            "type": "message",
            "attachments": [
                {
                    "contentType": "application/vnd.microsoft.card.adaptive",
                    "content": {
                        "type": "AdaptiveCard",
                        "version": "1.3",
                        "body": [
                            {
                                "type": "TextBlock",
                                "text": f"Hi {employee.name},",
                                "weight": "Bolder",
                                "size": "Medium"
                            },
                            {
                                "type": "TextBlock",
                                "text": f"Your attendance summary for {month_name}:",
                                "weight": "Bolder",
                                "size": "Medium",
                                "spacing": "Medium"
                            },
                            {
                                "type": "FactSet",
                                "facts": [
                                    {
                                        "title": "📅 Working Days:",
                                        "value": str(attendance_summary['working_days'])
                                    },
                                    {
                                        "title": "✅ Present:",
                                        "value": f"{attendance_summary['present_days']} days"
                                    },
                                    {
                                        "title": "❌ Absent:",
                                        "value": f"{attendance_summary['absent_days']} days"
                                    },
                                    {
                                        "title": "🏠 WFH:",
                                        "value": f"{attendance_summary['wfh_days']} days"
                                    },
                                    {
                                        "title": "⏰ Short Leaves Used:",
                                        "value": str(leave_balance.short_leaves_used)
                                    }
                                ],
                                "spacing": "Medium"
                            },
                            {
                                "type": "TextBlock",
                                "text": "📊 Leave Balance:",
                                "weight": "Bolder",
                                "size": "Medium",
                                "spacing": "Medium"
                            },
                            {
                                "type": "FactSet",
                                "facts": [
                                    {
                                        "title": "Earned Leaves:",
                                        "value": f"{earned_leaves:.1f} remaining"
                                    },
                                    {
                                        "title": "Short Leaves:",
                                        "value": f"{3 - leave_balance.short_leaves_used} remaining (resets next month)"
                                    },
                                    {
                                        "title": "Comp-offs:",
                                        "value": f"{comp_offs:.1f} available"
                                    }
                                ],
                                "spacing": "Medium"
                            }
                        ]
                    }
                }
            ]
        }
        
        # Add LOP warning if applicable
        if lop_days > 0:
            lop_fact = {
                "title": "⚠️ Loss of Pay:",
                "value": f"{lop_days:.1f} days"
            }
            message["attachments"][0]["content"]["body"][4]["facts"].append(lop_fact)
        
        # Add footer
        footer_text = {
            "type": "TextBlock",
            "text": "For any discrepancies, please contact HR.",
            "size": "Small",
            "spacing": "Medium"
        }
        message["attachments"][0]["content"]["body"].append(footer_text)
        
        return message
    
    def _get_month_name(self):
        """Get formatted month name"""
        try:
            date_obj = datetime.strptime(self.month_year, '%Y-%m')
            return date_obj.strftime('%B %Y')
        except:
            return self.month_year
    
    def _get_attendance_summary(self, employee):
        """Get attendance summary for employee"""
        from attendance.models import AttendanceRecord
        
        # Get attendance records for the month
        year, month = self.month_year.split('-')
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
            if record.status not in ['WO', 'H']:
                summary['working_days'] += 1
        
        return summary
    
    def _send_via_webhook(self, message):
        """Send message via Teams webhook"""
        try:
            response = requests.post(
                settings.TEAMS_WEBHOOK_URL,
                headers={'Content-Type': 'application/json'},
                data=json.dumps(message),
                timeout=30
            )
            return response.status_code == 200
            
        except Exception as e:
            print(f"Webhook error: {str(e)}")
            return False
    
    def _send_via_graph_api(self, email, message):
        """Send message via Microsoft Graph API"""
        # This would require implementing OAuth2 flow
        # For now, return False to indicate not implemented
        return False
