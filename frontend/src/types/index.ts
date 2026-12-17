export type UserRole = 'STUDENT' | 'PROFESSOR' | 'ADMIN';

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  student_id?: number | null;
  professor_id?: number | null;
  department_name?: string | null;
  demo_mode: boolean;
}

export interface DemoAccount {
  email: string;
  full_name: string;
  role: UserRole;
  scenario_label: string;
}

export interface ProjectAnalysis {
  main_domain: string;
  subdomain: string | null;
  technical_skills: string[];
  programming_languages: string[];
  frameworks: string[];
  research_areas: string[];
  keywords: string[];
  evidence: Record<string, string>;
  confidence_note: string;
}

export interface Milestone {
  id: number;
  title: string;
  description?: string;
  order_index?: number;
  due_date: string | null;
  status: string;
  progress_pct: number;
  deliverable_link?: string | null;
  is_delayed?: boolean;
  student_note?: string | null;
  professor_feedback?: string | null;
}

export interface ProjectItem {
  id: number;
  student_id: number;
  student_name: string;
  student_number: string;
  title: string;
  description: string;
  domain: string;
  subdomain: string | null;
  extracted_skills: string[];
  preferred_technologies: string[];
  research_interests: string[];
  project_type: 'INDIVIDUAL' | 'TEAM';
  team_member_names?: string[];
  status: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  supervisor_id: number | null;
  supervisor_name: string | null;
  supervisor_email: string | null;
  supervisor_specialization: string | null;
  defense_eligible: boolean;
  overall_progress_pct?: number;
  expected_progress_pct?: number;
  progress_delta_pct?: number;
  schedule_pace?: 'AHEAD' | 'ON_SCHEDULE' | 'BEHIND';
  delayed_milestones_count?: number;
  health_status?: 'ON_TRACK' | 'AT_RISK' | 'DELAYED';
  milestones: Milestone[];
  created_at: string;
}

export interface ProjectTopicItem {
  id: number;
  code?: string | null;
  professor_id: number;
  professor_name: string;
  professor_email: string;
  professor_specialization: string;
  professor_remaining_capacity: number;
  title: string;
  description: string;
  problem_statement?: string;
  domain: string;
  domains?: string[];
  required_skills: string[];
  preferred_skills?: string[];
  required_technologies: string[];
  keywords?: string[];
  expected_objectives: string;
  expected_deliverables?: string[];
  difficulty_level: string;
  preferred_student_profile: string;
  min_team_size?: number;
  max_team_size?: number;
  available_capacity: number;
  status: string;
  created_at: string;
  match_score?: number;
  matched_skills?: string[];
  missing_skills?: string[];
  skill_coverage_pct?: number;
  match_reasons?: string[];
}

export interface TopicMetadataSuggestion {
  domain: string;
  required_skills: string[];
  required_technologies: string[];
  keywords: string[];
  research_areas: string[];
  expected_deliverables: string[];
}

export interface PublicMatchingOptions {
  academic_domains: string[];
  academic_levels: string[];
  skills: string[];
  research_interests: string[];
}

export interface PublicTopicScoreBreakdown {
  skills: number;
  semantic: number;
  domain: number;
  research_and_fit: number;
}

export interface PublicTopicRecommendation {
  code?: string | null;
  title: string;
  description: string;
  problem_statement?: string;
  domain: string;
  domains?: string[];
  required_skills: string[];
  preferred_skills?: string[];
  required_technologies: string[];
  keywords?: string[];
  expected_objectives: string;
  expected_deliverables?: string[];
  difficulty_level: string;
  preferred_student_profile: string;
  min_team_size?: number;
  max_team_size?: number;
  supervisor_name: string;
  supervisor_specialization: string;
  accepting_applications: boolean;
  match_score: number;
  score_breakdown?: PublicTopicScoreBreakdown;
  matched_skills: string[];
  missing_skills: string[];
  skill_coverage_pct: number;
  match_reasons: string[];
  availability_status?: string;
}

export interface PublicTopicMatchResponse {
  semantic_backend: string;
  academic_domain: string;
  total_evaluated: number;
  items: PublicTopicRecommendation[];
}

export interface PublicDiscoveredDomain {
  domain: string;
  relevance_pct: number;
  available_topics_count: number;
  sample_topic_titles: string[];
}

export interface PublicSkillSuggestion {
  skill: string;
  frequency: number;
  reason: string;
}

export interface PublicExploratoryDirection {
  direction_title: string;
  research_domain: string;
  related_concepts: string[];
  rationale: string;
  suggested_skills: string[];
  availability_status: string;
}

export interface PublicDiscoveryResponse {
  semantic_backend: string;
  interest_text: string;
  total_evaluated: number;
  detected_concepts: string[];
  related_domains: PublicDiscoveredDomain[];
  skills_to_develop: PublicSkillSuggestion[];
  available_topics: PublicTopicRecommendation[];
  exploratory_directions: PublicExploratoryDirection[];
}

export interface PublicCatalogTopic {
  code?: string | null;
  title: string;
  description: string;
  problem_statement?: string;
  domain: string;
  domains?: string[];
  required_skills: string[];
  preferred_skills?: string[];
  required_technologies: string[];
  keywords?: string[];
  expected_objectives?: string;
  expected_deliverables?: string[];
  difficulty_level: string;
  preferred_student_profile: string;
  min_team_size?: number;
  max_team_size?: number;
  supervisor_name: string;
  supervisor_specialization: string;
  accepting_applications: boolean;
}

export interface PublicCatalogResponse {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  items: PublicCatalogTopic[];
}

export interface PublicDisciplineSummary {
  code: string;
  name: string;
}

export interface PublicDepartmentUnit {
  code: string;
  name: string;
  open_topics_count: number;
  supervisors_count: number;
  has_active_catalog: boolean;
}

export interface PublicFacultyUnit {
  faculty_code: string;
  faculty_name: string;
  departments: PublicDepartmentUnit[];
}

export interface PublicLandingOverview {
  open_topics_count: number;
  supervisors_count: number;
  domains_count: number;
  configured_disciplines: PublicDisciplineSummary[];
  academic_units?: PublicFacultyUnit[];
  sample_topics: PublicCatalogTopic[];
}

export interface SupervisorRecommendation {
  professor_id: number;
  full_name: string;
  email: string;
  department_name: string;
  academic_grade: string;
  academic_specialization: string;
  overall_score: number;
  score_breakdown: {
    technical_skills: number;
    semantic_similarity: number;
    academic_domain: number;
    research_interests: number;
  };
  matched_skills: string[];
  missing_or_unverified_skills: string[];
  matched_research_interests: string[];
  explanations: string[];
  is_eligible: boolean;
  ineligibility_reason: string | null;
  current_supervision_count: number;
  maximum_supervision_capacity: number;
  remaining_capacity: number;
  availability: boolean;
  supervision_history: string[];
  all_skills: string[];
  research_interests: string[];
}

export interface MatchingResponse {
  project_id?: number;
  project_title?: string;
  semantic_backend: string;
  matching_time_ms?: number;
  weights_used: {
    technical_skills: number;
    semantic_similarity: number;
    academic_domain: number;
    research_interests: number;
  };
  disclaimer: string;
  eligible_count: number;
  filtered_out_count: number;
  recommendations: SupervisorRecommendation[];
  filtered_out: SupervisorRecommendation[];
}

export interface SupervisionRequestItem {
  id: number;
  project_id: number;
  project_title: string;
  project_description: string;
  project_domain: string;
  project_subdomain: string | null;
  project_skills: string[];
  project_technologies: string[];
  student_name: string;
  student_email: string;
  student_number: string;
  professor_id: number;
  professor_name: string;
  professor_email: string;
  professor_specialization: string;
  professor_current_count: number;
  professor_max_capacity: number;
  status: 'PENDING' | 'REVISION_REQUESTED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
  message: string;
  professor_response_note: string | null;
  compatibility_score: number | null;
  created_at: string;
  response_at: string | null;
}

export interface ProfessorProfile {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  department_name: string;
  academic_grade: string;
  academic_specialization: string;
  domains: string[];
  technical_skills: string[];
  programming_languages: string[];
  frameworks: string[];
  research_interests: string[];
  previous_experience: string;
  supervision_history: string[];
  maximum_supervision_capacity: number;
  current_supervision_count: number;
  remaining_capacity: number;
  maximum_jury_capacity: number;
  availability: boolean;
  is_jury_eligible: boolean;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface JuryMemberAssignment {
  professor_id: number;
  professor_name: string;
  role: string;
  compatibility_score: number;
  explanation: string[];
}

export interface ScheduledDefense {
  project_id: number;
  project_title: string;
  student_name: string;
  academic_level?: string;
  program_name?: string;
  program_code?: string;
  team_member_names?: string[];
  domain: string;
  supervisor_id: number | null;
  supervisor_name: string | null;
  room_id: number;
  room_name: string;
  slot_id: number;
  date: string;
  start_time: string;
  end_time: string;
  slot_label: string;
  jury_members: JuryMemberAssignment[];
}

export interface ValidationCheck {
  rule_code: string;
  rule_name: string;
  passed: boolean;
  violations: string[];
}

export interface ValidationReport {
  is_valid: boolean;
  checks: ValidationCheck[];
}

export interface ScheduleResponse {
  scheduled_count: number;
  scheduled_defenses: ScheduledDefense[];
  workload_distribution: {
    professor_id: number;
    full_name: string;
    assigned_jury_count: number;
    maximum_jury_capacity: number;
    utilization_pct: number;
  }[];
  validation_report: ValidationReport;
  latest_job?: {
    id: number;
    status: string;
    execution_time: number | null;
    created_at: string;
    completed_at: string | null;
    summary?: Record<string, any>;
  } | null;
}

export interface CampaignPhasesState {
  team_formation_open: boolean;
  topic_selection_open: boolean;
  supervisor_selection_open: boolean;
  defense_scheduling_open: boolean;
  grading_open: boolean;
  active_preset?: string;
}

export interface AdminAnalytics {
  kpis: {
    total_students: number;
    total_professors: number;
    registered_projects: number;
    pending_supervision_requests: number;
    accepted_supervision_requests: number;
    total_supervision_capacity: number;
    available_supervision_capacity: number;
    projects_awaiting_supervisor: number;
    projects_ready_for_defense: number;
    scheduled_defenses: number;
    unscheduled_defenses: number;
    active_rooms: number;
  };
  charts: {
    projects_by_domain: { domain: string; count: number }[];
    supervision_workload: { professor_id: number; name: string; current: number; capacity: number; remaining: number }[];
    projects_by_status: { status: string; label: string; count: number }[];
    skill_demand: { skill: string; count: number }[];
    jury_workload: { professor_id: number; name: string; assigned: number; max_capacity: number }[];
    matching_distribution: { range: string; count: number }[];
  };
}
