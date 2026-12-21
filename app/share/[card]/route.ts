import { works } from '@/components/portfolio/works';
import { socialCard } from '@/lib/portfolio-card';

// Render once at build time. Social crawlers get a JPEG without running
// WebGL, loading web fonts or following a preview deployment's asset URL.
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ card: 'portfolio.jpg' }, ...works.map(work => ({ card: work.slug + '.jpg' }))];
}

export async function GET(_request: Request, { params }: { params: Promise<{ card: string }> }) {
  const { card } = await params;
  const work = works.find(project => card === project.slug + '.jpg');
  if (!work && card !== 'portfolio.jpg') return new Response(null, { status: 404 });
  return socialCard(work);
}
