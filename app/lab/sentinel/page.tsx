import Image from 'next/image';
import Link from 'next/link';
import ClothPrototype from '@/components/ClothPrototype';
import styles from './study.module.css';
export const metadata={title:'ENN / Sentinel — Modelado y tela'};
export default function SentinelStudy(){return <main lang="es" className={styles.page}>
 <header><Link href="/">ENN / LAB</Link><span>SENTINEL — ESTUDIO 01</span></header>
 <div className={styles.grid}><section className={styles.portrait}><h1>01 / Busto — primera maqueta Blender</h1><Image src="/studies/sentinel/sentinel-lookdev.png" width={1000} height={1200} alt="Primera maqueta de busto robótico con tres ópticas y capucha de tela" preload unoptimized/><p>Render estático de construcción y materiales. Todavía no alcanza el nivel de acabado de la referencia.</p></section><ClothPrototype/></div>
 </main>;}
