from django.shortcuts import render, redirect
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.contrib.auth.models import User
from .models import HRProfile


def login_view(request):
    """
    HR login view
    """
    if request.user.is_authenticated:
        return redirect('attendance:dashboard')
    
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        
        if username and password:
            user = authenticate(request, username=username, password=password)
            if user is not None:
                # Check if user has HR profile
                try:
                    hr_profile = user.hr_profile
                    if hr_profile.is_active:
                        login(request, user)
                        messages.success(request, f'Welcome back, {user.get_full_name()}!')
                        return redirect('attendance:dashboard')
                    else:
                        messages.error(request, 'Your HR account is inactive.')
                except HRProfile.DoesNotExist:
                    messages.error(request, 'Access denied. HR access required.')
            else:
                messages.error(request, 'Invalid username or password.')
        else:
            messages.error(request, 'Please fill in all fields.')
    
    # Check if any HR users exist
    user_exists = User.objects.filter(hr_profile__isnull=False).exists()
    
    return render(request, 'accounts/login.html', {'user_exists': user_exists})


@login_required
def logout_view(request):
    """
    HR logout view
    """
    logout(request)
    messages.info(request, 'You have been logged out successfully.')
    return redirect('login')


@login_required
def profile_view(request):
    """
    HR profile view
    """
    try:
        hr_profile = request.user.hr_profile
    except HRProfile.DoesNotExist:
        messages.error(request, 'HR profile not found.')
        return redirect('attendance:dashboard')
    
    if request.method == 'POST':
        # Update profile
        hr_profile.phone = request.POST.get('phone', '')
        hr_profile.department = request.POST.get('department', 'HR')
        
        # Update user info
        request.user.first_name = request.POST.get('first_name', '')
        request.user.last_name = request.POST.get('last_name', '')
        request.user.email = request.POST.get('email', '')
        
        hr_profile.save()
        request.user.save()
        
        messages.success(request, 'Profile updated successfully.')
        return redirect('profile')
    
    context = {
        'hr_profile': hr_profile,
        'user': request.user
    }
    return render(request, 'accounts/profile.html', context)


def create_hr_user(request):
    """
    Create initial HR user (only accessible when no users exist)
    """
    if User.objects.exists():
        messages.error(request, 'HR users already exist.')
        return redirect('login')
    
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        confirm_password = request.POST.get('confirm_password')
        first_name = request.POST.get('first_name')
        last_name = request.POST.get('last_name')
        email = request.POST.get('email')
        
        if password != confirm_password:
            messages.error(request, 'Passwords do not match.')
            return render(request, 'accounts/create_hr.html')
        
        if username and password:
            try:
                user = User.objects.create_user(
                    username=username,
                    password=password,
                    first_name=first_name,
                    last_name=last_name,
                    email=email,
                    is_staff=True,
                    is_superuser=True
                )
                
                # Create HR profile
                HRProfile.objects.create(
                    user=user,
                    employee_id=username,
                    department='HR'
                )
                
                messages.success(request, 'HR user created successfully. Please login.')
                return redirect('login')
                
            except Exception as e:
                messages.error(request, f'Error creating user: {str(e)}')
        else:
            messages.error(request, 'Please fill in all required fields.')
    
    return render(request, 'accounts/create_hr.html')