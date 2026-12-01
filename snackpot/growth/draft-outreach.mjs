#!/usr/bin/env node
// Snackpot Outreach Drafter
// Z leadov (výstup find-leads.mjs) pripraví personalizované KONCEPTY oslovení
// pre majiteľov prevádzok. Nič neodosiela – každý koncept skontroluje človek
// a pošle ho cez vhodný kanál (osobne, telefonicky, kontaktný formulár).
//
// Použitie:
//   node draft-outreach.mjs leads/bratislava.json --top 20
//
// S premennou ANTHROPIC_API_KEY (alebo po `ant auth login`) píše texty Claude
// na mieru každej prevádzke. Bez nej použije šablónu.

import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';

// Upravte podľa reality – tieto údaje sa dostanú do textov.
const OFFER = {
  product: 'Snackpot',
  pitch: 'aplikácia, v ktorej hostia dostávajú malý cashback za overenú návštevu (foto jedla + QR z e-Kasa bločku)',
  partnerBenefit: 'noví hostia z okolia, ktorí sa vracajú; platíte len za overenú návštevu, žiadny mesačný paušál v pilotnej fáze',
  pilot: 'bezplatný 3-mesačný pilot',
  sender: '[Vaše meno], Snackpot',
  contact: '[telefón / e-mail]'
};

function parseArgs(argv) {
  const file = argv[2];
  const i = argv.indexOf('--top');
  return { file, top: i > -1 ? Number(argv[i + 1]) || 20 : 20 };
}

function templateDraft(lead) {
  const subject = `${lead.name} + ${OFFER.product}: ${OFFER.pilot}`;
  const body = `Dobrý deň,

volám sa ${OFFER.sender.split(',')[0]} a spúšťame ${OFFER.product} – ${OFFER.pitch}.

${lead.name} by k nám dobre zapadol${lead.cuisine ? ` (${lead.cuisine.replace(/;/g, ', ')})` : ''}. Pre vás to znamená: ${OFFER.partnerBenefit}.

Ponúkame ${OFFER.pilot}. Môžem sa zastaviť na 10 minút a ukázať, ako to funguje?

S pozdravom
${OFFER.sender}
${OFFER.contact}`;
  return { subject, body };
}

async function claudeDraft(client, lead) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: { subject: { type: 'string' }, body: { type: 'string' } },
          required: ['subject', 'body'],
          additionalProperties: false
        }
      }
    },
    system:
      'Píšeš krátke, ľudské a úprimné oslovenia majiteľov gastro prevádzok po slovensky (ak je prevádzka v Rakúsku/Nemecku, po nemecky). ' +
      'Max 120 slov. Žiadne vymyslené čísla, recenzie ani tvrdenia o prevádzke, ktoré nie sú v dodaných údajoch. ' +
      'Jedna jasná výzva na akciu: krátke stretnutie. Hranaté zátvorky [ ] v podpise ponechaj tak, ako sú.',
    messages: [{
      role: 'user',
      content: `Ponuka: ${JSON.stringify(OFFER)}\n\nPrevádzka: ${JSON.stringify({
        name: lead.name, type: lead.type, cuisine: lead.cuisine, address: lead.address, opening_hours: lead.opening_hours
      })}`
    }]
  });
  if (response.stop_reason === 'refusal') throw new Error('model odmietol požiadavku');
  const text = response.content.find((b) => b.type === 'text');
  return JSON.parse(text.text);
}

async function main() {
  const { file, top } = parseArgs(process.argv);
  if (!file) {
    console.error('Použitie: node draft-outreach.mjs leads/<mesto>.json [--top N]');
    process.exit(1);
  }
  const leads = JSON.parse(fs.readFileSync(file, 'utf8')).filter((l) => l.status === 'new').slice(0, top);
  const useClaude = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  const client = useClaude ? new Anthropic() : null;
  console.log(useClaude ? '✍️  Píšem personalizované koncepty cez Claude…' : '✍️  Bez API kľúča – použijem šablónu.');

  const drafts = [];
  for (const lead of leads) {
    let draft;
    try {
      draft = client ? await claudeDraft(client, lead) : templateDraft(lead);
    } catch (err) {
      console.warn(`  ⚠️  ${lead.name}: ${err.message} – použijem šablónu`);
      draft = templateDraft(lead);
    }
    drafts.push({ ...lead, ...draft });
    console.log(`  ✓ ${lead.name}`);
  }

  const out = file.replace(/\.json$/, '') + '.drafts.md';
  const md = drafts.map((d) =>
    `## ${d.name}  (skóre ${d.score})\n` +
    `- Adresa: ${d.address || '–'}\n- Web: ${d.website || '–'}\n- Telefón: ${d.phone || '–'}\n` +
    `- Odporúčaný kanál: ${d.phone ? 'telefonát / osobná návšteva' : d.website ? 'kontaktný formulár na webe' : 'osobná návšteva'}\n\n` +
    `**Predmet:** ${d.subject}\n\n${d.body}\n\n---\n`
  ).join('\n');
  fs.writeFileSync(out, `# Koncepty oslovení – skontrolujte pred odoslaním\n\n${md}`);
  console.log(`✅ ${drafts.length} konceptov uložených do ${path.relative(process.cwd(), out)}`);
}

main().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
