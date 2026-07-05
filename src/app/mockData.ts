import { ResumeData } from './types';

export const initialResumeData: ResumeData = {
  name: "SHUBHI JAIN",
  headline: "Data Analyst | SQL | Python | Risk Analytics | Machine Learning | Forecasting",
  contact: {
    phone: "+91-7834850723",
    email: "shubhi2092@gmail.com",
    linkedin: "linkedin.com/in/shubhi-jain",
    github: "github.com/shubhi-jain",
    location: "Delhi, India"
  },
  summary: "Data Analyst with 2 years of experience at Deloitte USI specializing in data analytics, risk analytics, forecasting, and machine learning-based decision systems. Proficient in SQL, Python, PySpark, Azure Databricks, and Tableau, with experience processing 10M+ records daily, improving data quality by 30%, reducing manual effort by 40%, and delivering analytical solutions for financial risk management, forecasting, and business decision-making.",
  skills: [
    {
      category: "Programming",
      skills: ["SQL", "Python", "PySpark"]
    },
    {
      category: "Analytics & Modeling",
      skills: [
        "Statistical Analysis",
        "Predictive Modeling",
        "Regression (Linear & Logistic)",
        "Decision Trees",
        "Cluster Analysis",
        "Anomaly Detection",
        "Forecasting",
        "Scenario Analysis",
        "Sensitivity Analysis"
      ]
    },
    {
      category: "Decision Analytics",
      skills: [
        "Risk Analytics",
        "Risk-Reward Modeling",
        "Business Optimization",
        "Financial Analytics",
        "Forecasting",
        "Machine Learning Models"
      ]
    },
    {
      category: "Data Platforms",
      skills: ["Azure Databricks", "Azure Data Lake", "Azure Synapse", "Microsoft Fabric"]
    },
    {
      category: "Visualization",
      skills: ["Power BI", "Tableau", "KPI Dashboards"]
    },
    {
      category: "Tools",
      skills: ["Git", "GitHub", "Docker", "Jupyter Notebook", "VS Code"]
    }
  ],
  experience: [
    {
      id: "exp-1",
      title: "Data Analyst",
      company: "Deloitte USI",
      location: "Gurugram, India",
      dateRange: "May 2024 – Present",
      bullets: [
        "Built scalable ELT pipelines on Azure Databricks processing 10M+ records daily, improving data accuracy by 30% through automated validation and reconciliation frameworks.",
        "Developed predictive models using Logistic Regression, Decision Trees, and anomaly detection techniques for financial risk analysis, reducing false positives by 20% and improving investigation efficiency.",
        "Applied statistical techniques including regression analysis, scenario modeling, and forecasting across 5+ business domains, supporting strategic planning and risk-based decision making.",
        "Conducted P&L analysis and sensitivity analysis across 3 product portfolios, identifying financial discrepancies exceeding $500K and improving decision accuracy.",
        "Designed executive Tableau dashboards tracking 20+ KPIs, reducing reporting turnaround time by 25% and improving stakeholder visibility.",
        "Automated data quality and validation workflows, reducing manual effort by 40% and accelerating issue resolution cycles.",
        "Partnered with Finance, Risk, and Business stakeholders across 10+ teams, translating analytical findings into actionable recommendations and business solutions."
      ]
    }
  ],
  projects: [
    {
      id: "proj-1",
      title: "Customer Churn Prediction & Decision Intelligence Platform",
      technologies: "Python, Scikit-Learn, XGBoost, LightGBM, Flask",
      bullets: [
        "Built an end-to-end customer churn prediction system on 7,043 customer records, training and evaluating 6 machine learning models including Logistic Regression, Random Forest, XGBoost, and LightGBM with SMOTE-based class balancing, achieving 88% ROC-AUC and improving churn-risk identification by 18%.",
        "Developed an interactive Flask-based decision dashboard featuring EDA, model benchmarking, ROC curves, confusion matrices, and feature importance analysis, reducing model evaluation time by 60% and enabling explainable retention strategy recommendations."
      ]
    },
    {
      id: "proj-2",
      title: "Business Intelligence & Financial Analytics",
      technologies: "SQL, Python, Power BI",
      bullets: [
        "Performed EDA on 100K+ records, uncovering 12 actionable business insights that informed operational and financial decision-making.",
        "Built interactive KPI dashboards adopted across 4 business units, improving KPI visibility and reducing manual reporting effort by 30%.",
        "Automated reconciliation workflows, improving reporting accuracy by 35% and saving 8 hours/week of manual effort."
      ]
    }
  ],
  education: [
    {
      id: "edu-1",
      degree: "B.Tech in Computer Science Engineering",
      school: "Jaypee University of Engineering & Technology",
      dateRange: "2020 – 2024",
      details: "CGPA: 7.7/10"
    }
  ],
  certifications: [
    "Complete Data Science & Machine Learning Bootcamp – Udemy",
    "Databases for Developers (SQL Foundations) – Oracle Dev Gym",
    "Self-Learning: Data Analytics, Machine Learning, Azure Databricks, Power BI"
  ]
};
