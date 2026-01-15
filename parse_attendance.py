import pdfplumber
import re

def parse_attendance_report(pdf_path):
    """
    Parse attendance report PDF and extract employee attendance data
    """
    
    # Extract text from all pages
    all_text = ""
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            all_text += page.extract_text() + "\n"
    
    # Extract date range
    date_range_match = re.search(r'(\w+ \d+ \d+) To (\w+ \d+ \d+)', all_text)
    if date_range_match:
        print(f"Report Period: {date_range_match.group(1)} to {date_range_match.group(2)}")
        print("=" * 160)
        print()
    
    # Extract days from the header
    days_match = re.search(r'Days (.+?)(?=\nDepartment:)', all_text, re.DOTALL)
    days_list = []
    if days_match:
        days_text = days_match.group(1)
        # Extract "1 Th", "2 F", etc.
        day_pairs = re.findall(r'(\d+)\s+(\w+)', days_text)
        days_list = [(num, day) for num, day in day_pairs]
    
    # Print header
    print(f"{'Date':<10} {'Emp Code':<12} {'Emp Name':<30} {'InTime':<10} {'OutTime':<10} {'Total':<10} {'Status':<8}")
    print("-" * 160)
    
    # Find all employee blocks
    emp_pattern = r'Emp\. Code : (\S+) Emp\. Name : (.+?)\n'
    emp_matches = list(re.finditer(emp_pattern, all_text))
    
    for i, emp_match in enumerate(emp_matches):
        emp_code = emp_match.group(1).strip()
        emp_name = emp_match.group(2).strip()
        
        # Get the block of text for this employee
        start_pos = emp_match.end()
        if i + 1 < len(emp_matches):
            end_pos = emp_matches[i + 1].start()
        else:
            end_pos = len(all_text)
        
        emp_block = all_text[start_pos:end_pos]
        
        # Extract Status line
        status_match = re.search(r'Status\s+(.+?)(?=\n\w+Time|\nEmp\. Code|\nTotal|$)', emp_block, re.DOTALL)
        statuses = []
        if status_match:
            status_line = status_match.group(1).strip()
            # Split by whitespace and filter out empty
            statuses = [s for s in status_line.split() if s and s not in ['Status']]
        
        # Extract InTime line
        intime_match = re.search(r'InTime\s+(.+?)(?=\nOutTime|\nTotal|\nStatus|\nEmp\. Code|$)', emp_block, re.DOTALL)
        intimes = []
        if intime_match:
            intime_line = intime_match.group(1).strip()
            intimes = re.findall(r'\d+:\d+', intime_line)
        
        # Extract OutTime line
        outtime_match = re.search(r'OutTime\s+(.+?)(?=\nTotal|\nInTime|\nStatus|\nEmp\. Code|$)', emp_block, re.DOTALL)
        outtimes = []
        if outtime_match:
            outtime_line = outtime_match.group(1).strip()
            outtimes = re.findall(r'\d+:\d+', outtime_line)
        
        # Extract Total line
        total_match = re.search(r'Total\s+(.+?)(?=\nEmp\. Code|\nStatus|\nInTime|\nOutTime|Page No|$)', emp_block, re.DOTALL)
        totals = []
        if total_match:
            total_line = total_match.group(1).strip()
            totals = re.findall(r'\d+:\d+', total_line)
        
        # Print data for each day
        num_days = len(days_list)
        
        # Track index for intimes and outtimes (only increment for present days)
        intime_idx = 0
        outtime_idx = 0
        
        for day_idx in range(num_days):
            if day_idx < len(days_list):
                day_num, day_name = days_list[day_idx]
                day_str = f"{day_num} {day_name}"
            else:
                day_str = f"{day_idx + 1}"
            
            # Get status
            status = statuses[day_idx] if day_idx < len(statuses) else "-"
            
            # Get total time
            total = totals[day_idx] if day_idx < len(totals) else "-"
            if total == "00:00":
                total = "-"
            
            # Get intime and outtime only if status indicates presence
            if status not in ['A', 'WO'] and status != '-':
                intime = intimes[intime_idx] if intime_idx < len(intimes) else "-"
                outtime = outtimes[outtime_idx] if outtime_idx < len(outtimes) else "-"
                if intime != "-":
                    intime_idx += 1
                if outtime != "-":
                    outtime_idx += 1
            else:
                intime = "-"
                outtime = "-"
            
            print(f"{day_str:<10} {emp_code:<12} {emp_name:<30} {intime:<10} {outtime:<10} {total:<10} {status:<8}")
        
        print()  # Blank line between employees


# Main execution
if __name__ == "__main__":
    pdf_path = "Attendance Report - August 2024.pdf"
    
    print("\n" + "="*160)
    print("ATTENDANCE REPORT EXTRACTOR")
    print("="*160 + "\n")
    
    try:
        parse_attendance_report(pdf_path)
    except FileNotFoundError:
        print(f"Error: File '{pdf_path}' not found!")
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
    
    print("\n" + "="*160)
    print("Extraction Complete!")
    print("="*160)