// User and Authentication Types
export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

// Employee Types
export interface Employee {
  id: number;
  employee_id: string;
  name: string;
  email?: string;
  department: string;
  joining_date?: string;
  is_active: boolean;
}

export interface LeaveBalance {
  id: number;
  employee: number;
  month_year: string;
  earned_leaves: number;
  short_leaves: number;
  lop_days: number;
}

export interface CompOff {
  id: number;
  employee: number;
  earned_date: string;
  expiry_date: string;
  balance: number;
  is_used: boolean;
}

// Attendance Types
export interface AttendanceRecord {
  id: number;
  employee: number;
  date: string;
  status: 'P' | 'A' | 'H' | 'WO' | 'WFH' | 'SL' | '½P';
  in_time?: string;
  out_time?: string;
  total_hours: number;
  is_manual_entry: boolean;
}

export interface AttendanceMonth {
  id: number;
  month_year: string;
  is_finalized: boolean;
}

// Holiday Types
export interface Holiday {
  id: number;
  date: string;
  name: string;
  is_company_wide: boolean;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}

export interface PaginatedResponse<T> {
  count: number;
  next?: string;
  previous?: string;
  results: T[];
}

// Dashboard Statistics Types
export interface AttendanceStats {
  current_month: string;
  total_records: number;
  present_count: number;
  absent_count: number;
  wfh_count: number;
  attendance_rate: number;
  is_finalized: boolean;
}

export interface EmployeeStats {
  total_employees: number;
  negative_balance_employees: number;
  expiring_comp_offs: number;
  total_lop_days?: number;
}
