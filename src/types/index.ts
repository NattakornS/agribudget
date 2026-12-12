export interface Crop {
  id: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  name: string;
  location?: string | null; // Keep backward compatibility for text location
  latitude?: number | null;
  longitude?: number | null;
  area?: number | null;
  amount?: number | null;
  started_date?: string | null;
  crop_type?: CropType | null;
  image_url?: string | null; // user-chosen photo; falls back to crop_type.image
  _shared?: boolean; // transient flag: true when this crop is shared with the current user (not stored in DB)
}
export interface CropType {
  name?: string | null;
  description?: string | null;
  image?: string | null;
}
export type CropFormData = Omit<Crop, 'id' | 'created_at' | 'updated_at' | 'user_id'>;

export interface Category {
  id: string;
  created_at: string;
  user_id: string;
  name: string;
  type: 'income' | 'expense';
}

export interface Expense {
  id: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  expense_date: string;
  amount: number;
  total: number;
  cost: number;
  unit?: string | null;
  detail?: string | null;
  crop_id: string;
  category_id?: string | null;
  // Set when this expense was auto-created as a deduction of an income (sale)
  source_income_id?: string | null;
  // The following fields are for display purposes after joining tables
  crops?: { name: string };
  categories?: { name: string };
  profiles?: { id?: string; display_name: string | null; avatar_url: string | null } | null;
  // Last user who edited the record (may differ from the owner on shared crops)
  updated_by?: string | null;
  updater?: { id?: string; display_name: string | null; avatar_url: string | null } | null;
}

export type ExpenseFormData = {
  expense_date: string;
  cost: number;
  unit?: string;
  amount: number;
  total: number;
  detail?: string;
  crop_id: string;
  // For the form, we'll handle category as a string
  // and find/create the ID in the background
  category_name: string;
};

export interface Income {
  id: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  income_date: string;
  sub_total: number;
  total: number;
  amount: number;
  price: number;
  unit?: string | null;
  detail?: string | null;
  crop_id: string;
  category_id?: string | null;
  // For display
  crops?: { name: string };
  categories?: { name: string };
  profiles?: { display_name: string | null; avatar_url: string | null } | null;
  // Last user who edited the record (may differ from the owner on shared crops)
  updated_by?: string | null;
  updater?: { display_name: string | null; avatar_url: string | null } | null;
  // This will hold the linked expenses after we fetch them
  expenses?: Expense[];
}

export type IncomeFormData = {
  income_date: string;
  price: number;
  unit?: string;
  amount: number;
  sub_total: number;
  total: number;
  detail?: string;
  crop_id: string;
  category_name: string;
  // Array of expense IDs to link
  linked_expense_ids: string[];
  // Deductions (e.g. harvest service) auto-saved as linked expenses
  deductions?: Deduction[];
};

export type DeductionMode = 'per_unit' | 'lump';

export type Deduction = {
  name: string;
  mode: DeductionMode;
  // ฿ per unit sold when mode = 'per_unit', total ฿ when mode = 'lump'
  rate: number;
  enabled: boolean;
};

export type PlanStatus = 'plan' | 'doing' | 'complete';

export interface FertilizerPlan {
  id: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  crop_id: string;
  plan_date: string;
  stage?: string | null;
  status: PlanStatus;
  detail?: string | null;
  fertilizer_type?: string | null;
  amount_kg?: number | null;
  // For display
  crops?: { name: string };
  // For linking
  expenses?: Expense[];
}

export type FertilizerPlanFormData = {
  crop_id: string;
  plan_date: string;
  stage?: string;
  status: PlanStatus;
  detail?: string;
  fertilizer_type?: string;
  amount_kg?: number;
  linked_expense_ids: string[];
};

export type CropShareStatus = 'pending' | 'accepted' | 'rejected';

export interface CropShare {
  id: string;
  crop_id: string;
  owner_user_id: string;
  invitee_email: string;
  invitee_user_id: string | null;
  status: CropShareStatus;
  created_at: string;
  updated_at: string;
  crops?: { id: string; name: string; crop_type?: CropType | null };
}
