// Google Scholar inclusion meta tags (highwire "citation_*"). Scholar wants them in <head>,
// one citation_author tag per author, dates as YYYY/MM/DD, and the full text or abstract visible on the page.
import { abs } from './constants';

export interface ScholarInput {
  title: string;
  authors: string[]; // "Mittal, S.R." or "S.R. Mittal"; one entry per author
  date: string; // YYYY, YYYY-MM or YYYY-MM-DD
  journal?: string; // for bibliography entries
  publisher?: string; // for site-published lessons
  volume?: string;
  pages?: string;
  doi?: string;
  pmid?: string;
  pdfPath?: string; // only if a PDF really exists
  abstractPath?: string; // landing page
  keywords?: string[];
  language?: string;
}

const scholarDate = (d: string) => {
  const [y, m = '01', day = '01'] = d.split('-');
  return `${y}/${m}/${day}`;
};

export function scholarMeta(s: ScholarInput): Array<[string, string]> {
  const [first, last] = (s.pages || '').split(/[-–]/);
  const rows: Array<[string, string | undefined]> = [
    ['citation_title', s.title],
    ...s.authors.map((a): [string, string] => ['citation_author', a]),
    ['citation_publication_date', scholarDate(s.date)],
    ['citation_journal_title', s.journal],
    ['citation_publisher', s.publisher],
    ['citation_volume', s.volume],
    ['citation_firstpage', first?.trim()],
    ['citation_lastpage', last?.trim()],
    ['citation_doi', s.doi],
    ['citation_pmid', s.pmid],
    ['citation_abstract_html_url', s.abstractPath && abs(s.abstractPath)],
    ['citation_pdf_url', s.pdfPath && abs(s.pdfPath)],
    ['citation_keywords', s.keywords?.join('; ')],
    ['citation_language', s.language || 'en'],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}
