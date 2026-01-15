# HR Attendance Management System

A comprehensive Django-based HR attendance management system with PDF processing, leave calculations, and Microsoft Teams integration.

## Features

### Core Functionality
- **PDF Upload & Processing**: Automatically parse attendance PDFs and extract employee data
- **Employee Management**: Auto-create/update employees from PDF data
- **Leave Calculations**: Automatic leave balance calculations with complex policies
- **Attendance Tracking**: Daily attendance records with multiple status types
- **Holiday Management**: Company-wide holiday calendar
- **Comp-off Management**: Track and manage comp-off balances

### Leave Policy Implementation
- **Earned Leaves**: 1.5 per month, 18 per year, max 6 carry forward
- **Short Leaves**: 3 per month, don't carry forward, reset monthly
- **Comp-offs**: Decimal values, expire after 3 months
- **Deduction Priority**: Comp-off → Earned Leave → LOP (Loss of Pay)
- **Working Hours**: 8hrs (full day), 6.5hrs (short leave), 4.5hrs (half day)

### Advanced Features
- **Teams Integration**: Send automated leave balance messages to employees
- **Audit Logging**: Track all changes and modifications
- **Month Finalization**: Lock months after processing to prevent changes
- **Negative Balance Handling**: Allow and track negative leave balances
- **Manual Overrides**: HR can manually adjust attendance records

## Installation

### Prerequisites
- Python 3.11+
- Virtual environment

### Setup
1. Clone the repository
2. Create and activate virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Run migrations:
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   ```

5. Create superuser:
   ```bash
   python manage.py createsuperuser
   ```

6. Run development server:
   ```bash
   python manage.py runserver
   ```

7. Access the application at `http://127.0.0.1:8000`

## Usage

### Initial Setup
1. **Create HR Account**: Visit `/accounts/create-hr/` to create the first HR user
2. **Login**: Use the created credentials to login
3. **Add Holidays**: Go to Holidays section and add company holidays

### Monthly Process
1. **Upload PDF**: Upload attendance PDF on the last day of the month
2. **Review Data**: Check and adjust attendance records if needed
3. **Add Comp-offs**: Add any comp-offs earned by employees
4. **Finalize Month**: Click "Finalize Month" to calculate leaves and send Teams messages

### Employee Management
- Employees are automatically created from PDF uploads
- HR can manually add email addresses for Teams integration
- Employees not in current PDF are marked as inactive

### Teams Integration
- Configure Teams webhook URL in settings
- Messages are sent automatically after month finalization
- Individual DMs with leave balance summaries

## Configuration

### Environment Variables
Create a `.env` file with the following variables:
```
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
TEAMS_WEBHOOK_URL=your-teams-webhook-url
```

### Teams Integration
1. Create a Teams webhook connector
2. Add the webhook URL to environment variables
3. Messages will be sent automatically after month finalization

## File Structure
```
hr_attendance_system/
├── accounts/          # HR user management
├── employees/         # Employee models and management
├── attendance/        # Attendance processing and calculations
├── holidays/          # Holiday management
├── reports/           # Reporting functionality
├── templates/         # HTML templates
├── static/           # CSS, JS, and static files
└── hr_attendance_system/  # Main project settings
```

## API Endpoints

### Authentication
- `POST /accounts/login/` - HR login
- `POST /accounts/logout/` - HR logout
- `GET /accounts/profile/` - HR profile

### Employee Management
- `GET /employees/` - List employees
- `GET /employees/{id}/` - Employee details

### Attendance
- `POST /attendance/upload/` - Upload PDF
- `GET /attendance/month/{month_year}/` - Monthly attendance
- `POST /attendance/month/{month_year}/finalize/` - Finalize month

### Holidays
- `GET /holidays/` - List holidays
- `POST /holidays/` - Add holiday

### Comp-offs
- `GET /attendance/comp-off/` - List comp-offs
- `POST /attendance/comp-off/` - Add comp-off

## Database Models

### Employee
- Basic employee information
- Auto-created from PDF data
- Email for Teams integration

### AttendanceRecord
- Daily attendance records
- Status tracking (P, A, ½P, SL, WFH, etc.)
- Time tracking and manual overrides

### LeaveBalance
- Monthly leave balances
- Earned leaves, short leaves, comp-offs, LOP
- Unique per employee per month

### CompOff
- Comp-off entries
- Expiry tracking
- Usage tracking

### Holiday
- Company holidays
- Date and description

## Security Features
- HR-only access with authentication
- Audit logging for all changes
- CSRF protection
- Secure file upload handling

## Development

### Running Tests
```bash
python manage.py test
```

### Code Quality
- Follow PEP 8 standards
- Use type hints
- Document all functions and classes

### Contributing
1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Submit a pull request

## License
This project is licensed under the MIT License.

## Support
For support and questions, please contact the development team.
