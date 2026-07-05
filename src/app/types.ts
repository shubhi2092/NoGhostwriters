export interface SkillCategory {
  category: string;
  skills: string[];
}

export interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  location: string;
  dateRange: string;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  technologies: string;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  school: string;
  dateRange: string;
  details: string;
}

export interface ResumeData {
  name: string;
  headline: string;
  contact: {
    phone: string;
    email: string;
    linkedin: string;
    github: string;
    location: string;
  };
  summary: string;
  skills: SkillCategory[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  education: EducationItem[];
  certifications: string[];
}

export interface ResumeFormat {
  templateId: ResumeTemplateId | null;
  formatSource: 'original' | 'template' | 'scratch';
  fontFamily?: string;
  headingStyle?: string;
  sectionOrder?: string[];
  spacing?: {
    sectionGap?: number;
    lineHeight?: number;
    padding?: string;
  };
  colors?: {
    primary?: string;
    secondary?: string;
    text?: string;
    accent?: string;
  };
}

export interface ResumeDocument {
  content: ResumeData;
  format: ResumeFormat;
}

export interface NugatorySuggestion {
  id: string;
  section: 'summary' | 'experience' | 'projects';
  itemId?: string; // id of the experience or project item
  bulletIndex?: number; // index of the bullet point
  originalText: string;
  reason: string;
}

export type ResumeTemplateId = 'classic' | 'modern' | 'compact';
