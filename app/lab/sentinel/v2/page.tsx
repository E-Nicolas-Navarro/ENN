import { ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import styles from './grey.module.css';
export const metadata={title:'ENN / Sentinel V2 — Volumen y estructura'};
export default function GreyStudy(){return <main className={styles.page} lang="es">
 <header><Link href="/lab/sentinel"><ArrowLeft aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /> Estudio anterior</Link><span>ENN / SENTINEL V2</span></header>
 <h1>Primero, la forma.</h1><p>Estudio gris de cabeza y cuello. Sin tela, desgaste ni materiales finales. Estas vistas son renders estáticos del modelo editable.</p>
 <section className={styles.views} aria-label="Tres vistas del nuevo modelo">
  {[['three-quarter','01 / Tres cuartos'],['front','02 / Frente'],['profile','03 / Perfil']].map(([file,label],index)=><figure key={file}><Image src={`/studies/sentinel/v2/sentinel-v2-${file}.png`} width={900} height={1100} alt={label+' del busto robótico gris con cráneo curvo, ópticas embutidas y cuello articulado'} preload={index===0} unoptimized/><figcaption>{label}</figcaption></figure>)}
 </section>
 <p>Cambios: carcasa curva y segmentada, ópticas orientadas a la superficie, mandíbula estrecha y cuello más compacto. La maqueta anterior se conserva.</p>
 </main>;}
