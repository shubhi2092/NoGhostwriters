'use client';

import React, { useState, useEffect, useRef } from 'react';
import mammoth from 'mammoth';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';
import { ResumeData, ResumeFormat, NugatorySuggestion, ResumeTemplateId } from './types';
import { parseResumeTextToData } from './utils/resumeTextParser';
import {
  Briefcase,
  FileText,
  Search,
  Sparkles,
  Printer,
  Trash2,
  Send,
  RefreshCw,
  Award,
  BookOpen,
  Info,
  CheckCircle,
  HelpCircle,
  AlertCircle,
  PenLine,
  UploadCloud,
  ArrowRight,
  TrendingUp,
  Target,
  Flame,
  Eye,
  GitBranch,
  Check,
  Plus,
  X,
  PlusCircle
} from 'lucide-react';

const templateOptions: Array<{ id: ResumeTemplateId; label: string; description: string }> = [
  { id: 'classic', label: 'Classic ATS', description: 'Traditional layout with strong section clarity.' },
  { id: 'modern', label: 'Modern ATS', description: 'Clean, minimal formatting with a sharper visual hierarchy.' },
  { id: 'compact', label: 'Compact ATS', description: 'Condensed structure ideal for tighter, high-density resumes.' }
];

const normalizeProfileUrl = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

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

if (typeof window !== 'undefined') {
  GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).toString();
}

export default function ResumeStudio() {
  // State
  const [resumeData, setResumeData] = useState<ResumeData>(createEmptyResumeData);
  const [originalResumeData, setOriginalResumeData] = useState<ResumeData>(createEmptyResumeData);
  const [isOffline, setIsOffline] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<ResumeTemplateId>('classic');
  const [resumeFormat, setResumeFormat] = useState<ResumeFormat>({
    templateId: null,
    formatSource: 'scratch',
    fontFamily: 'Georgia',
    headingStyle: 'classic',
    sectionOrder: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'],
    spacing: { sectionGap: 10, lineHeight: 1.25, padding: '0.3in 0.4in' },
    colors: { primary: '#000000', secondary: '#333333', text: '#000000', accent: '#2563eb' }
  });
  const [workflowMode, setWorkflowMode] = useState<'choice' | 'build' | 'refine' | 'setup' | 'dashboard'>('choice');
  
  // Versions state
  const [versions, setVersions] = useState<Array<{ name: string; timestamp: string; data: ResumeData }>>([]);
  const [activeVersionIndex, setActiveVersionIndex] = useState<number>(0);

  // Form states
  const [buildForm, setBuildForm] = useState({
    name: '',
    headline: '',
    phone: '',
    email: '',
    linkedin: '',
    github: '',
    location: '',
    summary: '',
    skills: '',
    experience: '',
    projects: '',
    education: '',
    certifications: ''
  });

  const [existingResumeText, setExistingResumeText] = useState('');
  const [originalResumeText, setOriginalResumeText] = useState('');
  const [jobContext, setJobContext] = useState('');
  const [uploadedPreview, setUploadedPreview] = useState<{
    kind: 'docx' | 'pdf' | 'text';
    html?: string;
    pdfUrl?: string;
    text: string;
    fileName?: string;
    fileSize?: number;
    file?: File;
  } | null>(null);
  const [uploadError, setUploadError] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfObjectUrlRef = useRef<string | null>(null);
  const resumeContainerRef = useRef<HTMLDivElement>(null);
  const linkedinLinkRef = useRef<HTMLAnchorElement>(null);
  const githubLinkRef = useRef<HTMLAnchorElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const hasPushedAppHistoryRef = useRef(false);

  // Target Setup Form state
  const [setupForm, setSetupForm] = useState({
    companyName: '',
    roleName: '',
    jobDescription: '',
    linkedInPostText: '',
    youtubeUrl: ''
  });

  // Unified Analysis State
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [dashboardTab, setDashboardTab] = useState<'overview' | 'gaps' | 'improvements' | 'recruiter' | 'skills' | 'versions' | 'chat'>('overview');

  // STAR Story interactive state
  const [selectedStarBullet, setSelectedStarBullet] = useState<string>('');

  // Chat state
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (pdfObjectUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(pdfObjectUrlRef.current);
      }
    };
  }, []);

  // Make the browser/mobile back button return to the app's home ("choice")
  // screen instead of navigating away from the app entirely. We establish a
  // base history entry for the home screen, then push one extra entry the
  // first time the user moves into any other screen. Pressing back pops that
  // entry and we route the app back to home, regardless of how deep the user
  // had navigated.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.history.replaceState({ workflowMode: 'choice' }, '');

    const handlePopState = () => {
      hasPushedAppHistoryRef.current = false;
      setWorkflowMode('choice');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (workflowMode === 'choice') {
      hasPushedAppHistoryRef.current = false;
      return;
    }
    if (!hasPushedAppHistoryRef.current) {
      window.history.pushState({ workflowMode }, '');
      hasPushedAppHistoryRef.current = true;
    }
  }, [workflowMode]);

  const buildJobContext = () => {
    const parts = [setupForm.jobDescription.trim(), setupForm.linkedInPostText.trim()].filter(Boolean);
    return parts.join('\n\n');
  };

  const extractJobContextFromUrl = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || !/https?:\/\//i.test(trimmed)) {
      return '';
    }

    try {
      const res = await fetch('/api/job-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed })
      });
      const data = await res.json();
      return data.text || '';
    } catch (err) {
      console.error(err);
      return '';
    }
  };

  // Run structured analysis endpoint
  const handleRunAnalysis = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!setupForm.companyName || !setupForm.roleName) {
      alert("Please fill in Target Company and Role Name.");
      return;
    }

    setIsLoading(true);
    try {
      const urlContext = await extractJobContextFromUrl(setupForm.linkedInPostText);
      const combinedContext = [setupForm.jobDescription.trim(), urlContext, setupForm.linkedInPostText.trim()].filter(Boolean).join('\n\n');
      setJobContext(combinedContext);

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeData,
          jobContext: combinedContext,
          companyName: setupForm.companyName,
          roleName: setupForm.roleName
        })
      });
      const data = await res.json();
      setAnalysisData(data);
      setIsOffline(data.isOffline);

      // Pre-select first bullet for STAR story
      const firstBullet = resumeData.experience[0]?.bullets[0] || resumeData.projects[0]?.bullets[0] || '';
      setSelectedStarBullet(firstBullet);

      // Seed chat initial message
      const openingMessage = `I've completed my target analysis for the **${setupForm.roleName}** role at **${setupForm.companyName}**. 
We've found a match scorecard of **${data.scorecard.overallMatch}%**. I've identified **${data.scorecard.missingSkills.length} missing skills** and mapped out gap analysis tables.

You can check out each section using the dashboard tabs, or tell me here what you'd like to work on!`;
      setMessages([{ role: 'assistant', content: openingMessage }]);

      setWorkflowMode('dashboard');
      setDashboardTab('overview');
      setShowPreview(true);
    } catch (err) {
      console.error(err);
      alert("An error occurred during analysis. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Send message in chat
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isLoading) return;

    const userMessage = chatInput;
    setChatInput('');
    const newMessages = [...messages, { role: 'user' as const, content: userMessage }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          resumeData,
          researchData: { cultureKeywords: analysisData?.keywordHeatmap.map((k: any) => k.keyword) || [], targetAlignmentAdvice: '' },
          roleName: setupForm.roleName,
          companyName: setupForm.companyName,
          originalResumeText,
          jobContext: jobContext || buildJobContext()
        })
      });
      const data = await res.json();

      setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);

      if (data.updatedResumeData) {
        setResumeData(data.updatedResumeData);
        // Create new version and trigger analysis update silently
        const updatedResume = data.updatedResumeData;
        
        // Add to version history
        const newVerIndex = versions.length + 1;
        const newVer = {
          name: `Version ${newVerIndex} (Chat Edit)`,
          timestamp: new Date().toLocaleTimeString(),
          data: updatedResume
        };
        const updatedVersions = [...versions, newVer];
        setVersions(updatedVersions);
        setActiveVersionIndex(updatedVersions.length - 1);

        // Silent re-analysis
        fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resumeData: updatedResume,
            jobContext: jobContext || buildJobContext(),
            companyName: setupForm.companyName,
            roleName: setupForm.roleName
          })
        }).then(r => r.json()).then(analysis => {
          setAnalysisData(analysis);
        }).catch(err => console.error("Re-analysis failed", err));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateNewVersionSnapshot = () => {
    const newVerIndex = versions.length + 1;
    const name = prompt("Enter a name for this version snapshot:", `Version ${newVerIndex}`);
    if (!name) return;

    const newVer = {
      name,
      timestamp: new Date().toLocaleTimeString(),
      data: JSON.parse(JSON.stringify(resumeData))
    };
    const updatedVersions = [...versions, newVer];
    setVersions(updatedVersions);
    setActiveVersionIndex(updatedVersions.length - 1);
  };

  const handleSelectVersion = (index: number) => {
    setActiveVersionIndex(index);
    setResumeData(versions[index].data);
    
    // Trigger re-analysis for selected version
    fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resumeData: versions[index].data,
        jobContext: jobContext || buildJobContext(),
        companyName: setupForm.companyName,
        roleName: setupForm.roleName
      })
    }).then(r => r.json()).then(analysis => {
      setAnalysisData(analysis);
    }).catch(err => console.error("Re-analysis failed", err));
  };

  const applyTemplateToFormat = (templateId: ResumeTemplateId) => {
    const nextFormat: ResumeFormat = {
      templateId,
      formatSource: 'template',
      fontFamily: templateId === 'modern' ? 'Inter, Segoe UI, Arial, sans-serif' : templateId === 'compact' ? 'Arial, Helvetica, sans-serif' : 'Georgia, Times New Roman, Times, serif',
      headingStyle: templateId,
      sectionOrder: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'],
      spacing: {
        sectionGap: templateId === 'compact' ? 8 : 10,
        lineHeight: templateId === 'compact' ? 1.2 : 1.25,
        padding: templateId === 'modern' ? '0.35in 0.45in' : templateId === 'compact' ? '0.3in 0.4in' : '0.4in 0.5in'
      },
      colors: {
        primary: templateId === 'modern' ? '#111827' : '#000000',
        secondary: templateId === 'modern' ? '#4b5563' : '#333333',
        text: '#000000',
        accent: templateId === 'modern' || templateId === 'compact' ? '#2563eb' : '#000000'
      }
    };
    setResumeFormat(nextFormat);
    setSelectedTemplate(templateId);
  };

  const handleResetResume = () => {
    if (confirm('Are you sure you want to reset all edits to the original template?')) {
      setResumeData(JSON.parse(JSON.stringify(originalResumeData)));
      if (versions.length > 0) {
        handleSelectVersion(0);
      }
    }
  };

  // Export A4/Letter PDF
  const handleExportPdf = async () => {
    const node = resumeContainerRef.current;
    if (!node) return;

    setIsExportingPdf(true);
    const previousShadow = node.style.boxShadow;
    const previousMargin = node.style.margin;

    try {
      node.style.boxShadow = 'none';
      node.style.margin = '0';

      const canvas = await html2canvas(node, {
        scale: 3,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false
      });

      const pageWidthIn = 8.5;
      const pageHeightIn = 11;
      const naturalWidthIn = pageWidthIn;
      const naturalHeightIn = (canvas.height * naturalWidthIn) / canvas.width;
      const imgData = canvas.toDataURL('image/png', 1.0);

      const overflowIn = naturalHeightIn - pageHeightIn;
      const SHRINK_TO_FIT_THRESHOLD_IN = 3.0;

      let imgWidthIn = naturalWidthIn;
      let imgHeightIn = naturalHeightIn;
      let xOffsetIn = 0;

      if (overflowIn > 0 && overflowIn <= SHRINK_TO_FIT_THRESHOLD_IN) {
        const shrinkFactor = pageHeightIn / naturalHeightIn;
        imgWidthIn = naturalWidthIn * shrinkFactor;
        imgHeightIn = pageHeightIn;
        xOffsetIn = (pageWidthIn - imgWidthIn) / 2;
      }

      const pdf = new jsPDF({ unit: 'in', format: 'letter', orientation: 'portrait' });

      let heightLeftIn = imgHeightIn;
      let positionIn = 0;

      pdf.addImage(imgData, 'PNG', xOffsetIn, positionIn, imgWidthIn, imgHeightIn, undefined, 'FAST');
      heightLeftIn -= pageHeightIn;

      // Overlay clickable link areas for the LinkedIn/GitHub contact entries.
      // The header (and therefore these links) always lands on page 1, so this
      // must run while page 1 is still the active page, before any addPage() calls.
      const containerRect = node.getBoundingClientRect();
      const scaleX = imgWidthIn / node.offsetWidth;
      const scaleY = imgHeightIn / node.offsetHeight;

      const addContactLink = (el: HTMLAnchorElement | null, url: string) => {
        if (!el || !url) return;
        const rect = el.getBoundingClientRect();
        pdf.link(
          xOffsetIn + (rect.left - containerRect.left) * scaleX,
          (rect.top - containerRect.top) * scaleY,
          rect.width * scaleX,
          rect.height * scaleY,
          { url }
        );
      };

      addContactLink(
        linkedinLinkRef.current,
        resumeData.contact.linkedin ? normalizeProfileUrl(resumeData.contact.linkedin) : ''
      );
      addContactLink(
        githubLinkRef.current,
        resumeData.contact.github ? normalizeProfileUrl(resumeData.contact.github) : ''
      );

      const PAGE_BREAK_TOLERANCE_IN = 0.12;

      while (heightLeftIn > PAGE_BREAK_TOLERANCE_IN) {
        positionIn -= pageHeightIn;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', xOffsetIn, positionIn, imgWidthIn, imgHeightIn, undefined, 'FAST');
        heightLeftIn -= pageHeightIn;
      }

      const fileSafeName = (resumeData.name || 'resume').trim().replace(/[^a-z0-9]+/gi, '_').toLowerCase();
      pdf.save(`${fileSafeName || 'resume'}.pdf`);
    } catch (err) {
      console.error('PDF export failed', err);
      alert('Something went wrong exporting your PDF. Please try again.');
    } finally {
      node.style.boxShadow = previousShadow;
      node.style.margin = previousMargin;
      setIsExportingPdf(false);
    }
  };

  const handleStartFromScratch = (e: React.FormEvent) => {
    e.preventDefault();
    const nextResume = createEmptyResumeData();
    nextResume.name = buildForm.name.trim().toUpperCase();
    nextResume.headline = buildForm.headline.trim();
    nextResume.contact.phone = buildForm.phone.trim();
    nextResume.contact.email = buildForm.email.trim();
    nextResume.contact.linkedin = buildForm.linkedin.trim();
    nextResume.contact.github = buildForm.github.trim();
    nextResume.contact.location = buildForm.location.trim();
    nextResume.summary = buildForm.summary.trim();

    const skillList = buildForm.skills.split(',').map(item => item.trim()).filter(Boolean);
    if (skillList.length > 0) {
      nextResume.skills = [{ category: 'Core Skills', skills: skillList }];
    }

    const experienceBullets = buildForm.experience.split('\n').map(line => line.replace(/^-\s*/, '').trim()).filter(Boolean);
    if (experienceBullets.length > 0) {
      nextResume.experience = [{
        id: 'exp-1',
        title: 'Professional Experience',
        company: 'Target Company',
        location: 'City, Country',
        dateRange: 'Date Range',
        bullets: experienceBullets
      }];
    }

    const projectBullets = buildForm.projects.split('\n').map(line => line.replace(/^-\s*/, '').trim()).filter(Boolean);
    if (projectBullets.length > 0) {
      nextResume.projects = [{
        id: 'proj-1',
        title: 'Key Projects',
        technologies: '',
        bullets: projectBullets
      }];
    }

    const educationLines = buildForm.education.split('\n').map(line => line.trim()).filter(Boolean);
    if (educationLines.length > 0) {
      nextResume.education = [{
        id: 'edu-1',
        degree: educationLines[0],
        school: educationLines.slice(1).join(' • '),
        dateRange: 'Graduation Date',
        details: ''
      }];
    }

    const certificationList = buildForm.certifications.split('\n').map(item => item.replace(/^-\s*/, '').trim()).filter(Boolean);
    if (certificationList.length > 0) {
      nextResume.certifications = certificationList;
    }

    setResumeData(nextResume);
    setOriginalResumeData(JSON.parse(JSON.stringify(nextResume)));
    
    // Seed Version 1
    const ver = {
      name: "Version 1 (Original Draft)",
      timestamp: new Date().toLocaleTimeString(),
      data: nextResume
    };
    setVersions([ver]);
    setActiveVersionIndex(0);

    setResumeFormat({
      templateId: null,
      formatSource: 'scratch',
      fontFamily: 'Georgia',
      headingStyle: 'classic',
      sectionOrder: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'],
      spacing: { sectionGap: 10, lineHeight: 1.25, padding: '0.3in 0.4in' },
      colors: { primary: '#000000', secondary: '#333333', text: '#000000', accent: '#2563eb' }
    });
    setSelectedTemplate('classic');
    setWorkflowMode('setup');
  };

  const readUploadedFile = async (file: File) => {
    const name = file.name.toLowerCase();
    if (name.endsWith('.docx')) {
      const arrayBuffer = await file.arrayBuffer();
      const [textResult, htmlResult] = await Promise.all([
        mammoth.extractRawText({ arrayBuffer }),
        mammoth.convertToHtml({ arrayBuffer })
      ]);
      return {
        text: textResult.value,
        html: htmlResult.value,
        kind: 'docx' as const
      };
    }

    if (name.endsWith('.pdf')) {
      const arrayBuffer = await file.arrayBuffer();
      const previewBuffer = arrayBuffer.slice(0);
      const previewUrl = typeof window !== 'undefined'
        ? URL.createObjectURL(new Blob([previewBuffer], { type: 'application/pdf' }))
        : '';

      const pdf = await getDocument({ data: arrayBuffer }).promise;
      let text = '';
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        let pageText = '';
        let lastY: number | null = null;
        for (const item of content.items as any[]) {
          if (!('str' in item)) continue;
          const y = item.transform ? item.transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) {
            pageText += '\n';
          } else if (pageText && !pageText.endsWith('\n')) {
            pageText += ' ';
          }
          pageText += item.str;
          lastY = y;
        }
        text += `${pageText}\n\n`;
      }
      return {
        text,
        pdfUrl: previewUrl,
        kind: 'pdf' as const,
        fileName: file.name,
        fileSize: file.size,
        file
      };
    }

    return null;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setUploadError('');

    try {
      const extractedFile = await readUploadedFile(file);
      if (!extractedFile) {
        throw new Error('Please upload a .docx or .pdf resume file.');
      }

      setExistingResumeText(extractedFile.text);
      setOriginalResumeText(extractedFile.text);
      setUploadedPreview({
        kind: extractedFile.kind,
        html: extractedFile.kind === 'docx' ? extractedFile.html : undefined,
        pdfUrl: extractedFile.kind === 'pdf' ? extractedFile.pdfUrl : undefined,
        text: extractedFile.text,
        fileName: extractedFile.kind === 'pdf' ? extractedFile.fileName : undefined,
        fileSize: extractedFile.kind === 'pdf' ? extractedFile.fileSize : undefined,
        file: extractedFile.kind === 'pdf' ? extractedFile.file : undefined
      });
      
      const nextResume = buildResumeDataFromText(extractedFile.text);
      setResumeData(nextResume);
      setOriginalResumeData(JSON.parse(JSON.stringify(nextResume)));

      // Seed Version 1
      const ver = {
        name: "Version 1 (Original Upload)",
        timestamp: new Date().toLocaleTimeString(),
        data: nextResume
      };
      setVersions([ver]);
      setActiveVersionIndex(0);

      setResumeFormat({
        templateId: null,
        formatSource: 'original',
        fontFamily: 'Georgia',
        headingStyle: 'classic',
        sectionOrder: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'],
        spacing: { sectionGap: 10, lineHeight: 1.25, padding: '0.3in 0.4in' }
      });
      setSelectedTemplate('classic');
      
      // Advance to target setup
      setWorkflowMode('setup');
    } catch (error) {
      console.error(error);
      setUploadError(error instanceof Error ? error.message : 'Unable to read the uploaded file.');
    } finally {
      setIsLoading(false);
      event.target.value = '';
    }
  };

  const buildResumeDataFromText = (text: string): ResumeData => parseResumeTextToData(text);

  const handleRefineExistingResume = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedResume = existingResumeText.trim();
    if (!trimmedResume) {
      setUploadError('Please upload a resume file or paste resume text first.');
      return;
    }

    setOriginalResumeText(trimmedResume);
    const parsedData = buildResumeDataFromText(trimmedResume);
    setResumeData(parsedData);
    setOriginalResumeData(JSON.parse(JSON.stringify(parsedData)));
    
    // Seed Version 1
    const ver = {
      name: "Version 1 (Original Text)",
      timestamp: new Date().toLocaleTimeString(),
      data: parsedData
    };
    setVersions([ver]);
    setActiveVersionIndex(0);

    setResumeFormat({
      templateId: null,
      formatSource: 'original',
      fontFamily: 'Georgia',
      headingStyle: 'classic',
      sectionOrder: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'],
      spacing: { sectionGap: 10, lineHeight: 1.25, padding: '0.3in 0.4in' }
    });
    setSelectedTemplate('classic');
    setWorkflowMode('setup');
  };

  // Compare version diff layout helper
  const getVersionDiffList = () => {
    if (versions.length <= 1) return null;
    const current = resumeData;
    const original = versions[0].data;

    // Simple analysis of added skills
    const origSkills = new Set(original.skills.flatMap(s => s.skills).map(s => s.toLowerCase()));
    const currSkills = current.skills.flatMap(s => s.skills);
    
    const addedSkills = currSkills.filter(s => !origSkills.has(s.toLowerCase()));

    // Simple analysis of modified bullets
    const origBullets = new Set(original.experience.flatMap(e => e.bullets).concat(original.projects.flatMap(p => p.bullets)));
    const currBullets = current.experience.flatMap(e => e.bullets).concat(current.projects.flatMap(p => p.bullets));

    const addedBullets = currBullets.filter(b => !origBullets.has(b));

    return {
      addedSkills,
      addedBullets
    };
  };

  const diffResult = getVersionDiffList();

  return (
    <div className="workspace-layout">
      {/* LEFT PANEL: Dashboard or setup controls */}
      <div className="left-panel">
        <div className="panel-header">
          <div className="app-wordmark">
            <div className="app-wordmark-title">AI Career <em>Copilot</em></div>
            <div className="app-wordmark-tagline">Resume Intelligence Platform</div>
          </div>
          <div className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 ${isOffline ? 'bg-amber-950/70 text-amber-400 border border-amber-900/60' : 'bg-emerald-950/70 text-emerald-400 border border-emerald-900/60'}`}>
            <Info size={12} />
            {isOffline ? 'Offline Heuristics' : 'Gemini Connected'}
          </div>
        </div>

        {/* CHOICE VIEW */}
        {workflowMode === 'choice' && (
          <div className="flex flex-col gap-5 p-6">
            <div>
              <div className="font-display italic text-2xl text-[var(--text-primary)]">Transform your resume into a powerhouse</div>
              <div className="mt-2 text-sm text-[var(--text-secondary)]">Choose how you want to start. All layouts, scores, and mock analyses will adapt to your entries.</div>
            </div>

            <button type="button" onClick={() => setWorkflowMode('build')} className="choice-card">
              <div className="choice-card-icon"><PenLine size={19} /></div>
              <div className="choice-card-title">Build from scratch</div>
              <div className="choice-card-desc">Type in your core background, skills, and project text, and we'll construct a clean structure.</div>
              <div className="mt-1 text-xs font-semibold text-[var(--accent-primary-strong)] flex items-center gap-1">
                Start writing <ArrowRight size={13} />
              </div>
            </button>

            <button type="button" onClick={() => setWorkflowMode('refine')} className="choice-card">
              <div className="choice-card-icon"><UploadCloud size={19} /></div>
              <div className="choice-card-title">Refine an existing resume</div>
              <div className="choice-card-desc">Upload your current .docx or .pdf. We will extract its text and preserve standard formatting structures.</div>
              <div className="mt-1 text-xs font-semibold text-[var(--accent-primary-strong)] flex items-center gap-1">
                Upload resume <ArrowRight size={13} />
              </div>
            </button>
          </div>
        )}

        {/* BUILD FROM SCRATCH FORM */}
        {workflowMode === 'build' && (
          <div className="overflow-y-auto flex-1 p-6">
            <form onSubmit={handleStartFromScratch} className="flex flex-col gap-4">
              <div className="flex items-center gap-2 mb-2 text-amber-400 font-semibold text-sm">
                <PenLine size={16} /> Write Draft Details
              </div>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-input" value={buildForm.name} onChange={e => setBuildForm({ ...buildForm, name: e.target.value })} placeholder="Jane Doe" required />
              </div>
              <div className="form-group">
                <label className="form-label">Professional Headline</label>
                <input className="form-input" value={buildForm.headline} onChange={e => setBuildForm({ ...buildForm, headline: e.target.value })} placeholder="Product Analyst | SQL | Python" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="form-input" value={buildForm.phone} onChange={e => setBuildForm({ ...buildForm, phone: e.target.value })} placeholder="+1 555 123 4567" />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input className="form-input" value={buildForm.email} onChange={e => setBuildForm({ ...buildForm, email: e.target.value })} placeholder="you@example.com" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="form-group">
                  <label className="form-label">LinkedIn</label>
                  <input className="form-input" value={buildForm.linkedin} onChange={e => setBuildForm({ ...buildForm, linkedin: e.target.value })} placeholder="linkedin.com/in/you" />
                </div>
                <div className="form-group">
                  <label className="form-label">GitHub</label>
                  <input className="form-input" value={buildForm.github} onChange={e => setBuildForm({ ...buildForm, github: e.target.value })} placeholder="github.com/you" />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Location</label>
                <input className="form-input" value={buildForm.location} onChange={e => setBuildForm({ ...buildForm, location: e.target.value })} placeholder="New York, USA" />
              </div>
              <div className="form-group">
                <label className="form-label">Professional Summary</label>
                <textarea className="form-textarea min-h-[90px]" value={buildForm.summary} onChange={e => setBuildForm({ ...buildForm, summary: e.target.value })} placeholder="Briefly describe your background and value proposition." required />
              </div>
              <div className="form-group">
                <label className="form-label">Skills (comma separated)</label>
                <input className="form-input" value={buildForm.skills} onChange={e => setBuildForm({ ...buildForm, skills: e.target.value })} placeholder="SQL, Python, Tableau" />
              </div>
              <div className="form-group">
                <label className="form-label">Experience bullets (one per line)</label>
                <textarea className="form-textarea min-h-[90px]" value={buildForm.experience} onChange={e => setBuildForm({ ...buildForm, experience: e.target.value })} placeholder="- Led dashboard reporting for cross-functional teams" />
              </div>
              <div className="form-group">
                <label className="form-label">Projects (one per line)</label>
                <textarea className="form-textarea min-h-[90px]" value={buildForm.projects} onChange={e => setBuildForm({ ...buildForm, projects: e.target.value })} placeholder="- Built a forecasting dashboard" />
              </div>
              <div className="form-group">
                <label className="form-label">Education</label>
                <textarea className="form-textarea min-h-[90px]" value={buildForm.education} onChange={e => setBuildForm({ ...buildForm, education: e.target.value })} placeholder="B.Tech in Computer Science
University Name" />
              </div>
              <div className="form-group">
                <label className="form-label">Certifications (one per line)</label>
                <textarea className="form-textarea min-h-[90px]" value={buildForm.certifications} onChange={e => setBuildForm({ ...buildForm, certifications: e.target.value })} placeholder="- Google Data Analytics" />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setWorkflowMode('choice')} className="btn btn-secondary flex-1">Back</button>
                <button type="submit" className="btn btn-success flex-1">Create Draft</button>
              </div>
            </form>
          </div>
        )}

        {/* UPLOAD & REFINE FORM */}
        {workflowMode === 'refine' && (
          <div className="overflow-y-auto flex-1 p-6">
            <form onSubmit={handleRefineExistingResume} className="flex flex-col gap-4">
              <div className="flex items-center gap-2 mb-2 text-amber-400 font-semibold text-sm">
                <UploadCloud size={16} /> Upload Resume Document
              </div>
              <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/50 p-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,.pdf"
                  onChange={handleFileUpload}
                  className="block w-full text-sm text-slate-300 file:mr-4 file:rounded file:border-0 file:bg-amber-600 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-amber-500"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 btn btn-secondary text-xs py-2 px-3 w-full"
                >
                  <FileText size={14} /> Browse Local Drive
                </button>
              </div>

              {uploadError && (
                <div className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
                  {uploadError}
                </div>
              )}

              <div className="text-center text-xs text-slate-500 my-2">— OR PASTE TEXT DIRECTLY —</div>

              <textarea className="form-textarea min-h-[220px]" value={existingResumeText} onChange={e => setExistingResumeText(e.target.value)} placeholder="Paste your current resume content here..." />
              <div className="flex gap-3">
                <button type="button" onClick={() => setWorkflowMode('choice')} className="btn btn-secondary flex-1">Back</button>
                <button type="submit" className="btn btn-success flex-1">Use Paste Data</button>
              </div>
            </form>
          </div>
        )}

        {/* TARGET DETAILS SETUP SCREEN */}
        {workflowMode === 'setup' && (
          <div className="overflow-y-auto flex-1 p-6">
            <form onSubmit={handleRunAnalysis} className="flex flex-col gap-4">
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60 text-sm text-slate-300">
                <div className="font-semibold text-amber-400 flex items-center gap-1.5 mb-2">
                  <Award size={15} /> Target Role Context Setup
                </div>
                Provide the details of the job context you are targeting to configure the scores, keyword matrices, and recruiter simulations.
              </div>

              <div className="form-group">
                <label className="form-label">Target Company</label>
                <input
                  type="text"
                  className="form-input"
                  value={setupForm.companyName}
                  onChange={e => setSetupForm({ ...setupForm, companyName: e.target.value })}
                  placeholder="e.g. Deloitte, Google, Amazon"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Target Role Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={setupForm.roleName}
                  onChange={e => setSetupForm({ ...setupForm, roleName: e.target.value })}
                  placeholder="e.g. Data Analyst, Software Engineer"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Job Description / Requirements</label>
                <textarea
                  className="form-textarea min-h-[140px] resize-none"
                  value={setupForm.jobDescription}
                  onChange={e => setSetupForm({ ...setupForm, jobDescription: e.target.value })}
                  placeholder="Paste the full job description or requirements here..."
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">LinkedIn Post URL / Posting Info (Optional)</label>
                <textarea
                  className="form-textarea min-h-[70px] resize-none"
                  value={setupForm.linkedInPostText}
                  onChange={e => setSetupForm({ ...setupForm, linkedInPostText: e.target.value })}
                  placeholder="Paste job posting URL or related text context..."
                />
              </div>

              <button type="submit" className="btn btn-success mt-2" disabled={isLoading}>
                {isLoading ? (
                  <RefreshCw className="animate-spin" size={16} />
                ) : (
                  <Search size={16} />
                )}
                Analyze Culture & Alignment
              </button>
            </form>
          </div>
        )}

        {/* MAIN dashboard */}
        {workflowMode === 'dashboard' && analysisData && (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Top Stats Overview banner */}
            <div className="px-5 py-3.5 border-b border-slate-900 bg-slate-950/45 flex justify-between items-center">
              <div className="flex flex-col">
                <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Target Profile</span>
                <span className="text-sm font-semibold text-[var(--accent-primary-strong)]">{setupForm.roleName} at {setupForm.companyName}</span>
              </div>
              <button 
                type="button" 
                onClick={() => setWorkflowMode('setup')}
                className="btn btn-secondary py-1 px-2.5 text-xs flex items-center gap-1.5"
              >
                <RefreshCw size={11} /> Change Role
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="tabs-row flex flex-wrap border-b border-slate-900 bg-slate-950/20">
              <button 
                onClick={() => setDashboardTab('overview')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'overview' ? 'active' : ''}`}
              >
                <TrendingUp size={13} /> Overview
              </button>
              <button 
                onClick={() => setDashboardTab('gaps')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'gaps' ? 'active' : ''}`}
              >
                <Target size={13} /> Gaps
              </button>
              <button 
                onClick={() => setDashboardTab('improvements')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'improvements' ? 'active' : ''}`}
              >
                <Sparkles size={13} /> Edit Assist
              </button>
              <button 
                onClick={() => setDashboardTab('recruiter')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'recruiter' ? 'active' : ''}`}
              >
                <Eye size={13} /> Recruiter Mode
              </button>
              <button 
                onClick={() => setDashboardTab('skills')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'skills' ? 'active' : ''}`}
              >
                <Award size={13} /> Skill Graph
              </button>
              <button 
                onClick={() => setDashboardTab('versions')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'versions' ? 'active' : ''}`}
              >
                <GitBranch size={13} /> Versions
              </button>
              <button 
                onClick={() => setDashboardTab('chat')} 
                className={`tab-button py-2.5 px-3 flex-1 flex items-center justify-center gap-1.5 text-xs ${dashboardTab === 'chat' ? 'active' : ''}`}
              >
                <Send size={13} /> Copilot Chat
              </button>
            </div>

            {/* TAB CONTENTS */}
            <div className="tab-content overflow-y-auto flex-1 p-5">
              
              {/* TAB 1: OVERVIEW */}
              {dashboardTab === 'overview' && (
                <div className="flex flex-col gap-4">
                  {/* Match scores */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="dashboard-card items-center justify-center py-5 text-center">
                      <div className="w-20 h-20 rounded-full border-4 border-amber-500/20 flex items-center justify-center relative">
                        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-amber-500 border-r-amber-500 animate-pulse"></div>
                        <span className="text-2xl font-black text-amber-400">{analysisData.scorecard.overallMatch}%</span>
                      </div>
                      <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-300">Overall Match</div>
                    </div>
                    <div className="dashboard-card items-center justify-center py-5 text-center">
                      <div className="w-20 h-20 rounded-full border-4 border-emerald-500/20 flex items-center justify-center relative">
                        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-emerald-500 border-r-emerald-500"></div>
                        <span className="text-2xl font-black text-emerald-400">{analysisData.scorecard.atsCompatibilityScore}%</span>
                      </div>
                      <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-300">ATS Score</div>
                    </div>
                  </div>

                  {/* scorecard meters */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Resume Scorecard Details</span>
                    <div className="scorecard-metric">
                      <div className="scorecard-label-row">
                        <span>Technical Skills</span>
                        <span>{analysisData.scorecard.technicalScore}%</span>
                      </div>
                      <div className="scorecard-bar-container">
                        <div className="scorecard-bar-fill" style={{ width: `${analysisData.scorecard.technicalScore}%` }}></div>
                      </div>
                    </div>
                    <div className="scorecard-metric">
                      <div className="scorecard-label-row">
                        <span>Projects Strength</span>
                        <span>{analysisData.scorecard.projectsScore}%</span>
                      </div>
                      <div className="scorecard-bar-container">
                        <div className="scorecard-bar-fill" style={{ width: `${analysisData.scorecard.projectsScore}%` }}></div>
                      </div>
                    </div>
                    <div className="scorecard-metric">
                      <div className="scorecard-label-row">
                        <span>Leadership & Ownership</span>
                        <span>{analysisData.scorecard.leadershipScore}%</span>
                      </div>
                      <div className="scorecard-bar-container">
                        <div className="scorecard-bar-fill" style={{ width: `${analysisData.scorecard.leadershipScore}%` }}></div>
                      </div>
                    </div>
                  </div>

                  {/* Interview Probability */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Probability of Getting Interview</span>
                    <div className="flex flex-col gap-3">
                      {analysisData.probabilityOfInterview.map((item: any, i: number) => (
                        <div key={i} className="p-3 bg-slate-950/40 rounded-lg border border-slate-900/60 flex flex-col gap-1">
                          <div className="flex justify-between items-center text-sm font-semibold">
                            <span>{item.company}</span>
                            <span className={item.probability >= 80 ? 'text-emerald-400' : item.probability >= 60 ? 'text-amber-400' : 'text-rose-400'}>
                              {item.probability}%
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 flex flex-col gap-0.5 mt-1 border-t border-slate-900/40 pt-1">
                            {item.reasons.map((r: string, idx: number) => (
                              <span key={idx}>{r}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Missing skills list */}
                  <div className="dashboard-card border border-amber-900/20 bg-amber-950/5">
                    <span className="dashboard-card-title text-amber-500 font-semibold">Top Missing Skills ({analysisData.scorecard.missingSkills.length})</span>
                    <div className="flex flex-wrap gap-2">
                      {analysisData.scorecard.missingSkills.map((s: string, i: number) => (
                        <span key={i} className="px-2.5 py-1 text-xs rounded-md bg-amber-900/15 border border-amber-800/30 text-amber-200">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: GAPS & HEATMAP */}
              {dashboardTab === 'gaps' && (
                <div className="flex flex-col gap-4">
                  {/* Heatmap block */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title flex items-center gap-1">
                      <Flame size={14} className="text-amber-500" /> ATS Keyword Heatmap
                    </span>
                    <p className="text-xs text-slate-400">Highlights keywords present in your resume vs role expectations.</p>
                    <div className="heatmap-container mt-2">
                      {analysisData.keywordHeatmap.map((item: any, i: number) => (
                        <span key={i} className={`heatmap-item ${item.status}`}>
                          {item.status === 'present' && <CheckCircle size={12} className="text-emerald-400" />}
                          {item.status === 'weak' && <AlertCircle size={12} className="text-amber-400" />}
                          {item.status === 'missing' && <X size={12} className="text-rose-400" />}
                          {item.keyword}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Gaps table */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title flex items-center gap-1">
                      <Target size={14} className="text-amber-500" /> Gap Analysis Matrix
                    </span>
                    <div className="overflow-x-auto mt-2">
                      <table className="matrix-table">
                        <thead>
                          <tr>
                            <th>Requirement</th>
                            <th>Resume Status</th>
                            <th>Confidence</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysisData.gapAnalysis.map((gap: any, i: number) => (
                            <tr key={i}>
                              <td className="font-semibold text-slate-200">{gap.requirement}</td>
                              <td>
                                <div className="flex flex-col gap-0.5">
                                  <span className={
                                    gap.presence === 'yes' ? 'badge-yes' : gap.presence === 'weak' ? 'badge-weak' : 'badge-no'
                                  }>
                                    {gap.presence === 'yes' ? '✅ Core Fit' : gap.presence === 'weak' ? '⚠️ Weak Fit' : '❌ Missing'}
                                  </span>
                                  <span className="text-[10px] text-slate-400 mt-0.5 leading-snug">{gap.evidence}</span>
                                </div>
                              </td>
                              <td className="font-mono text-xs">{gap.confidence}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: IMPROVEMENTS & STORIES */}
              {dashboardTab === 'improvements' && (
                <div className="flex flex-col gap-4">
                  {/* Bullet engine */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Bullet Improvement Engine</span>
                    <p className="text-xs text-slate-400">Replaces generic sentences with outcomes-oriented metrics.</p>
                    <div className="flex flex-col gap-3 mt-2">
                      {analysisData.bulletImprovements.map((imp: any, i: number) => (
                        <div key={i} className="improvement-card">
                          <div className="improvement-header">Improvement Suggestion #{i+1}</div>
                          <div className="improvement-body">
                            <div className="bullet-block">
                              <span className="bullet-label">Original</span>
                              <div className="bullet-original-box">"{imp.original}"</div>
                            </div>
                            <div className="bullet-block">
                              <span className="bullet-label">Improved Target</span>
                              <div className="bullet-improved-box">"{imp.improved}"</div>
                            </div>
                            <div className="improvement-explanation">
                              <strong>Why:</strong> {imp.explanation}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Evidence checker */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Evidence Checker</span>
                    <p className="text-xs text-slate-400">Defend claims that recruiters will grill you on.</p>
                    <div className="flex flex-col gap-3 mt-2">
                      {analysisData.evidenceChecker.map((ev: any, i: number) => (
                        <div key={i} className="p-3.5 bg-slate-950/40 rounded-lg border border-slate-900/60">
                          <div className="text-xs text-amber-500 font-semibold uppercase tracking-wider mb-1">Check Claim:</div>
                          <div className="text-xs italic text-slate-300">"{ev.claim}"</div>
                          <div className="text-sm font-semibold text-slate-200 mt-2 flex items-start gap-1">
                            <AlertCircle size={15} className="text-amber-500 shrink-0 mt-0.5" />
                            <span>{ev.question}</span>
                          </div>
                          <div className="text-xs text-slate-400 mt-1 pl-4 leading-relaxed">
                            {ev.guidance}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* STAR Story Generator */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">STAR Story Prep Guide</span>
                    <p className="text-xs text-slate-400">Select an experience bullet to construct behavioral response maps.</p>
                    
                    {/* Bullet Selector dropdown */}
                    <div className="form-group mt-2">
                      <label className="form-label text-[10px]">Active Bullet Point</label>
                      <select 
                        value={selectedStarBullet} 
                        onChange={e => setSelectedStarBullet(e.target.value)} 
                        className="form-input text-xs"
                      >
                        {resumeData.experience.flatMap(exp => exp.bullets).concat(resumeData.projects.flatMap(p => p.bullets)).map((b, i) => (
                          <option key={i} value={b}>
                            {b.substring(0, 50)}...
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Render matching STAR story */}
                    {selectedStarBullet && (
                      <div className="flex flex-col gap-3 mt-3">
                        {analysisData.starStories.map((story: any, i: number) => {
                          const isMatch = selectedStarBullet.includes(story.bullet.substring(0, 20)) || i === 0;
                          if (!isMatch) return null;
                          return (
                            <div key={i} className="star-container border-l-2 border-amber-500">
                              <div className="text-xs text-slate-400 font-semibold mb-2">STAR story for: "{story.bullet.substring(0, 60)}..."</div>
                              <div className="star-section">
                                <span className="star-letter">S</span>
                                <div>
                                  <strong className="text-slate-300">Situation:</strong>
                                  <p className="text-slate-400 text-xs mt-0.5">{story.situation}</p>
                                </div>
                              </div>
                              <div className="star-section mt-2">
                                <span className="star-letter">T</span>
                                <div>
                                  <strong className="text-slate-300">Task:</strong>
                                  <p className="text-slate-400 text-xs mt-0.5">{story.task}</p>
                                </div>
                              </div>
                              <div className="star-section mt-2">
                                <span className="star-letter">A</span>
                                <div>
                                  <strong className="text-slate-300">Action:</strong>
                                  <p className="text-slate-400 text-xs mt-0.5">{story.action}</p>
                                </div>
                              </div>
                              <div className="star-section mt-2">
                                <span className="star-letter">R</span>
                                <div>
                                  <strong className="text-slate-300">Result:</strong>
                                  <p className="text-slate-400 text-xs mt-0.5">{story.result}</p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: RECRUITER VIEW */}
              {dashboardTab === 'recruiter' && (
                <div className="flex flex-col gap-4">
                  {/* Rejection Mode */}
                  <div className="dashboard-card border border-rose-900/20 bg-rose-950/5">
                    <span className="dashboard-card-title text-rose-400 font-bold flex items-center gap-1.5">
                      <AlertCircle size={15} /> 30-Second Rejection Simulation
                    </span>
                    <p className="text-xs text-slate-400">If a recruiter was reviewing your resume in a stack of 200, why would they decline?</p>
                    <ul className="flex flex-col gap-2 mt-2">
                      {analysisData.recruiterMode.rejectionReasons.map((reason: string, i: number) => (
                        <li key={i} className="text-xs text-rose-200 flex items-start gap-1.5 p-2 bg-rose-950/20 border border-rose-900/30 rounded-lg">
                          <span className="text-rose-400 mt-0.5">❌</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Eye tracking */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title flex items-center gap-1">
                      <Eye size={14} className="text-amber-500" /> Recruiter Eye Tracking Simulation
                    </span>
                    <p className="text-xs text-slate-400">Estimates where recruiters will spend their limited visual focus.</p>
                    
                    <div className="flex flex-col gap-1 mt-3">
                      {analysisData.eyeTracking.map((eye: any, i: number) => (
                        <div key={i} className="flex flex-col gap-1 mb-2">
                          <div className="eye-tracking-bar-row">
                            <span className="eye-tracking-section-label">{eye.section}</span>
                            <div className="eye-tracking-progress-wrapper">
                              <div className="eye-tracking-fill" style={{ width: `${(eye.duration / 15) * 100}%` }}></div>
                              <span className="eye-tracking-seconds">{eye.duration}s</span>
                            </div>
                          </div>
                          <div className="text-[10px] text-slate-400 pl-[102px] leading-tight pb-2 border-b border-slate-900/30">
                            <strong>Note:</strong> {eye.recommendation}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interview Question Generator */}
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Personalized Interview Preparation</span>
                    <p className="text-xs text-slate-400">Expected question blueprints derived from your actual resume statements.</p>
                    <div className="flex flex-col gap-3 mt-2">
                      {analysisData.interviewPrep.map((prep: any, i: number) => (
                        <div key={i} className="p-3 bg-slate-950/50 rounded-lg border border-slate-900/60 flex flex-col gap-1">
                          <div className="text-[10px] text-slate-500 font-mono uppercase">{prep.context}</div>
                          <div className="text-sm font-semibold text-slate-200">{prep.question}</div>
                          <div className="text-xs text-slate-400 mt-1 border-t border-slate-900/30 pt-2.5">
                            <strong>Approach:</strong> {prep.suggestedApproach}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: SKILL GRAPH */}
              {dashboardTab === 'skills' && (
                <div className="flex flex-col gap-4">
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Skill Graph dependencies</span>
                    <p className="text-xs text-slate-400">A visual hierarchy of how your skills build into intermediate fields of expertise.</p>
                    
                    <div className="skill-graph-tree mt-5 pl-2">
                      {analysisData.skillGraph.map((node: any, i: number) => (
                        <div key={i} className={`skill-graph-node ${node.status}`}>
                          {node.status === 'present' ? (
                            <CheckCircle size={14} className="text-emerald-500 shrink-0" />
                          ) : (
                            <AlertCircle size={14} className="text-rose-500 shrink-0" />
                          )}
                          <div className="flex flex-col">
                            <span className="font-semibold text-xs text-slate-200">{node.skill}</span>
                            {node.parent && (
                              <span className="text-[9px] text-slate-400">Child of: {node.parent}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: VERSIONS */}
              {dashboardTab === 'versions' && (
                <div className="flex flex-col gap-4">
                  <div className="dashboard-card">
                    <span className="dashboard-card-title">Resume Version Control</span>
                    <p className="text-xs text-slate-400">Create snapshots and see structural diffs as you refine details.</p>
                    
                    <button 
                      onClick={handleCreateNewVersionSnapshot}
                      className="btn btn-secondary text-xs py-2 mt-1 w-full flex items-center justify-center gap-1.5"
                    >
                      <PlusCircle size={15} /> Save Current State Snapshot
                    </button>

                    <div className="version-list mt-3">
                      {versions.map((ver, idx) => (
                        <div 
                          key={idx} 
                          onClick={() => handleSelectVersion(idx)}
                          className={`version-item ${activeVersionIndex === idx ? 'active' : ''}`}
                        >
                          <div className="flex justify-between items-center text-xs font-semibold">
                            <span>{ver.name}</span>
                            <span className="text-[10px] text-slate-400">{ver.timestamp}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-1">Contains {ver.data.skills.flatMap(s => s.skills).length} skills, {ver.data.experience.length} experiences.</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Comparative changes block */}
                  {diffResult && (
                    <div className="dashboard-card">
                      <span className="dashboard-card-title">Changes vs Version 1</span>
                      <div className="flex flex-col gap-3 mt-1 text-xs">
                        {diffResult.addedSkills.length > 0 && (
                          <div className="flex flex-col gap-1.5">
                            <strong className="text-slate-400 uppercase tracking-wider text-[10px]">Added Skills</strong>
                            <div className="flex flex-wrap gap-1.5">
                              {diffResult.addedSkills.map((s, idx) => (
                                <span key={idx} className="version-diff-tag added">+ {s}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {diffResult.addedBullets.length > 0 && (
                          <div className="flex flex-col gap-1.5 border-t border-slate-900/40 pt-2.5">
                            <strong className="text-slate-400 uppercase tracking-wider text-[10px]">Added Bullets / Claims</strong>
                            {diffResult.addedBullets.map((b, idx) => (
                              <div key={idx} className="p-2 bg-emerald-950/10 border border-emerald-900/20 text-emerald-200 rounded text-xs leading-normal">
                                {b}
                              </div>
                            ))}
                          </div>
                        )}
                        {diffResult.addedSkills.length === 0 && diffResult.addedBullets.length === 0 && (
                          <div className="text-slate-500 italic text-center py-4">No structural additions detected. Edit bullets using Chat Co-pilot to generate modifications.</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 7: COPILOT CHAT */}
              {dashboardTab === 'chat' && (
                <div className="chat-container min-h-[360px] flex flex-col justify-between">
                  <div className="chat-history">
                    {messages.map((msg, i) => (
                      <div key={i} className={`chat-message ${msg.role}`}>
                        {msg.content}
                      </div>
                    ))}
                    {isLoading && (
                      <div className="chat-message assistant items-center justify-center py-4">
                        <RefreshCw className="animate-spin text-amber-500" size={20} />
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form onSubmit={handleSendMessage} className="chat-input-bar">
                    <input
                      type="text"
                      className="form-input flex-1"
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      placeholder="e.g., improve my Deloite database bullet with Tableau..."
                      disabled={isLoading}
                    />
                    <button type="submit" className="btn" disabled={isLoading}>
                      <Send size={16} />
                    </button>
                  </form>
                </div>
              )}

            </div>
          </div>
        )}
      </div>

      {/* RIGHT PANEL: Resume Preview */}
      <div className="right-panel">
        <div className="preview-controls">
          <div className="preview-title-bar">
            <FileText size={18} className="text-amber-400" />
            <span>Document Preview</span>
          </div>
          <div className="flex gap-2">
            {workflowMode === 'dashboard' && (
              <>
                <button
                  onClick={handleResetResume}
                  className="btn btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                >
                  <RefreshCw size={12} /> Reset original
                </button>
                <button
                  onClick={handleExportPdf}
                  disabled={isExportingPdf}
                  className="btn text-xs py-1.5 px-3 flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Printer size={13} className={isExportingPdf ? 'animate-pulse' : ''} />
                  {isExportingPdf ? 'Exporting…' : 'Export PDF'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dynamic preview render */}
        {showPreview ? (
          <>
            <div className="template-selector">
              {templateOptions.map((template) => {
                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => applyTemplateToFormat(template.id)}
                    className={`template-chip ${selectedTemplate === template.id ? 'active' : ''}`}
                  >
                    <span className="font-semibold">{template.label}</span>
                    <span className="text-[11px] opacity-80">{template.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="resume-wrapper">
              <div
                ref={resumeContainerRef}
                className={`resume-container ${resumeFormat.templateId === 'modern' ? 'resume-modern' : resumeFormat.templateId === 'compact' ? 'resume-compact' : ''}`}
                style={{
                  fontFamily: resumeFormat.fontFamily,
                  padding: resumeFormat.spacing?.padding,
                  lineHeight: resumeFormat.spacing?.lineHeight,
                  color: resumeFormat.colors?.text,
                }}
              >
                {/* Header */}
                <div className="resume-header">
                  <div className="resume-name">{resumeData.name || "CANDIDATE NAME"}</div>
                  <div className="resume-headline">{resumeData.headline || "Professional Headline"}</div>
                  <div className="resume-contact">
                    {resumeData.contact.phone || "+00-000000000"} | {resumeData.contact.email || "email@example.com"} | {resumeData.contact.linkedin ? (
                      <a
                        ref={linkedinLinkRef}
                        href={normalizeProfileUrl(resumeData.contact.linkedin)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="resume-contact-link"
                      >
                        LinkedIn
                      </a>
                    ) : (
                      "linkedin.com"
                    )} | {resumeData.contact.github ? (
                      <a
                        ref={githubLinkRef}
                        href={normalizeProfileUrl(resumeData.contact.github)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="resume-contact-link"
                      >
                        GitHub
                      </a>
                    ) : (
                      "github.com"
                    )} | {resumeData.contact.location || "City, Country"}
                  </div>
                </div>

                {/* Summary */}
                {resumeData.summary && (
                  <div className="resume-section">
                    <div className="resume-section-title">Summary</div>
                    <div className="resume-summary">
                      {resumeData.summary}
                    </div>
                  </div>
                )}

                {/* Technical Skills */}
                {resumeData.skills.length > 0 && (
                  <div className="resume-section">
                    <div className="resume-section-title">Technical Skills</div>
                    <table className="resume-skills-table">
                      <tbody>
                        {resumeData.skills.map((s, idx) => (
                          <tr key={idx} className="resume-skills-row">
                            <td className="resume-skills-category">{s.category}</td>
                            <td className="resume-skills-list">{s.skills.join(', ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Professional Experience */}
                {resumeData.experience.length > 0 && (
                  <div className="resume-section">
                    <div className="resume-section-title">Professional Experience</div>
                    {resumeData.experience.map((exp) => (
                      <div key={exp.id} className="resume-item">
                        <div className="resume-item-row">
                          <span className="resume-item-title">{exp.title}</span>
                          <span className="resume-item-right" style={{ fontWeight: 'bold' }}>{exp.dateRange}</span>
                        </div>
                        <div className="resume-item-subtitle">
                          {exp.company}, {exp.location}
                        </div>
                        <ul className="resume-bullets">
                          {exp.bullets.map((bullet, bIdx) => (
                            <li key={bIdx}>
                              {bullet}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {/* Projects */}
                {resumeData.projects.length > 0 && (
                  <div className="resume-section">
                    <div className="resume-section-title">Projects</div>
                    {resumeData.projects.map((proj) => (
                      <div key={proj.id} className="resume-item">
                        <div className="resume-item-row">
                          <span className="resume-item-title">{proj.title}</span>
                          <span className="resume-item-right" style={{ fontStyle: 'italic', fontSize: '9.5pt' }}>
                            {proj.technologies}
                          </span>
                        </div>
                        <ul className="resume-bullets" style={{ marginTop: '2px' }}>
                          {proj.bullets.map((bullet, bIdx) => (
                            <li key={bIdx}>
                              {bullet}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {/* Education */}
                {resumeData.education.length > 0 && (
                  <div className="resume-section">
                    <div className="resume-section-title">Education</div>
                    {resumeData.education.map((edu) => (
                      <div key={edu.id} className="resume-item">
                        <div className="resume-item-row">
                          <span className="resume-item-title">{edu.degree}</span>
                          <span className="resume-item-right" style={{ fontWeight: 'bold' }}>{edu.dateRange}</span>
                        </div>
                        <div className="resume-item-subtitle">{edu.school}</div>
                        <div style={{ fontSize: '9.5pt' }}>{edu.details}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Certifications */}
                {resumeData.certifications.length > 0 && (
                  <div className="resume-section">
                    <div className="resume-section-title">Certifications</div>
                    <ul className="resume-bullets">
                      {resumeData.certifications.map((cert, idx) => (
                        <li key={idx}>{cert}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="preview-placeholder">
            <div className="preview-placeholder-title">Resume Studio Active</div>
            <p>Upload your document or build from scratch, and define role context to generate analysis views.</p>
          </div>
        )}
      </div>
    </div>
  );
}
