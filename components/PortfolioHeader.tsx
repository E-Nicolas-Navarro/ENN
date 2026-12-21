import { ArrowUpRight } from 'lucide-react';
import AnimatedLogo from './AnimatedLogo';
import { artist } from './portfolio/profile';

export default function PortfolioHeader({ standalone = false }: { standalone?: boolean }) {
  const root = standalone ? '/' : '';
  return <header className="header">
    <a href={root || '#'} aria-label={`${artist.initials} — ${artist.name}`} className="brand"><AnimatedLogo /></a>
    <nav aria-label="Main navigation">
      <a href={root + '#work'}>Selected work</a>
      <a href={root + '#about'}>About</a>
    </nav>
    <a className="contact-link" href={root + '#contact'}>
      Get in touch<span aria-hidden="true"><ArrowUpRight size="1em" strokeWidth={1.75} style={{ verticalAlign: '-0.12em' }} /></span>
    </a>
  </header>;
}
