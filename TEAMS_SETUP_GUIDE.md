# Microsoft Teams Integration Setup Guide

## Overview
This guide will help you set up Microsoft Teams integration to send direct messages to individual employees with their leave balance information.

## Prerequisites
- A Microsoft 365 account (personal or business)
- Access to Azure Portal (https://portal.azure.com)
- Administrator privileges (for your organization's Azure AD)

## Step-by-Step Setup

### STEP 1: Create Azure App Registration

1. **Go to Azure Portal**
   - Visit: https://portal.azure.com
   - Sign in with your Microsoft account

2. **Navigate to Azure Active Directory**
   - Click "Azure Active Directory" from the left menu
   - Or search for "Azure Active Directory" in the search bar

3. **Go to App Registrations**
   - Click on "App registrations" from the left menu
   - Click "+ New registration" button

4. **Fill in the Registration Form**
   - **Name**: `HR Attendance Bot` (or any name you prefer)
   - **Supported account types**: 
     - Select "Accounts in any organizational directory and personal Microsoft accounts"
     - OR "Single tenant" if only for your organization
   - **Redirect URI**: (Leave empty for now)
   - Click "Register"

5. **Save Your App Details**
   - After creation, you'll be on the "Overview" page
   - **Copy these values** (you'll need them):
     - Application (client) ID: `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`
     - Directory (tenant) ID: `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`
   
   ⚠️ **IMPORTANT**: Save these values securely!

### STEP 2: Add API Permissions

1. **Click on "API permissions"** from the left menu

2. **Click "+ Add a permission"**

3. **Select "Microsoft Graph"**

4. **Select "Application permissions"** (not Delegated)

5. **Add the following permissions:**
   - `Chat.ReadWrite` - To send messages
   - `ChatMessage.Send` - To send chat messages
   - `User.Read.All` - To read user information
   
   Click "Add permissions"

6. **Grant Admin Consent** (If you have admin access)
   - Click "Grant admin consent for [your organization]"
   - Click "Yes" to confirm
   
   ⚠️ **Note**: If you don't have admin consent, you'll need to ask your IT admin to grant these permissions.

### STEP 3: Create Client Secret

1. **Click on "Certificates & secrets"** from the left menu

2. **Click "+ New client secret"**

3. **Fill in the form:**
   - **Description**: `HR Attendance Bot Secret`
   - **Expires**: Choose "24 months" (or your preferred duration)
   - Click "Add"

4. **⚠️ IMMEDIATELY COPY THE SECRET VALUE**
   - The value shown is your client secret
   - **This is the ONLY time you can see it**
   - Copy it and save it securely
   - Format: `xxxxxxxxxxxxxxxxxxxxxxxxxx`

### STEP 4: Configure the Bot

1. **Go back to "Overview"**
   
2. **Copy these values** one more time:
   - Application (client) ID
   - Directory (tenant) ID
   - Client secret value (from step 3)

3. **Store these values** - You'll add them to your Django `.env` file

### STEP 5: Add Teams Permission (Alternative Method)

If you can't find the exact permissions above, you can also use:

1. In API permissions, click "+ Add a permission"
2. Select "Microsoft Graph"
3. Select "Delegated permissions"
4. Add:
   - `User.Read`
   - `Chat.Create`
   - `Chat.ReadWrite`

**Note**: This method requires delegated permissions and user context.

---

## What You Should Have Now

After completing the steps above, you should have:
- ✓ Application (client) ID
- ✓ Directory (tenant) ID  
- ✓ Client secret value

These three values are what you'll configure in the next steps.

---

## Next Steps

After completing Azure setup, we'll:
1. Add these credentials to your `.env` file
2. Update the Teams service to use the Graph API
3. Test sending a message to one employee
4. Add UI to send messages from the dashboard

---

## Troubleshooting

**Q: I don't have admin access**
- You'll need to contact your IT administrator to approve the permissions
- Provide them with the Application ID and the list of permissions needed

**Q: I can't find the permissions I need**
- Try searching for "Chat" permissions
- Some permissions may be under "Microsoft Teams"
- Ensure you're looking under the correct section (Application vs Delegated permissions)

**Q: The client secret is not working**
- Client secrets expire based on what you selected
- You may need to create a new one
- Ensure you copied the value BEFORE leaving the page

---

## Security Notes

⚠️ **IMPORTANT**:
- Never commit the client secret to version control
- Store credentials in environment variables only
- Rotate secrets periodically
- Use the principle of least privilege (only grant necessary permissions)

---

## Need Help?

If you encounter issues:
1. Check that your Microsoft 365 plan includes Teams
2. Verify you have the correct permissions in Azure AD
3. Contact your organization's IT administrator for help with App Registrations

