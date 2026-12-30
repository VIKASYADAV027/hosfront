export type UserRole = "Admin" | "Staff";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
  total_pages?: number;
  has_next?: boolean;
  has_prev?: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: PaginationMeta;
  errors?: Array<{ field?: string; message: string }>;
}

export interface User {
  user_id: number;
  id?: number | string;
  full_name: string;
  username?: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  role_name?: UserRole;
  visible_password?: string | null;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AuthLoginPayload {
  identifier: string;
  password: string;
}

export interface AuthLoginResponse {
  token: string;
  user: User;
}

export type Gender = "Male" | "Female" | "Other";
export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";

export interface PatientRelativeLink {
  id?: number | string;
  relative_id: number | string;
  full_name: string;
  phone: string;
  address?: string | null;
  relationship: string;
  is_emergency: boolean;
}

export interface Patient {
  patient_id: number;
  id?: number | string;
  patient_code: string;
  full_name: string;
  date_of_birth: string;
  gender: Gender;
  phone: string;
  address?: string | null;
  blood_group?: BloodGroup | string | null;
  assigned_to?: number | string | null;
  assigned_to_name?: string | null;
  assigned_by?: number | string | null;
  assigned_by_name?: string | null;
  assigned_at?: string | null;
  diagnoses_count?: number;
  created_at?: string;
  updated_at?: string;
  relatives?: PatientRelativeLink[];
  diagnoses?: Diagnosis[];
}

export interface Relative {
  relative_id: number;
  id?: number | string;
  full_name: string;
  phone: string;
  address?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface RelativeLookupPatient {
  patient_id: number | string;
  patient_code?: string;
  full_name: string;
  gender?: string;
  phone?: string | null;
  relationship?: string;
  is_emergency?: boolean;
}

export interface RelativeLookupResponse {
  exists: boolean;
  relative: Relative | null;
  patients: RelativeLookupPatient[];
}

export interface SharedRelative extends Relative {
  patient_count: number;
  linked_patient_count?: number;
  patients: Array<{
    id?: number | string;
    patient_id?: number | string;
    full_name: string;
    patient_code?: string;
    relationship?: string;
    is_emergency?: boolean;
  }>;
  patient_names?: string[];
}

export type SymptomSeverity = "Mild" | "Moderate" | "Severe";

export interface Symptom {
  symptom_id: number;
  id?: number | string;
  /** Canonical field returned by the backend API. */
  symptom_name: string;
  /** Legacy alias kept for backwards compatibility. */
  name?: string;
  description?: string | null;
  category?: string | null;
  created_at?: string;
}

export interface DiagnosisSymptom {
  id?: number | string;
  symptom_id: number | string;
  symptom_name?: string;
  name?: string;
  severity: SymptomSeverity;
  notes?: string | null;
}

export interface DiagnosisProduct {
  id?: number | string;
  product_id: number | string;
  product_name?: string;
  name?: string;
  sku?: string | null;
  quantity: number;
  dosage_notes?: string | null;
  unit_price?: number | string | null;
}

export type DiagnosisStatus = "Active" | "Recovered" | "Under Observation";

export interface Diagnosis {
  diagnosis_id: number;
  id?: number | string;
  patient_id: number | string;
  patient_name?: string;
  patient_code?: string;
  diagnosis_title: string;
  notes?: string | null;
  status: DiagnosisStatus;
  diagnosed_at?: string;
  created_at?: string;
  updated_at?: string;
  diagnosed_by_name?: string | null;
  symptoms?: DiagnosisSymptom[];
  products?: DiagnosisProduct[];
}

export interface Product {
  id?: number | string;
  product_id?: number | string;
  name?: string;
  product_name?: string;
  generic_name?: string | null;
  sku?: string | null;
  category: string;
  description?: string | null;
  unit_price: number | string;
  stock_quantity: number;
  reorder_level: number;
  expiry_date?: string | null;
  is_common: boolean;
  is_low_stock?: boolean;
  deficit?: number;
  alert_level?: "OUT_OF_STOCK" | "CRITICAL" | "LOW" | string;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardSummary {
  total_patients: number;
  total_diagnoses: number;
  diagnoses_today: number;
  low_stock_count: number;
  total_products: number;
  unassigned_patients?: number;
}

export interface DiagnosisStatusChartItem {
  status: DiagnosisStatus | string;
  count: number;
  percentage?: number;
}

export interface DiagnosesTodayChartItem {
  diagnosis_title: string;
  count: number;
}

export interface MostUsedProductChartItem {
  product_id?: number | string;
  product_name?: string;
  name?: string;
  total_used: number;
  current_stock: number;
  category?: string;
}

export interface CreatePatientPayload {
  patient_code?: string;
  full_name: string;
  date_of_birth: string;
  gender: Gender;
  phone: string;
  address?: string;
  blood_group?: string;
  assigned_to?: number | string | null;
  relatives?: Array<{
    full_name: string;
    phone: string;
    address?: string;
    relationship: string;
    is_emergency: boolean;
  }>;
}

export interface CreateDiagnosisPayload {
  patient_id: number | string;
  diagnosis_title: string;
  notes?: string;
  status: DiagnosisStatus;
  symptoms: Array<{
    symptom_id: number | string;
    severity: SymptomSeverity;
  }>;
  products: Array<{
    product_id: number | string;
    quantity: number;
    dosage_notes?: string;
  }>;
}

export interface CreateProductPayload {
  product_name: string;
  generic_name?: string;
  category: string;
  unit_price: number;
  stock_quantity: number;
  reorder_level: number;
  expiry_date?: string;
  is_common: boolean;
}

export interface UpdateProductPayload {
  product_name?: string;
  generic_name?: string;
  category?: string;
  unit_price?: number;
  stock_quantity?: number;
  stock_adjustment?: number;
  reorder_level?: number;
  expiry_date?: string;
  is_common?: boolean;
}

export interface CreateUserPayload {
  full_name: string;
  username: string;
  email: string;
  phone?: string;
  password: string;
  role_name: UserRole;
  is_active: boolean;
}
