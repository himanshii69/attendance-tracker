# Email Integration Setup Instructions

## ✅ What's Been Implemented

1. **Email Service** (`attendance/email_service.py`)
   - Service to send leave balance emails to employees
   - Handles individual and bulk email sending
   - Automatically calculates attendance summaries

2. **Email Templates**
   - HTML template (`attendance/templates/attendance/email/leave_balance.html`)
   - Plain text template (`attendance/templates/attendance/email/leave_balance.txt`)
   - Professional, responsive design

3. **API Endpoint**
   - `POST /api/attendance/send-emails/`
   - Sends emails to all employees or specific employees
   - Returns success count, failed count, and errors

## 📋 Next Steps

### Step 1: Configure Email Settings

The email configuration is already in `settings.py`. You need to update your `.env` file with your email provider credentials.

**For Development (Console - emails print to console):**
```env
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
```

**For Production (Gmail example):**
```env
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
DEFAULT_FROM_EMAIL=your-email@gmail.com
```

**For Production (Other providers like SendGrid, Mailgun, etc.):**
```env
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.sendgrid.net  # or smtp.mailgun.org, etc.
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=apikey  # For SendGrid, use 'apikey'
EMAIL_HOST_PASSWORD=your-api-key-here
DEFAULT_FROM_EMAIL=noreply@yourcompany.com
```

### Step 2: Add Employee Emails

Employees already have an `email` field in the database. You can add emails:

**Via Django Admin:**
1. Go to `/admin/employees/employee/`
2. Edit each employee and add their email address

**Via Django Shell:**
```python
python manage.py shell

from employees.models import Employee

# Update a specific employee
emp = Employee.objects.get(employee_code='1')
emp.email = 'employee@example.com'
emp.save()
```

**Via API (will be added in frontend):**
- Frontend UI will be created to manage employee emails

### Step 3: Test Email Sending

**Test via API:**
```bash
curl -X POST http://127.0.0.1:8001/api/attendance/send-emails/ \
  -H "Authorization: Token YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "month_year": "2024-08",
    "employee_ids": ["EMPLOYEE_UUID"]  # Optional: send to specific employees
  }'
```

**Test via Python:**
```python
python manage.py shell

from attendance.email_service import EmailNotificationService
from employees.models import Employee

# Send to one employee
emp = Employee.objects.filter(email__isnull=False).first()
service = EmailNotificationService('2024-08')
result = service._send_employee_email(emp)
print(f"Email sent: {result}")
```

### Step 4: Frontend UI (To Be Implemented)

Next, we'll add:
1. **Employee Management UI** - To add/edit employee emails
2. **Send Emails Button** - In the Attendance Review page after HR approves calculations
3. **Email Status Display** - Show sent count, failed count, etc.

## 🔧 Email Provider Setup Guides

### Gmail Setup
1. Enable 2-factor authentication on your Google account
2. Generate an "App Password":
   - Go to https://myaccount.google.com/apppasswords
   - Select "Mail" and "Other (Custom name)"
   - Enter "HR Attendance System"
   - Copy the generated password
3. Use this password as `EMAIL_HOST_PASSWORD` in `.env`

### SendGrid Setup
1. Sign up at https://sendgrid.com
2. Create an API key in Settings → API Keys
3. Verify a sender email/domain
4. Use the API key as `EMAIL_HOST_PASSWORD`

### Mailgun Setup
1. Sign up at https://www.mailgun.com
2. Get your SMTP credentials from Dashboard → Sending → Domain Settings
3. Use domain, username, and password in `.env`

## 📧 Email Content

The emails include:
- **Attendance Summary**: Working days, present, absent, WFH, half days, short leaves
- **Leave Balance**: Earned leaves, comp-offs, short leaves used/remaining, LOP days (if any)
- **Professional Design**: Responsive HTML email with clear formatting

## 🐛 Troubleshooting

**Emails not sending:**
1. Check email settings in `.env`
2. Verify email provider credentials
3. Check Django logs for errors
4. For development, use `console.EmailBackend` to see emails in terminal

**Templates not found:**
- Ensure `attendance/templates/` directory exists
- Check that Django can find templates (should work with default settings)

**Permission errors:**
- Ensure `EMAIL_HOST_USER` has permission to send emails
- For Gmail, use app password, not regular password
- Check firewall/network restrictions

## 🚀 Ready to Test!

Once you've configured email settings, you can test sending emails. The system will:
1. Only send to employees with email addresses
2. Skip employees without emails (logs error but continues)
3. Return detailed results (sent count, failed count, errors)

Let me know when you've configured your email settings and we can test!

