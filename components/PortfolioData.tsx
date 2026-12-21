import type { CaseStudy } from './portfolio/works';
import { jsonLd, structuredData } from '@/lib/portfolio-seo';

export default function PortfolioData({ work }: { work?: CaseStudy }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData(work)) }} />;
}
