import pdfplumber
import re
from datetime import datetime, date
from decimal import Decimal
from django.conf import settings
from employees.models import Employee, LeaveBalance
from attendance.models import AttendanceRecord, AttendanceMonth, AttendanceAuditLog
from holidays.models import Holiday


class AttendancePDFProcessor:
    """
    Process attendance PDF files and create attendance records
    """
    
    def __init__(self, pdf_file_path, month_year):
        self.pdf_file_path = pdf_file_path
        self.month_year = month_year
        self.processed_employees = set()
        self.errors = []
        
    def process_pdf(self):
        """
        Simple PDF processing - just get it working!
        """
        try:
            # Extract text from all pages
            all_text = ""
            with pdfplumber.open(self.pdf_file_path) as pdf:
                for page in pdf.pages:
                    all_text += page.extract_text() + "\n"
            
            # Extract days from the header
            days_match = re.search(r'Days (.+?)(?=\nDepartment:)', all_text, re.DOTALL)
            days_list = []
            if days_match:
                days_text = days_match.group(1)
                day_pairs = re.findall(r'(\d+)\s+(\w+)', days_text)
                days_list = [(num, day) for num, day in day_pairs]
            
            # Find all employee blocks
            emp_pattern = r'Emp\. Code : (\S+) Emp\. Name : (.+?)\n'
            emp_matches = list(re.finditer(emp_pattern, all_text))
            
            print(f"DEBUG: Found {len(emp_matches)} employee matches")
            
            processed_count = 0
            
            for i, emp_match in enumerate(emp_matches):
                try:
                    emp_code = emp_match.group(1).strip()
                    emp_name = emp_match.group(2).strip()
                    
                    # Get the block of text for this employee
                    start_pos = emp_match.end()
                    if i + 1 < len(emp_matches):
                        end_pos = emp_matches[i + 1].start()
                    else:
                        end_pos = len(all_text)
                    
                    emp_block = all_text[start_pos:end_pos]
                    
                    # Extract department
                    dept_match = re.search(r'Department: (\w+)', emp_block)
                    department = dept_match.group(1) if dept_match else 'Default'
                    
                    # Process this employee
                    self._process_employee_simple(emp_code, emp_name, department, emp_block, days_list)
                    processed_count += 1
                    
                    # Print progress every 50 employees
                    if processed_count % 50 == 0:
                        print(f"DEBUG: Processed {processed_count} employees so far...")
                    
                except Exception as e:
                    print(f"DEBUG: Error processing employee {i}: {str(e)}")
                    self.errors.append(f"Error processing employee {emp_code if 'emp_code' in locals() else i}: {str(e)}")
                    continue
            
            print(f"DEBUG: Successfully processed {processed_count} employees")
            
            # Calculate leave balances for all employees
            self._calculate_leave_balances()
            
            return {
                'success': True,
                'processed_employees': processed_count,
                'errors': self.errors
            }
            
        except Exception as e:
            import traceback
            error_details = traceback.format_exc()
            print(f"DEBUG: PDF Processing Error: {str(e)}")
            print(f"DEBUG: Full traceback: {error_details}")
            self.errors.append(f"Error processing PDF: {str(e)}")
            return {
                'success': False,
                'errors': self.errors
            }
    
    def _process_employee_simple(self, emp_code, emp_name, department, emp_block, days_list):
        """
        Simple employee processing - just create the employee and a few sample records
        """
        try:
            # Create or get employee
            employee, created = Employee.objects.get_or_create(
                employee_code=emp_code,
                defaults={
                    'name': emp_name,
                    'department': department,
                    'is_active': True
                }
            )
            
            if not created:
                # Update existing employee
                employee.name = emp_name
                employee.department = department
                employee.is_active = True
                employee.save()
            
            self.processed_employees.add(emp_code)
            
            # Process all days with proper status parsing
            for day_num, day_name in days_list:
                try:
                    from datetime import datetime
                    year, month = self.month_year.split('-')
                    attendance_date = datetime(int(year), int(month), int(day_num)).date()
                    
                    # Parse attendance data from the employee block
                    status = self._parse_status_for_day(emp_block, day_num, days_list)
                    in_time, out_time, total_hours = self._parse_times_for_day(emp_block, day_num, days_list)
                    
                    # Normalize status based on working hours and your requirements
                    normalized_status = self._normalize_status_by_hours(status, total_hours)
                    
                    # Debug logging
                    if emp_code == '313' and day_num in ['1', '2', '3', '6', '8', '15']:
                        print(f"DEBUG: {emp_code} Day {day_num}: Original={status}, Hours={total_hours}, Normalized={normalized_status}")
                    
                    # Create or update attendance record
                    record, created = AttendanceRecord.objects.get_or_create(
                        employee=employee,
                        date=attendance_date,
                        defaults={
                            'status': normalized_status,
                            'in_time': in_time,
                            'out_time': out_time,
                            'total_hours': total_hours,
                            'is_manual_override': False
                        }
                    )
                    
                    # Always update existing record with new normalized status
                    record.status = normalized_status
                    record.in_time = in_time
                    record.out_time = out_time
                    record.total_hours = total_hours
                    record.save()
                    
                    # Debug logging
                    if emp_code == '313' and day_num in ['1', '2', '3', '6', '8', '15']:
                        print(f"DEBUG: Saved {emp_code} Day {day_num}: Status={record.status}, Hours={record.total_hours}")
                    
                except ValueError:
                    # Skip invalid dates
                    continue
                    
        except Exception as e:
            print(f"DEBUG: Error processing employee {emp_code}: {str(e)}")
            self.errors.append(f"Error processing employee {emp_code}: {str(e)}")
    
    def _parse_status_for_day(self, emp_block, day_num, days_list):
        """Parse status for a specific day from employee block"""
        try:
            # Extract Status line
            status_match = re.search(r'Status\s+(.+?)(?=\n\w+Time|\nEmp\. Code|\nTotal|$)', emp_block, re.DOTALL)
            if status_match:
                status_line = status_match.group(1).strip()
                # Split by whitespace and filter out empty
                statuses = [s for s in status_line.split() if s and s not in ['Status']]
                
                # Find the status for this day
                day_index = next((i for i, (num, _) in enumerate(days_list) if int(num) == int(day_num)), -1)
                if 0 <= day_index < len(statuses):
                    return statuses[day_index]
            
            return 'A'  # Default to Absent if not found
        except Exception as e:
            print(f"DEBUG: Error parsing status for day {day_num}: {str(e)}")
            return 'A'
    
    def _parse_times_for_day(self, emp_block, day_num, days_list):
        """Parse in/out times for a specific day from employee block"""
        try:
            in_time = None
            out_time = None
            total_hours = None
            
            # Extract InTime line
            intime_match = re.search(r'InTime\s+(.+?)(?=\nOutTime|\nTotal|\nStatus|\nEmp\. Code|$)', emp_block, re.DOTALL)
            if intime_match:
                intime_line = intime_match.group(1).strip()
                intimes = re.findall(r'\d+:\d+', intime_line)
                
                day_index = next((i for i, (num, _) in enumerate(days_list) if int(num) == int(day_num)), -1)
                if 0 <= day_index < len(intimes):
                    in_time = intimes[day_index]
            
            # Extract OutTime line
            outtime_match = re.search(r'OutTime\s+(.+?)(?=\nTotal|\nStatus|\nEmp\. Code|$)', emp_block, re.DOTALL)
            if outtime_match:
                outtime_line = outtime_match.group(1).strip()
                outtimes = re.findall(r'\d+:\d+', outtime_line)
                
                day_index = next((i for i, (num, _) in enumerate(days_list) if int(num) == int(day_num)), -1)
                if 0 <= day_index < len(outtimes):
                    out_time = outtimes[day_index]
            
            # Calculate total hours if both times are present
            if in_time and out_time:
                try:
                    from datetime import datetime
                    in_dt = datetime.strptime(in_time, '%H:%M')
                    out_dt = datetime.strptime(out_time, '%H:%M')
                    
                    # Calculate difference in hours
                    diff = out_dt - in_dt
                    total_hours = diff.total_seconds() / 3600
                    
                    # Subtract 1 hour for lunch break if working more than 4 hours
                    if total_hours > 4:
                        total_hours -= 1
                        
                except ValueError:
                    total_hours = None
            
            return in_time, out_time, total_hours
            
        except Exception as e:
            print(f"DEBUG: Error parsing times for day {day_num}: {str(e)}")
            return None, None, None
    
    def _normalize_status_by_hours(self, status, total_hours):
        """Normalize status based on working hours according to your requirements"""
        if status in ['WO', 'H']:  # Week Off, Holiday
            return status
        elif status == 'WFH':  # Work From Home
            return 'WFH'
        elif total_hours is not None:
            # Apply your working hour rules:
            # < 4.5 hours = Absent (A)
            # 4.5-6.5 hours = Half Day (½P)  
            # 6.5-8 hours = Short Leave (SL)
            # 8+ hours = Present (P)
            if total_hours < 4.5:
                return 'A'
            elif total_hours < 6.5:
                return '½P'
            elif total_hours < 8:
                return 'SL'
            else:  # 8+ hours
                return 'P'
        else:
            # If no hours data, use the original status
            return status if status in ['P', 'A', '½P', 'SL', 'WFH', 'WO', 'H'] else 'A'
    
    def _process_employee_from_block(self, emp_code, emp_name, department, emp_block, days_list):
        """
        Process a single employee's attendance data using the same logic as parse_attendance.py
        """
        # Extract Status line (same as parse_attendance.py)
        status_match = re.search(r'Status\s+(.+?)(?=\n\w+Time|\nEmp\. Code|\nTotal|$)', emp_block, re.DOTALL)
        statuses = []
        if status_match:
            status_line = status_match.group(1).strip()
            # Split by whitespace and filter out empty
            statuses = [s for s in status_line.split() if s and s not in ['Status']]
        
        # Extract InTime line (same as parse_attendance.py)
        intime_match = re.search(r'InTime\s+(.+?)(?=\nOutTime|\nTotal|\nStatus|\nEmp\. Code|$)', emp_block, re.DOTALL)
        intimes = []
        if intime_match:
            intime_line = intime_match.group(1).strip()
            intimes = re.findall(r'\d+:\d+', intime_line)
        
        # Extract OutTime line (same as parse_attendance.py)
        outtime_match = re.search(r'OutTime\s+(.+?)(?=\nTotal|\nInTime|\nStatus|\nEmp\. Code|$)', emp_block, re.DOTALL)
        outtimes = []
        if outtime_match:
            outtime_line = outtime_match.group(1).strip()
            outtimes = re.findall(r'\d+:\d+', outtime_line)
        
        # Extract Total line (same as parse_attendance.py)
        total_match = re.search(r'Total\s+(.+?)(?=\nEmp\. Code|\nStatus|\nInTime|\nOutTime|Page No|$)', emp_block, re.DOTALL)
        totals = []
        if total_match:
            total_line = total_match.group(1).strip()
            totals = re.findall(r'\d+:\d+', total_line)
        
        # Create or get employee
        employee, created = Employee.objects.get_or_create(
            employee_code=emp_code,
            defaults={
                'name': emp_name,
                'department': department,
                'is_active': True
            }
        )
        
        if not created:
            # Update existing employee
            employee.name = emp_name
            employee.department = department
            employee.is_active = True
            employee.save()
        
        self.processed_employees.add(emp_code)
        
        # Store records for bulk creation
        if not hasattr(self, 'bulk_records'):
            self.bulk_records = []
        
        self.bulk_records.append({
            'employee': employee,
            'date': attendance_date,
            'status': normalized_status,
            'in_time': in_time,
            'out_time': out_time,
            'total_hours': total_hours,
            'is_manual_override': False
        })
        
        # Process attendance for each day (same logic as parse_attendance.py)
        num_days = len(days_list)
        
        # Track index for intimes and outtimes (only increment for present days)
        intime_idx = 0
        outtime_idx = 0
        
        attendance_count = 0
        
        for day_idx in range(num_days):
            if day_idx < len(days_list):
                day_num, day_name = days_list[day_idx]
            else:
                day_num = day_idx + 1
            
            # Get status
            status = statuses[day_idx] if day_idx < len(statuses) else "A"
            
            # Get total time
            total = totals[day_idx] if day_idx < len(totals) else "00:00"
            if total == "00:00":
                total_hours = Decimal('0')
            else:
                try:
                    total_hours = Decimal(total.replace(':', '.'))
                except:
                    total_hours = Decimal('0')
            
            # Get intime and outtime only if status indicates presence (same logic as parse_attendance.py)
            if status not in ['A', 'WO'] and status != '-':
                intime = intimes[intime_idx] if intime_idx < len(intimes) else None
                outtime = outtimes[outtime_idx] if outtime_idx < len(outtimes) else None
                if intime:
                    intime_idx += 1
                if outtime:
                    outtime_idx += 1
            else:
                intime = None
                outtime = None
            
            # Convert day number to actual date
            try:
                from datetime import datetime
                year, month = self.month_year.split('-')
                attendance_date = datetime(int(year), int(month), int(day_num)).date()
                # Process attendance record
                
                # Parse times if present
                in_time = None
                out_time = None
                
                if intime:
                    try:
                        in_time = datetime.strptime(intime, '%H:%M').time()
                    except:
                        pass
                
                if outtime:
                    try:
                        out_time = datetime.strptime(outtime, '%H:%M').time()
                    except:
                        pass
                
                # Normalize status
                normalized_status = self._normalize_status(status)
                
                # Store record for bulk creation (already done above)
                
                attendance_count += 1
                
            except ValueError:
                # Skip invalid dates
                continue
        
        print(f"DEBUG: Found {attendance_count} attendance records for {emp_code}")
    
    def _normalize_status(self, status):
        """
        Normalize status codes from PDF to our system codes
        """
        status_map = {
            'P': 'P',      # Present
            'A': 'A',      # Absent
            'H': 'H',      # Holiday
            'WO': 'WO',    # Week Off
            'WOP': 'WO',   # Worked on Week Off (treat as Week Off for now)
            'WFH': 'WFH',  # Work From Home
            'SL': 'SL',    # Short Leave
            '½P': '½P',    # Half Day
        }
        
        return status_map.get(status, 'A')  # Default to Absent if unknown
    
    def _sync_employees(self):
        """
        Mark employees not in current PDF as inactive
        """
        try:
            # Get all employees for this month
            current_employees = Employee.objects.filter(is_active=True)
            
            # Mark employees not in processed list as inactive
            for employee in current_employees:
                if employee.employee_code not in self.processed_employees:
                    employee.is_active = False
                    employee.save()
                    
        except Exception as e:
            self.errors.append(f"Error syncing employees: {str(e)}")
    
    def _extract_employee_code(self, line):
        """Extract employee code from line"""
        match = re.search(r'Employee Code:\s*(\w+)', line)
        return match.group(1) if match else ''
    
    def _extract_name(self, line):
        """Extract employee name from line"""
        match = re.search(r'Name:\s*(.+)', line)
        return match.group(1).strip() if match else ''
    
    def _extract_department(self, line):
        """Extract department from line"""
        match = re.search(r'Department:\s*(.+)', line)
        return match.group(1).strip() if match else 'Default'
    
    def _is_attendance_line(self, line):
        """Check if line contains attendance data"""
        # Look for date pattern (DD-MM-YYYY or DD/MM/YYYY)
        date_pattern = r'\d{1,2}[-/]\d{1,2}[-/]\d{4}'
        return bool(re.search(date_pattern, line))
    
    def _parse_attendance_line(self, line):
        """Parse attendance data from line"""
        try:
            # Extract date
            date_match = re.search(r'(\d{1,2}[-/]\d{1,2}[-/]\d{4})', line)
            if not date_match:
                return None
            
            date_str = date_match.group(1)
            # Convert to date object
            if '-' in date_str:
                attendance_date = datetime.strptime(date_str, '%d-%m-%Y').date()
            else:
                attendance_date = datetime.strptime(date_str, '%d/%m/%Y').date()
            
            # Extract time and status
            time_match = re.search(r'(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})', line)
            in_time = None
            out_time = None
            total_hours = None
            
            if time_match:
                in_time_str = time_match.group(1)
                out_time_str = time_match.group(2)
                in_time = datetime.strptime(in_time_str, '%H:%M').time()
                out_time = datetime.strptime(out_time_str, '%H:%M').time()
                
                # Calculate total hours
                in_datetime = datetime.combine(attendance_date, in_time)
                out_datetime = datetime.combine(attendance_date, out_time)
                
                # Handle overnight shifts
                if out_datetime < in_datetime:
                    out_datetime = out_datetime.replace(day=out_datetime.day + 1)
                
                total_hours = Decimal(str((out_datetime - in_datetime).total_seconds() / 3600))
            
            # Determine status based on total hours or explicit status
            status = self._determine_status(line, total_hours, attendance_date)
            
            return {
                'date': attendance_date,
                'status': status,
                'in_time': in_time,
                'out_time': out_time,
                'total_hours': total_hours
            }
            
        except Exception as e:
            self.errors.append(f"Error parsing attendance line '{line}': {str(e)}")
            return None
    
    def _determine_status(self, line, total_hours, attendance_date):
        """Determine attendance status"""
        # Check for explicit status in line
        if 'A' in line.upper() or 'ABSENT' in line.upper():
            return 'A'
        elif 'P' in line.upper() or 'PRESENT' in line.upper():
            return 'P'
        elif 'WFH' in line.upper():
            return 'WFH'
        elif 'H' in line.upper() or 'HOLIDAY' in line.upper():
            return 'H'
        
        # Check if it's a weekend
        if attendance_date.weekday() >= 5:  # Saturday = 5, Sunday = 6
            return 'WO'
        
        # Check if it's a holiday
        if Holiday.is_holiday(attendance_date):
            return 'H'
        
        # Determine based on hours
        if total_hours is not None:
            if total_hours < 4.5:
                return 'A'
            elif total_hours < 6.5:
                return '½P'
            elif total_hours < 8:
                return 'SL'
            else:  # 8+ hours
                return 'P'
        
        return 'A'  # Default to absent
    
    def _process_employee_data(self, emp_data):
        """Process data for a single employee"""
        try:
            # Create or update employee
            employee, created = Employee.objects.get_or_create(
                employee_code=emp_data['employee_code'],
                defaults={
                    'name': emp_data['name'],
                    'department': emp_data['department'],
                    'is_active': True
                }
            )
            
            # Update employee info if changed
            if not created:
                employee.name = emp_data['name']
                employee.department = emp_data['department']
                employee.is_active = True
                employee.save()
            
            self.processed_employees.add(employee.id)
            
            # Process attendance records
            for attendance_data in emp_data['attendance_data']:
                self._create_attendance_record(employee, attendance_data)
            
            # Create initial leave balance if not exists
            self._ensure_leave_balance(employee)
            
        except Exception as e:
            self.errors.append(f"Error processing employee {emp_data.get('employee_code', 'Unknown')}: {str(e)}")
    
    def _create_attendance_record(self, employee, attendance_data):
        """Create attendance record for employee"""
        try:
            record, created = AttendanceRecord.objects.get_or_create(
                employee=employee,
                date=attendance_data['date'],
                defaults={
                    'status': attendance_data['status'],
                    'in_time': attendance_data['in_time'],
                    'out_time': attendance_data['out_time'],
                    'total_hours': attendance_data['total_hours'],
                    'is_manual_override': False
                }
            )
            
            # Update if not created (merge with existing data)
            if not created:
                record.status = attendance_data['status']
                record.in_time = attendance_data['in_time']
                record.out_time = attendance_data['out_time']
                record.total_hours = attendance_data['total_hours']
                record.save()
            
        except Exception as e:
            self.errors.append(f"Error creating attendance record for {employee.employee_code} on {attendance_data['date']}: {str(e)}")
    
    def _ensure_leave_balance(self, employee):
        """Ensure employee has leave balance record for current month"""
        try:
            LeaveBalance.objects.get_or_create(
                employee=employee,
                month_year=self.month_year,
                defaults={
                    'earned_leaves': 0,
                    'short_leaves_used': 0,
                    'comp_offs': 0,
                    'lop_days': 0
                }
            )
        except Exception as e:
            self.errors.append(f"Error creating leave balance for {employee.employee_code}: {str(e)}")
    
    def _sync_employees(self):
        """Remove employees not in current PDF from active list"""
        try:
            # Get all employees not in current PDF
            inactive_employees = Employee.objects.exclude(
                employee_code__in=self.processed_employees
            ).filter(is_active=True)
            
            # Mark them as inactive
            for employee in inactive_employees:
                employee.is_active = False
                employee.save()
                
        except Exception as e:
            self.errors.append(f"Error syncing employees: {str(e)}")
    
    def _bulk_create_attendance_records(self):
        """Bulk create/update attendance records for better performance"""
        if not hasattr(self, 'bulk_records') or not self.bulk_records:
            return
            
        try:
            # Use bulk_create for new records and bulk_update for existing ones
            from django.db import transaction
            
            with transaction.atomic():
                # Get existing records for this month
                existing_records = {}
                for record_data in self.bulk_records:
                    employee = record_data['employee']
                    date = record_data['date']
                    key = f"{employee.id}_{date}"
                    existing_records[key] = None
                
                # Query existing records
                existing_attendance = AttendanceRecord.objects.filter(
                    employee__in=[r['employee'] for r in self.bulk_records],
                    date__in=[r['date'] for r in self.bulk_records]
                ).select_related('employee')
                
                for record in existing_attendance:
                    key = f"{record.employee.id}_{record.date}"
                    existing_records[key] = record
                
                # Separate new and existing records
                new_records = []
                update_records = []
                
                for record_data in self.bulk_records:
                    employee = record_data['employee']
                    date = record_data['date']
                    key = f"{employee.id}_{date}"
                    
                    if existing_records[key]:
                        # Update existing record
                        existing_record = existing_records[key]
                        existing_record.status = record_data['status']
                        existing_record.in_time = record_data['in_time']
                        existing_record.out_time = record_data['out_time']
                        existing_record.total_hours = record_data['total_hours']
                        existing_record.is_manual_override = record_data['is_manual_override']
                        update_records.append(existing_record)
                    else:
                        # Create new record
                        new_records.append(AttendanceRecord(**record_data))
                
                # Bulk create new records
                if new_records:
                    AttendanceRecord.objects.bulk_create(new_records, batch_size=1000)
                
                # Bulk update existing records
                if update_records:
                    AttendanceRecord.objects.bulk_update(
                        update_records,
                        ['status', 'in_time', 'out_time', 'total_hours', 'is_manual_override'],
                        batch_size=1000
                    )
                
                print(f"DEBUG: Bulk created {len(new_records)} new records, updated {len(update_records)} existing records")
                
        except Exception as e:
            print(f"DEBUG: Error in bulk creation: {str(e)}")
            self.errors.append(f"Error in bulk creation: {str(e)}")
    
    def _calculate_leave_balances(self):
        """Calculate leave balances for all employees after PDF processing"""
        try:
            from attendance.leave_calculator import LeaveCalculationService
            
            print(f"DEBUG: Starting leave calculations for {self.month_year}")
            calculator = LeaveCalculationService(self.month_year)
            result = calculator.calculate_monthly_leaves()
            
            if result['success']:
                print(f"DEBUG: Leave calculations completed successfully")
            else:
                print(f"DEBUG: Leave calculation error: {result['error']}")
                self.errors.append(f"Leave calculation error: {result['error']}")
                
        except Exception as e:
            print(f"DEBUG: Error in leave calculations: {str(e)}")
            self.errors.append(f"Error in leave calculations: {str(e)}")
