import { ResumeData, EducationItem, ExperienceItem, ProjectItem, SkillCategory } from '../types';

const createEmptyResumeData = (): ResumeData => ({
  name: '',
  headline: '',
  contact: {
    phone: '',
    email: '',
    linkedin: '',
    github: '',
    location: ''
  },
  summary: '',
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: []
});

type SectionKey = 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'certifications';

// Ordered longest-phrase-first so "PROFESSIONAL EXPERIENCE" wins over a bare "EXPERIENCE" match.
const HEADER_PATTERNS: Array<{ key: SectionKey; phrases: string[] }> = [
  { key: 'summary', phrases: ['PROFESSIONAL SUMMARY', 'CAREER SUMMARY', 'SUMMARY', 'OBJECTIVE', 'PROFILE'] },
  { key: 'skills', phrases: ['TECHNICAL SKILLS', 'CORE SKILLS', 'KEY SKILLS', 'SKILLS'] },
  { key: 'experience', phrases: ['PROFESSIONAL EXPERIENCE', 'WORK EXPERIENCE', 'EXPERIENCE', 'EMPLOYMENT HISTORY'] },
  { key: 'projects', phrases: ['KEY PROJECTS', 'PROJECTS', 'ACADEMIC PROJECTS', 'PERSONAL PROJECTS'] },
  { key: 'education', phrases: ['EDUCATION'] },
  { key: 'certifications', phrases: ['CERTIFICATIONS', 'CERTIFICATION', 'LICENSES & CERTIFICATIONS'] }
];

const ALL_PHRASES = HEADER_PATTERNS.flatMap((p) => p.phrases.map((phrase) => ({ phrase, key: p.key })))
  // Longest phrase first so the regex alternation greedily prefers the more specific header.
  .sort((a, b) => b.phrase.length - a.phrase.length);

const HEADER_REGEX = new RegExp(
  `^[\\s]*(${ALL_PHRASES.map((p) => p.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})[\\s]*:?[\\s]*$`,
  'gim'
);

const phraseToKey = (phrase: string): SectionKey => {
  const clean = phrase.trim().toUpperCase().replace(/:$/, '').trim();
  const found = ALL_PHRASES.find((p) => p.phrase === clean);
  return found ? found.key : 'summary';
};

const EMAIL_REGEX = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE_REGEX = /(\+?\d[\d\s().-]{7,}\d)/;
const LINKEDIN_REGEX = /linkedin\.com\/\S+/i;
const GITHUB_REGEX = /github\.com\/\S+/i;

const BULLET_PREFIX = /^[\s]*[•\-–*▪●○]\s*/;

const isLikelyHeadingLine = (line: string): boolean => {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (BULLET_PREFIX.test(trimmed)) return false;
  if (trimmed.length > 100) return false;
  
  // A heading line almost never ends with a period or semicolon
  if (/[.;]$/.test(trimmed)) return false;
  
  // A heading line almost never starts with a lowercase letter
  if (/^[a-z]/.test(trimmed)) return false;

  // Common verbs/actions indicating bullet content
  const bulletStartVerbs = [
    'built', 'developed', 'applied', 'conducted', 'designed', 'automated', 'partnered',
    'led', 'managed', 'created', 'spearheaded', 'analyzed', 'improved', 'increased',
    'exceeded', 'reduced', 'optimized', 'implemented', 'supported', 'presented',
    'delivering', 'improving', 'reducing', 'processing', 'exceeding', 'supporting'
  ];
  const firstWord = trimmed.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '');
  if (firstWord && bulletStartVerbs.includes(firstWord)) return false;

  return true;
};

const splitIntoBulletGroupedItems = (
  sectionText: string
): Array<{ headingLines: string[]; bullets: string[] }> => {
  const lines = sectionText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const items: Array<{ headingLines: string[]; bullets: string[] }> = [];
  let current: { headingLines: string[]; bullets: string[] } | null = null;

  for (const line of lines) {
    if (BULLET_PREFIX.test(line)) {
      const bulletText = line.replace(BULLET_PREFIX, '').trim();
      if (!current) {
        current = { headingLines: [], bullets: [] };
        items.push(current);
      }
      current.bullets.push(bulletText);
    } else if (isLikelyHeadingLine(line)) {
      // Start a new item if the current one already has bullets (new job/project block).
      if (!current || current.bullets.length > 0) {
        current = { headingLines: [], bullets: [] };
        items.push(current);
      }
      current.headingLines.push(line);
    } else {
      // Treat as a bullet point. Append if it is a continuation line from the previous bullet.
      if (!current) {
        current = { headingLines: [], bullets: [] };
        items.push(current);
      }
      
      if (current.bullets.length > 0) {
        const lastBullet = current.bullets[current.bullets.length - 1].trim();
        const lastChar = lastBullet[lastBullet.length - 1];
        const isSentenceEnd = ['.', '!', '?'].includes(lastChar);
        const startsWithLowercase = /^[a-z]/.test(line.trim());

        if (!isSentenceEnd || startsWithLowercase || lastBullet.endsWith('-')) {
          if (lastBullet.endsWith('-')) {
            current.bullets[current.bullets.length - 1] = `${lastBullet.slice(0, -1)}${line.trim()}`;
          } else {
            current.bullets[current.bullets.length - 1] = `${lastBullet} ${line.trim()}`;
          }
          continue;
        }
      }
      
      current.bullets.push(line);
    }
  }

  return items.filter((item) => item.headingLines.length > 0 || item.bullets.length > 0);
};

const DATE_RANGE_REGEX = /((?:\d{1,2}\/)?\d{4}|Present|Current)\s*(?:–|-|—|to)\s*((?:\d{1,2}\/)?\d{4}|Present|Current)/i;

const parseExperienceItems = (sectionText: string): ExperienceItem[] => {
  const groups = splitIntoBulletGroupedItems(sectionText);
  return groups.map((group, idx) => {
    const headingJoined = group.headingLines.join(' | ');
    const dateMatch = headingJoined.match(DATE_RANGE_REGEX);
    const dateRange = dateMatch ? dateMatch[0] : '';
    const headingWithoutDate = dateMatch ? headingJoined.replace(dateMatch[0], '').trim() : headingJoined;
    const [titlePart, companyPart] = headingWithoutDate.split(/,|\|/).map((s) => s?.trim()).filter(Boolean);

    return {
      id: `exp-${idx + 1}`,
      title: titlePart || headingWithoutDate || 'Professional Experience',
      company: companyPart || '',
      location: '',
      dateRange,
      bullets: group.bullets.length > 0 ? group.bullets : []
    };
  });
};

const parseProjectItems = (sectionText: string): ProjectItem[] => {
  const groups = splitIntoBulletGroupedItems(sectionText);
  return groups.map((group, idx) => {
    const headingJoined = group.headingLines.join(' | ');
    return {
      id: `proj-${idx + 1}`,
      title: headingJoined || `Project ${idx + 1}`,
      technologies: '',
      bullets: group.bullets
    };
  });
};

const parseEducationItems = (sectionText: string): EducationItem[] => {
  const lines = sectionText.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const dateMatch = sectionText.match(DATE_RANGE_REGEX);
  return [
    {
      id: 'edu-1',
      degree: lines[0] || '',
      school: lines.slice(1).filter((l) => !DATE_RANGE_REGEX.test(l)).join(', '),
      dateRange: dateMatch ? dateMatch[0] : '',
      details: ''
    }
  ];
};

const parseSkills = (sectionText: string): SkillCategory[] => {
  const lines = sectionText.split('\n').map((l) => l.trim()).filter(Boolean);
  const categories: SkillCategory[] = [];

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > -1 && colonIdx < 40) {
      const category = line.slice(0, colonIdx).trim();
      const skills = line
        .slice(colonIdx + 1)
        .split(/[,|]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (category && skills.length > 0) {
        categories.push({ category, skills });
        continue;
      }
    }
    const skills = line
      .replace(BULLET_PREFIX, '')
      .split(/[,|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (skills.length > 0) {
      categories.push({ category: 'Skills', skills });
    }
  }

  // Merge any generic "Skills" buckets into one.
  const merged: SkillCategory[] = [];
  for (const cat of categories) {
    const existing = merged.find((m) => m.category === cat.category);
    if (existing) {
      existing.skills = Array.from(new Set([...existing.skills, ...cat.skills]));
    } else {
      merged.push({ ...cat, skills: [...cat.skills] });
    }
  }
  return merged;
};

/**
 * Parses raw resume text (extracted from an uploaded docx/pdf) into structured
 * ResumeData. Content is located by known section-header keywords rather than
 * relying on perfect line breaks, so it works even when a PDF's text layer
 * loses some layout fidelity.
 */
export const parseResumeTextToData = (rawText: string): ResumeData => {
  const nextResume = createEmptyResumeData();
  const text = rawText.replace(/\r\n/g, '\n').trim();

  if (!text) {
    return nextResume;
  }

  const matches = Array.from(text.matchAll(HEADER_REGEX));

  // Header block = everything before the first recognized section heading.
  const firstIndex = matches.length > 0 ? matches[0].index ?? 0 : text.length;
  const headerBlock = text.slice(0, firstIndex).trim();
  const headerLines = headerBlock.split('\n').map((l) => l.trim()).filter(Boolean);

  const emailMatch = headerBlock.match(EMAIL_REGEX) || text.match(EMAIL_REGEX);
  const phoneMatch = headerBlock.match(PHONE_REGEX) || text.match(PHONE_REGEX);
  const linkedinMatch = headerBlock.match(LINKEDIN_REGEX) || text.match(LINKEDIN_REGEX);
  const githubMatch = headerBlock.match(GITHUB_REGEX) || text.match(GITHUB_REGEX);

  nextResume.contact.email = emailMatch ? emailMatch[0] : '';
  nextResume.contact.phone = phoneMatch ? phoneMatch[0].trim() : '';
  nextResume.contact.linkedin = linkedinMatch ? linkedinMatch[0] : '';
  nextResume.contact.github = githubMatch ? githubMatch[0] : '';

  const nonContactHeaderLines = headerLines.filter(
    (line) => !EMAIL_REGEX.test(line) && !PHONE_REGEX.test(line) && !LINKEDIN_REGEX.test(line) && !GITHUB_REGEX.test(line)
  );
  nextResume.name = nonContactHeaderLines[0] || '';
  nextResume.headline = nonContactHeaderLines[1] || '';

  // Slice out each section's body text between one header match and the next.
  const sections: Partial<Record<SectionKey, string>> = {};
  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const key = phraseToKey(match[0]);
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index ?? text.length : text.length;
    const body = text.slice(start, end).trim();
    sections[key] = sections[key] ? `${sections[key]}\n${body}` : body;
  }

  if (sections.summary) {
    nextResume.summary = sections.summary.replace(/\s*\n\s*/g, ' ').trim();
  }
  if (sections.skills) {
    nextResume.skills = parseSkills(sections.skills);
  }
  if (sections.experience) {
    nextResume.experience = parseExperienceItems(sections.experience);
  }
  if (sections.projects) {
    nextResume.projects = parseProjectItems(sections.projects);
  }
  if (sections.education) {
    nextResume.education = parseEducationItems(sections.education);
  }
  if (sections.certifications) {
    nextResume.certifications = sections.certifications
      .split(/\n|,/)
      .map((l) => l.replace(BULLET_PREFIX, '').trim())
      .filter(Boolean);
  }

  // Fallback: if we couldn't find ANY recognized headers at all, don't silently
  // dump everything into summary — surface it clearly so it's obvious the resume
  // needs the AI chat's help to restructure, rather than looking like a bug.
  if (matches.length === 0) {
    nextResume.summary = text.length > 1500 ? `${text.slice(0, 1500)}...` : text;
  }

  return nextResume;
};
