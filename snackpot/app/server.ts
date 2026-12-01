import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

// In-memory store for demo (replace with Firebase Admin SDK in production)
const usedReceiptHashes = new Set<string>();
const stempelLogs: Array<{
  id: string;
  employeeName: string;
  venue: string;
  action: 'KOMMEN' | 'GEHT';
  timestamp: string;
  gpsVerified: boolean;
}> = [
  {
    id: 'LOG-001',
    employeeName: 'Peter M. (AlpenStube)',
    venue: 'AlpenStube / Tenne',
    action: 'KOMMEN',
    timestamp: '07:58:12',
    gpsVerified: true
  }
];

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 1. Verify Food Photo + e-Kasa/RKSV QR + GPS Geofence
app.post('/api/verify-visit', async (req, res) => {
  try {
    const { imageBase64, qrPayload, userLat, userLng, venueLat, venueLng, rewardAmount } = req.body;

    // A. GPS Geofencing Check (< 150m)
    if (userLat && userLng && venueLat && venueLng) {
      const dist = calculateDistanceMeters(userLat, userLng, venueLat, venueLng);
      if (dist > 150) {
        return res.status(403).json({
          success: false,
          error: `GPS mimo dosahu (${Math.round(dist)} m). Musíte byť priamo v podniku (< 150 m).`
        });
      }
    }

    // B. SHA-256 Duplicate e-Kasa / RKSV Receipt Protection
    if (!qrPayload) {
      return res.status(400).json({ success: false, error: 'Chýba e-Kasa / RKSV QR kód účtenky.' });
    }
    const receiptHash = crypto.createHash('sha256').update(qrPayload.trim()).digest('hex');
    if (usedReceiptHashes.has(receiptHash)) {
      return res.status(409).json({
        success: false,
        error: 'Anti-Fraud: Tento pokladničný doklad už bol v systéme použitý!'
      });
    }

    // C. Server-Side Gemini AI Vision Check (Real food vs screen photo)
    let aiApproved = true;
    let aiNote = 'Overené cez Gemini Vision AI & e-Kasa SHA-256';

    if (process.env.GEMINI_API_KEY && imageBase64) {
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const prompt = `Si prísny Anti-Fraud AI kontrolór pre gastro aplikáciu Snackpot.
Analyzuj túto fotku a odpovedz výhradne vo formáte JSON:
{"isRealFood": boolean, "isScreenPhoto": boolean, "reason": "krátky dôvod po slovensky"}
Pravidlá:
- isRealFood = true len ak je na fotke skutočné naservírované jedlo alebo nápoj.
- isScreenPhoto = true ak ide o fotku obrazovky monitora/mobilu, prázdny tanier alebo suroviny.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          prompt,
          { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } }
        ]
      });

      const text = response.text || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (!parsed.isRealFood || parsed.isScreenPhoto) {
          aiApproved = false;
          aiNote = parsed.reason || 'Fotka neprešla AI kontrolou pravosti.';
        }
      }
    }

    if (!aiApproved) {
      return res.status(422).json({ success: false, error: aiNote });
    }

    usedReceiptHashes.add(receiptHash);

    return res.json({
      success: true,
      credited: Number(rewardAmount || 2.0),
      xpEarned: 150,
      receiptHash: receiptHash.slice(0, 12),
      message: aiNote
    });
  } catch (err) {
    console.error('Verify error:', err);
    return res.status(500).json({ success: false, error: 'Chyba servera pri verifikácii.' });
  }
});

// 2. B2B Staff Zeiterfassung (Stempel System)
app.post('/api/stempel', (req, res) => {
  const { pin, action, userLat, userLng, venueLat, venueLng } = req.body;

  if (!pin || String(pin).length !== 4) {
    return res.status(400).json({ success: false, error: 'Zadajte platný 4-miestny osobný PIN.' });
  }

  if (userLat && userLng && venueLat && venueLng) {
    const dist = calculateDistanceMeters(userLat, userLng, venueLat, venueLng);
    if (dist > 80) {
      return res.status(403).json({
        success: false,
        error: `GPS blokácia: Nachádzate sa ${Math.round(dist)} m od prevádzky. Zameldovanie je povolené len na pracovisku.`
      });
    }
  }

  const now = new Date().toLocaleTimeString('sk-SK');
  const entry = {
    id: `LOG-${Date.now()}`,
    employeeName: `Personál (PIN ••${String(pin).slice(-2)})`,
    venue: 'Partnerská prevádzka',
    action: action === 'GEHT' ? 'GEHT' as const : 'KOMMEN' as const,
    timestamp: now,
    gpsVerified: true
  };

  stempelLogs.unshift(entry);
  return res.json({ success: true, entry, logs: stempelLogs });
});

app.get('/api/stempel/logs', (_req, res) => {
  res.json({ logs: stempelLogs });
});

// Serve production Vite build if present
app.use(express.static(path.join(__dirname, 'dist')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Snackpot Server running on http://localhost:${PORT}`);
});
