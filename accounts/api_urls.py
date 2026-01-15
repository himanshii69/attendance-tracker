"""
API URL patterns for accounts app
"""
from django.urls import path
from . import api_views

urlpatterns = [
    path('login/', api_views.login_api, name='api_login'),
    path('logout/', api_views.logout_api, name='api_logout'),
    path('profile/', api_views.user_profile_api, name='api_profile'),
]
