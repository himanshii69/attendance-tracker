"""
API views for authentication
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from .models import HRProfile


@api_view(['POST'])
@permission_classes([AllowAny])
def login_api(request):
    """
    API endpoint for HR login
    """
    username = request.data.get('username')
    password = request.data.get('password')
    
    if not username or not password:
        return Response(
            {'error': 'Username and password are required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    user = authenticate(username=username, password=password)
    
    if user is not None:
        try:
            hr_profile = user.hr_profile
            if hr_profile.is_active:
                # Create or get token
                token, created = Token.objects.get_or_create(user=user)
                
                return Response({
                    'token': token.key,
                    'user': {
                        'id': user.id,
                        'username': user.username,
                        'email': user.email,
                        'first_name': user.first_name,
                        'last_name': user.last_name,
                    }
                }, status=status.HTTP_200_OK)
            else:
                return Response(
                    {'error': 'Your HR account is inactive'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
        except HRProfile.DoesNotExist:
            return Response(
                {'error': 'Access denied. HR access required.'}, 
                status=status.HTTP_403_FORBIDDEN
            )
    else:
        return Response(
            {'error': 'Invalid username or password'}, 
            status=status.HTTP_401_UNAUTHORIZED
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_api(request):
    """
    API endpoint for logout
    """
    try:
        # Delete the token
        request.user.auth_token.delete()
        return Response(
            {'message': 'Successfully logged out'}, 
            status=status.HTTP_200_OK
        )
    except:
        return Response(
            {'error': 'Error during logout'}, 
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def user_profile_api(request):
    """
    API endpoint to get current user profile
    """
    user = request.user
    try:
        hr_profile = user.hr_profile
        return Response({
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'is_active': hr_profile.is_active,
            }
        }, status=status.HTTP_200_OK)
    except HRProfile.DoesNotExist:
        return Response(
            {'error': 'HR profile not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
