// Tlač QR stojanov (cashback stojan aj stojany pre objednávanie zo stola) – jedna strana A6 na stojan.
import QRCode from 'qrcode';

export interface Stand {
  title: string; // veľký nadpis
  badge: string; // napr. "10 % · Demo Bistro" alebo "Stôl 5"
  sub: string; // vysvetlenie
  url: string; // kam vedie QR
}

export async function printStands(docTitle: string, stands: Stand[]) {
  const qrs = await Promise.all(stands.map((s) => QRCode.toDataURL(s.url, { width: 600, margin: 1 })));
  const w = window.open('', '_blank');
  if (!w) return;
  const doc = w.document;
  doc.title = docTitle;
  const style = doc.createElement('style');
  style.textContent = `
    @page { size: A6; margin: 0 }
    body { margin: 0; font-family: system-ui, sans-serif }
    .stand { width: 105mm; height: 148mm; box-sizing: border-box; padding: 9mm; text-align: center; background: #f5a300; color: #3a2700; page-break-after: always; display: flex; flex-direction: column; align-items: center; justify-content: center }
    .brand { font-weight: 900; font-size: 22px; letter-spacing: 2px }
    h1 { font-size: 22px; margin: 5mm 0 2mm; line-height: 1.15 }
    .badge { font-weight: 800; font-size: 18px }
    img { width: 58mm; height: 58mm; background: #fff; padding: 2.5mm; margin: 5mm 0 }
    p { font-size: 12px; margin: 0; line-height: 1.35 }`;
  doc.head.appendChild(style);
  let loaded = 0;
  stands.forEach((s, i) => {
    const box = doc.createElement('div');
    box.className = 'stand';
    const add = (tag: string, cls: string, text: string) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      el.textContent = text; // text, nie HTML – názvy podnikov/stolov sa nemôžu stať kódom
      box.appendChild(el);
    };
    add('div', 'brand', 'SNACKPOT');
    add('h1', '', s.title);
    add('div', 'badge', s.badge);
    const img = doc.createElement('img');
    img.alt = '';
    img.onload = () => { if (++loaded === stands.length) w.print(); };
    img.src = qrs[i];
    box.appendChild(img);
    add('p', '', s.sub);
    doc.body.appendChild(box);
  });
}
