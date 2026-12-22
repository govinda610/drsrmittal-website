// JSON-LD builders. Each returns a plain object; SeoHead serialises them.
import { ID, SITE_URL, SITE_NAME, PERSON, SAME_AS, BOOK, LICENSE_URL, abs } from './constants';

type J = Record<string, any>;

/** Drop empty strings/arrays/null/undefined recursively so placeholders never leak. */
export function clean<T>(v: T): T {
  if (Array.isArray(v)) return v.map(clean).filter((x) => x !== undefined && x !== '' && x !== null) as any;
  if (v && typeof v === 'object') {
    const out: J = {};
    for (const [k, val] of Object.entries(v as J)) {
      const c = clean(val);
      const empty = c === undefined || c === null || c === '' || (Array.isArray(c) && c.length === 0);
      if (!empty) out[k] = c;
    }
    return out as T;
  }
  return v;
}

export const personRef = () => ({ '@id': ID.person });

export function sameAsList(): string[] {
  return Object.values(SAME_AS).filter(Boolean);
}

export function person(): J {
  const orcid = SAME_AS.orcid;
  return clean({
    '@context': 'https://schema.org',
    '@type': ['Person', 'Physician'],
    '@id': ID.person,
    name: PERSON.name,
    givenName: PERSON.givenName,
    familyName: PERSON.familyName,
    honorificPrefix: PERSON.honorificPrefix,
    honorificSuffix: PERSON.honorificSuffix,
    alternateName: PERSON.alternateName,
    jobTitle: PERSON.jobTitle,
    description: PERSON.description,
    image: abs(PERSON.image),
    url: abs('/about/'),
    medicalSpecialty: 'https://schema.org/Cardiovascular',
    knowsAbout: PERSON.knowsAbout,
    nationality: { '@type': 'Country', name: 'India' },
    alumniOf: [{ '@type': 'CollegeOrUniversity', name: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh' }],
    hasCredential: [
      cred('MBBS'), cred('MD'), cred('DM Cardiology (PGIMER Chandigarh, 1979)'),
      cred('Fellow of the National Academy of Medical Sciences (FAMS), 2002'),
    ],
    award: [
      'Dr. B.C. Roy National Award, 2005 (presented 1 July 2008 by the President of India)',
      'Gen. Amir Chand Oration, National Academy of Medical Sciences, 2008-09',
    ],
    identifier: orcid ? { '@type': 'PropertyValue', propertyID: 'ORCID', value: orcid.replace('https://orcid.org/', '') } : undefined,
    sameAs: sameAsList(),
    subjectOf: { '@type': 'Book', '@id': `${SITE_URL}/books/#insights-ecg` },
  });
}
const cred = (name: string) => ({ '@type': 'EducationalOccupationalCredential', credentialCategory: 'degree', name });

export function website(opts: { searchPath?: string } = {}): J {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': ID.website,
    url: SITE_URL + '/',
    name: SITE_NAME,
    inLanguage: 'en',
    publisher: personRef(),
    creator: personRef(),
    license: LICENSE_URL,
    // Only emit SearchAction if the site really has a search page: pass searchPath e.g. '/search/?q={q}'
    potentialAction: opts.searchPath
      ? { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: abs(opts.searchPath).replace('{q}', '{search_term_string}') }, 'query-input': 'required name=search_term_string' }
      : undefined,
  });
}

export function breadcrumbs(items: { name: string; path: string }[]): J {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function imageObject(o: { path: string; caption?: string; creditText?: string; license?: string; width?: number; height?: number }): J {
  return clean({
    '@type': 'ImageObject',
    contentUrl: abs(o.path),
    url: abs(o.path),
    caption: o.caption,
    creditText: o.creditText,
    creator: o.creditText ? undefined : personRef(),
    license: o.license,
    acquireLicensePage: o.license ? abs('/about/#reuse') : undefined,
    width: o.width,
    height: o.height,
  });
}
