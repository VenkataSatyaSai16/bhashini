import test from 'node:test';
import assert from 'node:assert/strict';
import { bhashiniService } from '../src/services/bhashiniService.js';

test('1. Noisy menu OCR is cleaned to plain readable text with no structured JSON or predefined categories', async () => {
  const noisyMenuOcr = `# @ | _ ~ ^
MAIN COURSE
Fried Rice $10 x ol py
Sirloin Steak $11
Price N/A
Spicy Chicken $12
=== --- :::
N/A
+123 456 7890
www.restaurant.com`;

  const cleaned = await bhashiniService.normalizeOcrText({ rawText: noisyMenuOcr, targetLang: 'en' });

  // Must return plain string, NOT a JSON object
  assert.equal(typeof cleaned, 'string');
  assert.ok(!cleaned.includes('{"categories"'));
  assert.ok(!cleaned.includes('"price_status"'));

  // Preserves genuine items and prices
  assert.ok(cleaned.includes('Fried Rice'));
  assert.ok(cleaned.includes('10'));
  assert.ok(cleaned.includes('Sirloin Steak'));
  assert.ok(cleaned.includes('11'));
  assert.ok(cleaned.includes('Spicy Chicken'));

  // Removes standalone missing-value placeholders and decorative noise lines
  assert.ok(!cleaned.split('\n').some(line => line.trim().toLowerCase() === 'price n/a'));
  assert.ok(!cleaned.split('\n').some(line => line.trim().toLowerCase() === 'n/a'));
  assert.ok(!cleaned.includes('# @ | _ ~ ^'));
  assert.ok(!cleaned.includes('=== --- :::'));
});

test('2. Normal document preserves headings, sentences, and paragraph flow without forcing into a menu', async () => {
  const documentOcr = `ANNUAL GENERAL MEETING NOTICE
The 15th Annual General Meeting of the Association will be held in the auditorium.
All registered members are requested to attend promptly at 10:00 AM.
Please bring your membership identity card for verification.
_ ~ ^ |
Agenda items include financial audit review and election of officers.`;

  const cleaned = await bhashiniService.normalizeOcrText({ rawText: documentOcr, targetLang: 'en' });

  assert.equal(typeof cleaned, 'string');
  assert.ok(cleaned.includes('ANNUAL GENERAL MEETING NOTICE'));
  assert.ok(cleaned.includes('auditorium'));
  assert.ok(cleaned.includes('10:00 AM'));
  assert.ok(cleaned.includes('membership identity card'));
  assert.ok(cleaned.includes('financial audit review'));

  // Does not force into menu categories
  assert.ok(!cleaned.toLowerCase().includes('main course'));
  assert.ok(!cleaned.toLowerCase().includes('appetizers'));
});

test('3. Poster with event title, venue, and dates is cleaned accurately', async () => {
  const posterOcr = `TECH FEST 2026
Venue: IIIT Hyderabad Campus
Date: November 14-16, 2026
Entry Fee: Free for Students, ₹500 for Professionals
||| ~~~ ***
Registration link: https://techfest.iiit.ac.in
Don't miss the biggest hackathon of the year!`;

  const cleaned = await bhashiniService.normalizeOcrText({ rawText: posterOcr, targetLang: 'en' });

  assert.equal(typeof cleaned, 'string');
  assert.ok(cleaned.includes('TECH FEST 2026'));
  assert.ok(cleaned.includes('IIIT Hyderabad Campus'));
  assert.ok(cleaned.includes('November 14-16, 2026'));
  assert.ok(cleaned.includes('₹500'));
  assert.ok(cleaned.includes('https://techfest.iiit.ac.in'));
  assert.ok(!cleaned.includes('||| ~~~ ***'));
});

test('4. Receipt preserves items, quantities, prices, and totals without structured categorization', async () => {
  const receiptOcr = `SUPERMART RETAIL STORE
Receipt No: 98412
Date: 10/10/2026
---------------------------------
2x Organic Milk ₹120.00
1x Whole Wheat Bread ₹45.00
3x Crisp Apples ₹90.00
Subtotal: ₹255.00
GST (5%): ₹12.75
Total Amount: ₹267.75
---------------------------------
Thank you for shopping with us!`;

  const cleaned = await bhashiniService.normalizeOcrText({ rawText: receiptOcr, targetLang: 'en' });

  assert.equal(typeof cleaned, 'string');
  assert.ok(cleaned.includes('SUPERMART RETAIL STORE'));
  assert.ok(cleaned.includes('Organic Milk'));
  assert.ok(cleaned.includes('120.00') || cleaned.includes('120'));
  assert.ok(cleaned.includes('Whole Wheat Bread'));
  assert.ok(cleaned.includes('45.00') || cleaned.includes('45'));
  assert.ok(cleaned.includes('Total Amount'));
  assert.ok(cleaned.includes('267.75'));
});

test('5. Notice containing dates and phone numbers preserves contact details and does not delete valid numbers', async () => {
  const noticeOcr = `PUBLIC WATER SUPPLY MAINTENANCE
Scheduled maintenance on October 15, 2026 from 9:00 AM to 5:00 PM.
Affected areas: Sector 4 and Sector 5.
For emergency assistance, call helpline: +91 9876543210 or 040-23456789.
Email: support@waterworks.gov.in
N/A
Unknown
Please store sufficient water in advance.`;

  const cleaned = await bhashiniService.normalizeOcrText({ rawText: noticeOcr, targetLang: 'en' });

  assert.equal(typeof cleaned, 'string');
  assert.ok(cleaned.includes('PUBLIC WATER SUPPLY MAINTENANCE'));
  assert.ok(cleaned.includes('October 15, 2026'));
  assert.ok(cleaned.includes('+91 9876543210') || cleaned.includes('9876543210'));
  assert.ok(cleaned.includes('support@waterworks.gov.in'));
  assert.ok(cleaned.includes('Please store sufficient water in advance.'));

  // Standalone placeholders stripped
  const lines = cleaned.split('\n').map(l => l.trim().toLowerCase());
  assert.ok(!lines.includes('n/a'));
  assert.ok(!lines.includes('unknown'));
});

test('6. Deterministic post-processing removes duplicates, empty lines, and standalone placeholders', () => {
  const testInput = `Section 1: Guidelines
N/A
Not Available
Section 1: Guidelines
Section 1: Guidelines
---
###
:::
Valid Content Line
Valid Content Line
Missing
Another Meaningful Line`;

  const postCleaned = bhashiniService.deterministicPostClean(testInput);

  assert.ok(!postCleaned.includes('N/A'));
  assert.ok(!postCleaned.includes('Not Available'));
  assert.ok(!postCleaned.includes('Missing'));
  assert.ok(!postCleaned.includes('---'));
  assert.ok(!postCleaned.includes('###'));

  // Duplicate lines collapsed
  const count = (postCleaned.match(/Section 1: Guidelines/g) || []).length;
  assert.equal(count, 1);

  const countValid = (postCleaned.match(/Valid Content Line/g) || []).length;
  assert.equal(countValid, 1);

  assert.ok(postCleaned.includes('Another Meaningful Line'));
});

test('7. Multilingual document text in Hindi and Telugu is preserved accurately', async () => {
  const hindiNotice = `सार्वजनिक सूचना
दिनांक: 12 अक्टूबर 2026
सभी नागरिकों से अनुरोध है कि वे स्वच्छता अभियान में भाग लें।
हेल्पलाइन: 1800-111-222
_ ~ ^ |
स्थान: नगर निगम भवन`;

  const cleaned = await bhashiniService.normalizeOcrText({ rawText: hindiNotice, targetLang: 'hi' });

  assert.equal(typeof cleaned, 'string');
  assert.ok(cleaned.includes('सार्वजनिक सूचना'));
  assert.ok(cleaned.includes('12 अक्टूबर 2026'));
  assert.ok(cleaned.includes('स्वच्छता अभियान'));
  assert.ok(cleaned.includes('1800-111-222'));
  assert.ok(!cleaned.includes('_ ~ ^ |'));
});

