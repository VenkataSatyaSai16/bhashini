import test from 'node:test';
import assert from 'node:assert/strict';
import { onboardingService, SUPPORTED_ROLES } from '../src/services/onboardingService.js';
import { userPreferenceService } from '../src/services/userPreferenceService.js';
import { intentService } from '../src/services/intentService.js';

test('Drishti Multilingual Onboarding and Semantic Role Understanding Suite', async (t) => {

  await t.test('1. English Role Identification: Maps natural descriptions to supported roles', async () => {
    // Student
    const resStudent = await onboardingService.processIntroduction({
      transcript: "I'm studying engineering at the university.",
      language: 'en'
    });
    assert.equal(resStudent.likelyRole, 'student');
    assert.equal(resStudent.detectedLanguage, 'en');
    assert.equal(resStudent.clarificationNeeded, false);
    assert.equal(resStudent.isPrivilegedRole, false);

    // Merchant / Business owner
    const resMerchant = await onboardingService.processIntroduction({
      transcript: "I run a small business and restaurant nearby.",
      language: 'en'
    });
    assert.equal(resMerchant.likelyRole, 'merchant');
    assert.equal(resMerchant.clarificationNeeded, false);

    // Visitor
    const resVisitor = await onboardingService.processIntroduction({
      transcript: "I'm only here to explore the application and test features.",
      language: 'en'
    });
    assert.equal(resVisitor.likelyRole, 'visitor');
    assert.equal(resVisitor.clarificationNeeded, false);
  });

  await t.test('2. Hindi Role Identification: Identifies Devanagari Hindi and maps role', async () => {
    // Hindi Student
    const resHiStudent = await onboardingService.processIntroduction({
      transcript: "मैं कॉलेज में पढ़ता हूँ और परीक्षा की तैयारी कर रहा हूँ।",
      language: 'en'
    });
    assert.equal(resHiStudent.likelyRole, 'student');
    assert.equal(resHiStudent.detectedLanguage, 'hi');
    assert.equal(resHiStudent.clarificationNeeded, false);
    assert.ok(resHiStudent.responseMessage.includes('विद्यार्थी') || resHiStudent.responseMessage.includes('छात्र'));

    // Hindi Merchant
    const resHiMerchant = await onboardingService.processIntroduction({
      transcript: "मैं एक रेस्टोरेंट चलाता हूँ।",
      language: 'en'
    });
    assert.equal(resHiMerchant.likelyRole, 'merchant');
    assert.equal(resHiMerchant.detectedLanguage, 'hi');
    assert.equal(resHiMerchant.clarificationNeeded, false);
  });

  await t.test('3. Supported Code-Mixed Input: Handles Hinglish and Romanized natural speech', async () => {
    // Hinglish Student
    const resCodeMixed1 = await onboardingService.processIntroduction({
      transcript: "Main college mein padhta hoon.",
      language: 'en'
    });
    assert.equal(resCodeMixed1.likelyRole, 'student');
    assert.equal(resCodeMixed1.detectedLanguage, 'hi');
    assert.equal(resCodeMixed1.clarificationNeeded, false);

    // Hinglish Merchant
    const resCodeMixed2 = await onboardingService.processIntroduction({
      transcript: "Main ek restaurant chalata hoon aur orders manage karta hoon.",
      language: 'en'
    });
    assert.equal(resCodeMixed2.likelyRole, 'merchant');
    assert.equal(resCodeMixed2.detectedLanguage, 'hi');
    assert.equal(resCodeMixed2.clarificationNeeded, false);

    // Hinglish explicit role
    const resCodeMixed3 = await onboardingService.processIntroduction({
      transcript: "Main student hoon.",
      language: 'en'
    });
    assert.equal(resCodeMixed3.likelyRole, 'student');
    assert.equal(resCodeMixed3.detectedLanguage, 'hi');
  });

  await t.test('4. Telugu Role Identification: Identifies Telugu script and Romanized Tenglish', async () => {
    // Telugu script student
    const resTe1 = await onboardingService.processIntroduction({
      transcript: "నేను ఇంజనీరింగ్ చదువుతున్నాను.",
      language: 'en'
    });
    assert.equal(resTe1.likelyRole, 'student');
    assert.equal(resTe1.detectedLanguage, 'te');
    assert.equal(resTe1.clarificationNeeded, false);
    assert.ok(resTe1.responseMessage.includes('విద్యార్థి'));

    // Telugu script merchant
    const resTe2 = await onboardingService.processIntroduction({
      transcript: "నేను ఒక రెస్టారెంట్ నడుపుతున్నాను.",
      language: 'en'
    });
    assert.equal(resTe2.likelyRole, 'merchant');
    assert.equal(resTe2.detectedLanguage, 'te');
    assert.equal(resTe2.clarificationNeeded, false);
  });

  await t.test('5. Variations of Same Role: Maps disparate semantic phrasings to single canonical role', async () => {
    const variations = [
      "I am currently doing my degree",
      "I'm studying computer science",
      "college student in second year",
      "learner pursuing university education"
    ];

    for (const phrase of variations) {
      const res = await onboardingService.processIntroduction({
        transcript: phrase,
        language: 'en'
      });
      assert.equal(res.likelyRole, 'student', `Failed for phrase: "${phrase}"`);
    }
  });

  await t.test('6. Unsupported Occupations: Explains available choices without guessing', async () => {
    const resAstronaut = await onboardingService.processIntroduction({
      transcript: "I am an astronaut exploring space missions.",
      language: 'en'
    });
    assert.equal(resAstronaut.likelyRole, null);
    assert.equal(resAstronaut.clarificationNeeded, true);
    assert.ok(resAstronaut.responseMessage.includes('Customer') && resAstronaut.responseMessage.includes('Student'));

    const resPilotHi = await onboardingService.processIntroduction({
      transcript: "मैं हवाई जहाज का पायलट हूँ।",
      language: 'hi'
    });
    assert.equal(resPilotHi.likelyRole, null);
    assert.equal(resPilotHi.clarificationNeeded, true);
    assert.equal(resPilotHi.detectedLanguage, 'hi');
  });

  await t.test('7. Ambiguous Introductions: Triggers concise clarification question', async () => {
    const resAmbiguous = await onboardingService.processIntroduction({
      transcript: "I work here and also study part-time.",
      language: 'en'
    });
    assert.equal(resAmbiguous.clarificationNeeded, true);
    assert.equal(resAmbiguous.confidence, 'AMBIGUOUS');
    assert.ok(resAmbiguous.clarificationQuestion.length > 5);

    const resVague = await onboardingService.processIntroduction({
      transcript: "I work.",
      language: 'en'
    });
    assert.equal(resVague.clarificationNeeded, true);
  });

  await t.test('8. User Corrections: Seamlessly updates role without repeating previous state', async () => {
    const resCorrection = await onboardingService.processIntroduction({
      transcript: "Actually I am a customer, not a student.",
      language: 'en',
      currentRole: 'student'
    });
    assert.equal(resCorrection.likelyRole, 'customer');
    assert.equal(resCorrection.clarificationNeeded, false);
    assert.ok(resCorrection.responseMessage.includes('Customer'));
  });

  await t.test('9. Switching Preferred Language: Recognizes language switch requests', async () => {
    const resTeSwitch = await onboardingService.processIntroduction({
      transcript: "తెలుగులో మాట్లాడండి",
      language: 'en'
    });
    assert.equal(resTeSwitch.detectedLanguage, 'te');
    assert.ok(resTeSwitch.responseMessage.includes('తెలుగు'));

    const resHiSwitch = await onboardingService.processIntroduction({
      transcript: "Hindi mein baat karo",
      language: 'en'
    });
    assert.equal(resHiSwitch.detectedLanguage, 'hi');
    assert.ok(resHiSwitch.responseMessage.includes('हिंदी'));
  });

  await t.test('10. Returning User Persistence: Language and role saved and restored via preferences', async () => {
    const testUserId = `test_returning_${Date.now()}`;
    await onboardingService.processIntroduction({
      transcript: "I run a small bakery and restaurant.",
      language: 'en',
      userId: testUserId
    });

    const stored = await userPreferenceService.getPreferences(testUserId);
    assert.ok(stored, "Preference record should exist");
    assert.equal(stored.preferences.onboardingRole, 'merchant');
    assert.equal(stored.preferences.preferredLanguage, 'en');

    // Clean up
    await userPreferenceService.deletePreferences(testUserId);
  });

  await t.test('11. Non-Core Languages / ASR Fallback: Semantic understanding preserved', async () => {
    const resSpanish = await onboardingService.processIntroduction({
      transcript: "Soy estudiante en la universidad.",
      language: 'en'
    });
    assert.equal(resSpanish.likelyRole, 'student');
    assert.equal(resSpanish.detectedLanguage, 'es');
    assert.equal(resSpanish.clarificationNeeded, false);
  });

  await t.test('12. Privileged Role Restrictions: Spoken staff claim never grants authorization', async () => {
    const resStaff = await onboardingService.processIntroduction({
      transcript: "I work here as a staff member and waiter.",
      language: 'en'
    });
    assert.equal(resStaff.likelyRole, 'staff');
    assert.equal(resStaff.isPrivilegedRole, true);
    assert.equal(resStaff.requiresAuthorization, true);
    // Verified message warns that administrative privileges require credentials
    assert.ok(resStaff.responseMessage.includes('authenticated') || resStaff.responseMessage.includes('credentials'));
  });

  await t.test('13. Regression Check: Existing wake phrase and camera commands remain functional', async () => {
    const cameraIntent = intentService.parseIntent('open camera', 'en');
    assert.equal(cameraIntent.intent, 'OPEN_CAMERA');

    const wakeAckIntent = intentService.parseIntent('hello drishti', 'en');
    assert.equal(wakeAckIntent.intent, 'WAKE_WORD_ACK');

    const navIntent = intentService.parseIntent('go to settings', 'en');
    assert.equal(navIntent.intent, 'NAVIGATE');
    assert.equal(navIntent.target, 'settings');
  });

  await t.test('14. Disability Detection & Follow-up Inquiry: Prompts when missing, detects when present', async () => {
    // A: Introduction without disability mentions -> triggers needsDisabilityCheck = true
    const resNoDisability = await onboardingService.processIntroduction({
      transcript: "I am studying computer science.",
      language: 'en'
    });
    assert.equal(resNoDisability.needsDisabilityCheck, true);
    assert.equal(resNoDisability.disabilityDetected, null);
    assert.ok(resNoDisability.disabilityQuestion.includes('disability'));

    // B: Introduction with explicit visual disability -> disabilityDetected = 'visual'
    const resWithVisual = await onboardingService.processIntroduction({
      transcript: "I am blind and I work at a research college.",
      language: 'en'
    });
    assert.equal(resWithVisual.needsDisabilityCheck, false);
    assert.equal(resWithVisual.disabilityDetected, 'visual');

    // C: Disability answer "None / No disability" -> detectDisability returns 'none'
    const noneDetected = onboardingService.detectDisability("No disability, I don't have any");
    assert.equal(noneDetected, 'none');

    // D: Disability answer "Senior" -> detectDisability returns 'ageing'
    const seniorDetected = onboardingService.detectDisability("I am an elderly senior citizen");
    assert.equal(seniorDetected, 'ageing');
  });

});

