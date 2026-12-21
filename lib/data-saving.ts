// There is no reliable proxy for this preference in the device size or
// connection speed. In browsers without either signal, keep autoplay.
function connection() {
  return (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
}

const query = '(prefers-reduced-data: reduce)';

export function isDataSaving() {
  return connection()?.saveData === true || matchMedia(query).matches;
}

export function watchDataSaving(onChange: () => void) {
  const media = matchMedia(query);
  const network = connection();
  let previous = isDataSaving();
  function update() {
    const saving = isDataSaving();
    if (saving === previous) return;
    previous = saving;
    onChange();
  }
  media.addEventListener('change', update);
  network?.addEventListener?.('change', update);
  return () => {
    media.removeEventListener('change', update);
    network?.removeEventListener?.('change', update);
  };
}
