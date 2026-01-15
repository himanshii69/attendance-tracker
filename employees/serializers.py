"""
Serializers for employee models
"""
from rest_framework import serializers
from employees.models import Employee, LeaveBalance, CompOff


class EmployeeSerializer(serializers.ModelSerializer):
    """
    Serializer for Employee model
    """
    class Meta:
        model = Employee
        fields = [
            'id', 'employee_code', 'name', 'email', 'department', 
            'joining_date', 'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class LeaveBalanceSerializer(serializers.ModelSerializer):
    """
    Serializer for LeaveBalance model
    """
    employee_name = serializers.CharField(source='employee.name', read_only=True)
    employee_code = serializers.CharField(source='employee.employee_code', read_only=True)
    
    class Meta:
        model = LeaveBalance
        fields = [
            'id', 'employee', 'employee_code', 'employee_name', 'month_year',
            'earned_leaves', 'short_leaves_used', 'comp_offs', 'lop_days', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class CompOffSerializer(serializers.ModelSerializer):
    """
    Serializer for CompOff model
    """
    employee_name = serializers.CharField(source='employee.name', read_only=True)
    employee_code = serializers.CharField(source='employee.employee_code', read_only=True)
    
    class Meta:
        model = CompOff
        fields = [
            'id', 'employee', 'employee_code', 'employee_name', 'amount',
            'reason', 'earned_date', 'expiry_date', 'is_used',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'expiry_date', 'created_at', 'updated_at']
