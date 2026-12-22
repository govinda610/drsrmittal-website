// JSON-LD for publications, books, clinic/visits, FAQ.
import { ID, BOOK, SAME_AS, abs, SITE_URL } from './constants';
import { clean, personRef } from './jsonld';

type J = Record<string, any>;

export interface Publication {
  id: string; // stable site id -> /research/<id>/
  title: string;
  year: string | number;
  journal?: string;
  volume?: string;
  pages?: string;
  doi?: string;
  pmid?: string;
  authors_full?: string;
  abstract?: string;
  oa_url?: string;
  topic_tag?: string;
}

/** ScholarlyArticle for a bibliography entry. Dr. Mittal is always listed as an author. */
export function scholarlyArticle(p: Publication): J {
  const [first, last] = (p.pages || '').split(/[-–]/);
  const authors = (p.authors_full || '').split(';').map((a) => a.trim()).filter(Boolean);
  const isSelf = (a: string) => /^S\.?\s*R?\.?\s*Mittal$|^Sita?\s?ram Mittal$/i.test(a);
  return clean({
    '@context': 'https://schema.org',
    '@type': ['ScholarlyArticle', 'MedicalScholarlyArticle'],
    '@id': abs(`/research/${p.id}/`) + '#article',
    headline: p.title.slice(0, 110),
    name: p.title,
    url: abs(`/research/${p.id}/`),
    datePublished: String(p.year),
    abstract: p.abstract,
    inLanguage: 'en',
    author: authors.length
      ? authors.map((a) => (isSelf(a) ? personRef() : { '@type': 'Person', name: a }))
      : personRef(),
    sameAs: p.doi ? `https://doi.org/${p.doi}` : undefined,
    identifier: [
      p.doi && { '@type': 'PropertyValue', propertyID: 'DOI', value: p.doi },
      p.pmid && { '@type': 'PropertyValue', propertyID: 'PMID', value: p.pmid },
    ].filter(Boolean),
    isPartOf: p.journal && {
      '@type': 'PublicationIssue',
      volumeNumber: p.volume || undefined,
      isPartOf: { '@type': 'Periodical', name: p.journal },
    },
    pagination: p.pages || undefined,
    pageStart: first || undefined,
    pageEnd: last || undefined,
    about: p.topic_tag && p.topic_tag !== 'other' ? { '@type': 'Thing', name: p.topic_tag } : undefined,
    isAccessibleForFree: p.oa_url ? true : undefined,
  });
}

export function book(): J {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'Book',
    '@id': `${SITE_URL}/books/#insights-ecg`,
    name: BOOK.name,
    author: personRef(),
    publisher: { '@type': 'Organization', name: BOOK.publisher },
    datePublished: BOOK.datePublished,
    numberOfPages: BOOK.numberOfPages,
    inLanguage: 'en',
    isbn: BOOK.isbnHardcover,
    workExample: [
      { '@type': 'Book', name: BOOK.name, author: personRef(), bookFormat: 'https://schema.org/Hardcover', isbn: BOOK.isbnHardcover },
      { '@type': 'Book', name: BOOK.name, author: personRef(), bookFormat: 'https://schema.org/EBook', isbn: BOOK.isbnEbook },
      { '@type': 'Book', name: BOOK.name, author: personRef(), bookFormat: 'https://schema.org/Paperback', isbn: BOOK.isbnSoftcover },
    ],
    identifier: { '@type': 'PropertyValue', propertyID: 'DOI', value: BOOK.doi },
    sameAs: [BOOK.url, `https://doi.org/${BOOK.doi}`],
    about: ['Electrocardiography', 'Cardiology'],
    url: abs('/books/'),
  });
}

export interface ClinicInput {
  name: string; // e.g. 'Saket Hospital'
  locality: string; // e.g. 'Jaipur'
  region?: string;
  streetAddress?: string; // only if verified
  telephone?: string; // only if verified
  url?: string;
}

/** Where he consults. Only fields you pass are emitted; never guess an address. */
export function clinic(c: ClinicInput): J {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'Hospital',
    '@id': ID.clinic,
    name: c.name,
    url: c.url || SAME_AS.hospitalPage,
    telephone: c.telephone,
    medicalSpecialty: 'https://schema.org/Cardiovascular',
    address: { '@type': 'PostalAddress', streetAddress: c.streetAddress, addressLocality: c.locality, addressRegion: c.region || 'Rajasthan', addressCountry: 'IN' },
    employee: personRef(),
  });
}

export function faqPage(items: { q: string; a: string }[]): J {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
  };
}

/** CollectionPage for /lessons/ and /research/ listing pages. */
export function collection(name: string, path: string, description: string, items: { name: string; path: string }[]): J {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name, description, url: abs(path),
    isPartOf: { '@id': ID.website },
    mainEntity: { '@type': 'ItemList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(it.path), name: it.name })) },
  });
}
