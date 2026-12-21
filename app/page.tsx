import Portfolio from '@/components/Portfolio';
import PortfolioData from '@/components/PortfolioData';
import { pageMetadata } from '@/lib/portfolio-seo';

export const metadata = pageMetadata();

export default function Page() {
  return <>
    <PortfolioData />
    <Portfolio />
  </>;
}
