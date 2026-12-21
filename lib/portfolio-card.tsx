import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { artist } from '../components/portfolio/profile';
import { tagFor, type CaseStudy } from '../components/portfolio/works';
import { cover } from './portfolio-seo';

export async function socialCard(work?: CaseStudy) {
  // The route selects an approved cover from the public catalogue, never
  // a filesystem path, remote URL or video frame supplied in a request.
  const root = join(process.cwd(), 'public');
  const [logo, still] = await Promise.all([
    readFile(join(root, 'brand/enn-cut.svg')),
    sharp(join(root, work?.image.src ?? cover))
      .resize(work ? 1200 : 920, work ? 460 : 920, { fit: 'cover' })
      .jpeg({ quality: 93 }).toBuffer(),
  ]);
  const source = 'data:image/jpeg;base64,' + still.toString('base64');
  const mark = <img alt="" src={'data:image/svg+xml;base64,' + logo.toString('base64')} width={91} height={36} />;
  const dot = <span style={{ display: 'flex', width: 14, height: 14, margin: '0 0 10px 6px', background: '#5dff8f' }} />;

  const card = new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: '#000', color: '#f2f2ee' }}>
      {work ? <div style={{ display: 'flex', flexDirection: 'column', width: 1200, height: 630 }}>
        <img alt="" src={source} width={1200} height={460} />
        <div style={{ display: 'flex', flexDirection: 'column', width: 1200, height: 170, padding: '20px 46px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', fontSize: 68, lineHeight: 1, letterSpacing: '-3.2px' }}>
              {work.name}{dot}
            </div>
            {mark}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, marginTop: 17, color: '#bdbfbd' }}>
            <span>{tagFor(work)}{work.studies[0].credit.startsWith('Image:') ? ' · ' + work.studies[0].credit : ''}</span>
            <span>{artist.name}</span>
          </div>
        </div>
      </div> : <>
        <img alt="" src={source} width={920} height={920} style={{ position: 'absolute', left: 302, top: -86 }} />
        <div style={{ display: 'flex', flexDirection: 'column', padding: '52px 0 0 56px' }}>
          {mark}
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 117, fontSize: 90, lineHeight: .98, letterSpacing: '-5px' }}>
            <span>Enzo Nicolas</span><div style={{ display: 'flex', alignItems: 'flex-end' }}>Navarro{dot}</div>
          </div>
          <span style={{ marginTop: 28, fontSize: 32, color: '#bdbfbd' }}>Technical Artist at basement.studio</span>
        </div>
      </>}
    </div>,
    { width: 1200, height: 630 },
  );
  const jpeg = await sharp(await card.arrayBuffer()).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg' } });
}
