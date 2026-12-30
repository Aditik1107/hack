export type CompanyVerificationStatus = 'pending' | 'under_review' | 'verified' | 'rejected';

export type DocumentReviewStatus = 'pending' | 'approved' | 'rejected';

export interface CompanyProfile {
  id: string;
  user_id: string;
  company_name: string;
  industry: string;
  company_website: string;
  company_description: string;
  recruiter_name: string;
  recruiter_designation: string;
  official_email: string;
  contact_number: string;
  company_size: string;
  location: string;
  logo_url?: string;
  verification_status: CompanyVerificationStatus;
  profile_completion: number;
  created_at: string;
  updated_at: string;
}

export interface CompanyDocument {
  id: string;
  company_id: string;
  document_type: string;
  storage_path: string;
  original_filename: string;
  file_size_bytes: number | null;
  uploaded_at: string;
  review_status: DocumentReviewStatus;
}

export interface CompanyBundle {
  company: CompanyProfile;
  documents: CompanyDocument[];
}
