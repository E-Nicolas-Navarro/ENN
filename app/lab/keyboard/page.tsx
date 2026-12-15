import { ArrowUpRight } from 'lucide-react';
import KeyboardStudy from '@/components/KeyboardStudy';
import Link from 'next/link';
import styles from './preview.module.css';

export const metadata = { title: 'ENN — Keyboard cinematic study' };

export default function KeyboardPage() {
  return (
    <main className={styles.page} lang="es">
      <header className={styles.header}>
        <Link href="/" aria-label="Volver al portfolio ENN">ENN / LAB</Link>
        <span>01 — Keyboard study</span>
      </header>
      <KeyboardStudy />
      <footer className={styles.footer}>
        <div><h1>En los detalles.</h1><p>Teclado QWERTY real: filas escalonadas, teclas estabilizadas e interacción.</p></div>
        <div className={styles.note}>Prototipo 3D · Sin DOF por ahora<br /><a href="/studies/keyboard-cinematic.png" target="_blank" rel="noreferrer">Comparar con el render de referencia <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a></div>
      </footer>
    </main>
  );
}
