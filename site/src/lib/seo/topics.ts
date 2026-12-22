// Per-lesson SEO metadata that is not in the markdown frontmatter.
// Codes are included ONLY where verified. Right ventricular infarction has no
// unique ICD-10/ICD-10-CM code (ICD10data: coded under inferior-wall STEMI I21.1x).
export interface Topic {
  condition: string;
  alternateName?: string[];
  relatedCondition?: { name: string; code?: string; codingSystem?: string };
  specialty?: string;
  teaches: string[];
  educationalLevel: string;
  audience: string[];
}

export const TOPICS: Record<string, Topic> = {
  'right-ventricular-infarction': {
    condition: 'Right ventricular infarction',
    alternateName: ['RV infarction', 'Right ventricular myocardial infarction'],
    relatedCondition: { name: 'Acute transmural myocardial infarction of inferior wall', code: 'I21.1', codingSystem: 'ICD-10 (WHO)' },
    teaches: [
      'Why a failed right ventricle lowers systemic blood pressure while the lungs stay clear',
      'Recording and interpreting right-sided ECG leads (V4R)',
      'Predicting territory, ECG findings and haemodynamics from the site of coronary occlusion',
      'Matching treatment to the physiological step it acts on',
    ],
    educationalLevel: 'Postgraduate medical (residents, cardiology trainees, cardiologists); advanced undergraduate and nursing',
    audience: ['Clinician', 'MedicalStudent'],
  },
};
