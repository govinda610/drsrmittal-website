// JSON-LD for lessons, quizzes, publications, books, visits.
import { ID, SITE_URL, SITE_NAME, BOOK, LICENSE_URL, PERSON, abs } from './constants';
import { clean, personRef } from './jsonld';
import type { Topic } from './topics';

type J = Record<string, any>;

export interface LessonInput {
  slug: string;
  title: string;
  summary: string;
  lastReviewed: string; // YYYY-MM-DD
  datePublished?: string;
  readingMinutes?: number;
  image?: string;
  chapters?: { name: string; path: string }[];
  references?: string[]; // plain-text citations
  topic?: Topic;
}

const isoMinutes = (m?: number) => (m ? `PT${Math.round(m)}M` : undefined);

/** MedicalWebPage + Article/LearningResource for a lesson overview or chapter page. */
export function lesson(l: LessonInput, pagePath = `/lessons/${l.slug}/`): J {
  const t = l.topic;
  const about = t && clean({
    '@type': 'MedicalCondition',
    name: t.condition,
    alternateName: t.alternateName,
    possibleTreatment: undefined,
    relatedCondition: t.relatedCondition && clean({
      '@type': 'MedicalCondition',
      name: t.relatedCondition.name,
      code: t.relatedCondition.code && {
        '@type': 'MedicalCode', codeValue: t.relatedCondition.code, codingSystem: t.relatedCondition.codingSystem,
      },
    }),
  });
  return clean({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['MedicalWebPage', 'WebPage'],
        '@id': `${abs(pagePath)}#webpage`,
        url: abs(pagePath),
        name: l.title,
        description: l.summary,
        inLanguage: 'en',
        isPartOf: { '@id': ID.website },
        about,
        specialty: 'https://schema.org/Cardiovascular',
        medicalAudience: t?.audience?.map((a) => ({ '@type': 'MedicalAudience', audienceType: a })),
        lastReviewed: l.lastReviewed,
        reviewedBy: personRef(),
        mainEntity: { '@id': `${abs(pagePath)}#article` },
        primaryImageOfPage: l.image ? { '@type': 'ImageObject', url: abs(l.image) } : undefined,
      },
      {
        '@type': ['Article', 'LearningResource'],
        '@id': `${abs(pagePath)}#article`,
        headline: l.title.slice(0, 110),
        description: l.summary,
        author: personRef(),
        publisher: personRef(),
        reviewedBy: personRef(),
        datePublished: l.datePublished || l.lastReviewed,
        dateModified: l.lastReviewed,
        image: l.image ? abs(l.image) : undefined,
        inLanguage: 'en',
        isAccessibleForFree: true,
        license: LICENSE_URL,
        mainEntityOfPage: abs(pagePath),
        learningResourceType: ['lesson', 'interactive resource'],
        educationalLevel: t?.educationalLevel,
        teaches: t?.teaches,
        about: about,
        timeRequired: isoMinutes(l.readingMinutes),
        hasPart: l.chapters?.map((c) => ({ '@type': 'WebPage', name: c.name, url: abs(c.path) })),
        citation: l.references?.slice(0, 50),
      },
    ],
  });
}

/** Optional Course node (Google Course rich results need an Organization provider; we use the site). */
export function course(l: { slug: string; title: string; summary: string }): J {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: l.title,
    description: l.summary,
    url: abs(`/lessons/${l.slug}/`),
    provider: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL + '/' },
    author: personRef(),
    isAccessibleForFree: true,
    inLanguage: 'en',
    license: LICENSE_URL,
  });
}

export interface Mcq { question: string; options: string[]; answerIndex: number; explanation?: string }

/** Quiz (schema.org/Quiz; not a Google rich result, but readable by LLMs and other consumers). */
export function quiz(pagePath: string, name: string, mcqs: Mcq[]): J {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    '@id': `${abs(pagePath)}#quiz`,
    name,
    educationalLevel: 'Postgraduate medical',
    about: { '@type': 'Thing', name: 'Cardiology' },
    author: personRef(),
    isAccessibleForFree: true,
    hasPart: mcqs.map((q) => ({
      '@type': 'Question',
      eduQuestionType: 'Multiple choice',
      name: q.question,
      text: q.question,
      suggestedAnswer: q.options.map((o, i) => i !== q.answerIndex && { '@type': 'Answer', text: o }).filter(Boolean),
      acceptedAnswer: { '@type': 'Answer', text: q.options[q.answerIndex], answerExplanation: q.explanation && { '@type': 'Comment', text: q.explanation } },
    })),
  });
}
