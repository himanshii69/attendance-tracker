"""
Serializers for holiday models
"""
from rest_framework import serializers
from holidays.models import Holiday


class HolidaySerializer(serializers.ModelSerializer):
    """
    Serializer for Holiday model
    """
    class Meta:
        model = Holiday
        fields = [
            'id', 'name', 'date', 'description', 'is_active',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
