import { env } from '../config/env.js';
import { BLOOD_GROUPS, COMPONENT_LABELS, getCompatibilitySummary } from '../utils/bloodCompatibility.js';

const AI_SAFETY_DISCLAIMER =
  'Advisory Notice: This AI assistant helps format and review blood request details and platform workflow only. It does NOT provide medical advice, diagnose conditions, determine donor medical eligibility, or replace clinical judgment by a physician or licensed blood bank.';

const REQUIRED_FIELDS = [
  { key: 'patientName', label: 'Patient Name / Case Label' },
  { key: 'bloodGroup', label: 'Required Blood Group (e.g., A+, O-)' },
  { key: 'componentType', label: 'Blood Component (RBC, Whole Blood, Plasma, or Platelets)' },
  { key: 'unitsRequired', label: 'Number of Units Needed' },
  { key: 'hospitalName', label: 'Hospital Name' },
  { key: 'hospitalAddress', label: 'Hospital Street Address / Wing' },
  { key: 'city', label: 'City' },
  { key: 'requiredByDate', label: 'Required By Date' },
  { key: 'contactName', label: 'Coordinator Contact Name' },
  { key: 'contactPhone', label: 'Coordinator Phone Number' },
];

/**
 * Deterministic rule-based draft completeness & non-medical urgency classifier
 * for human review. Works completely offline without external API keys.
 */
export function analyzeRequestDraftRuleBased(draft = {}) {
  const missingFields = [];
  const warnings = [];

  for (const field of REQUIRED_FIELDS) {
    const val = draft[field.key];
    if (val === undefined || val === null || String(val).trim() === '') {
      missingFields.push(field.label);
    }
  }

  if (draft.bloodGroup && !BLOOD_GROUPS.includes(draft.bloodGroup)) {
    warnings.push(`"${draft.bloodGroup}" is not a standard ABO/Rh blood group.`);
  }

  if (draft.unitsRequired !== undefined && Number(draft.unitsRequired) > 6) {
    warnings.push(
      'Large unit request (>6 units): verify hospital blood bank stock and split coordination instructions clearly.'
    );
  }

  // Classify suggested urgency for human review based on timeline and contextual keywords
  let suggestedUrgency = 'standard';
  const rationale = [];
  const notesText = `${draft.patientName || ''} ${draft.additionalInstructions || ''}`.toLowerCase();

  if (draft.requiredByDate) {
    const reqDate = new Date(draft.requiredByDate);
    if (!Number.isNaN(reqDate.getTime())) {
      const hoursUntil = (reqDate.getTime() - Date.now()) / (1000 * 60 * 60);
      if (hoursUntil <= 6) {
        suggestedUrgency = 'critical';
        rationale.push('Required-by timeline is within 6 hours (or immediate).');
      } else if (hoursUntil <= 24) {
        suggestedUrgency = 'urgent';
        rationale.push('Required-by timeline is within 24 hours.');
      } else {
        rationale.push('Required-by timeline is beyond 24 hours.');
      }
    }
  }

  const criticalKeywords = ['icu', 'trauma', 'emergency', 'hemorrhage', 'accident', 'immediate', 'stat', 'surgery today'];
  const urgentKeywords = ['surgery', 'scheduled', 'ward', 'tomorrow', 'pre-op', 'anemia'];

  if (criticalKeywords.some((kw) => notesText.includes(kw))) {
    suggestedUrgency = 'critical';
    rationale.push('Submitted description references acute/emergency coordination keywords.');
  } else if (suggestedUrgency === 'standard' && urgentKeywords.some((kw) => notesText.includes(kw))) {
    suggestedUrgency = 'urgent';
    rationale.push('Submitted description references near-term clinical procedure coordination.');
  }

  if (rationale.length === 0) {
    rationale.push('Based on standard completeness checks; please confirm urgency with the attending hospital desk.');
  }

  const compatibility =
    draft.bloodGroup && BLOOD_GROUPS.includes(draft.bloodGroup)
      ? getCompatibilitySummary(draft.bloodGroup, draft.componentType || 'rbc')
      : null;

  return {
    mode: 'rule_based_fallback',
    isComplete: missingFields.length === 0 && warnings.length === 0,
    completenessScore: Math.round(
      ((REQUIRED_FIELDS.length - missingFields.length) / REQUIRED_FIELDS.length) * 100
    ),
    missingFields,
    warnings,
    urgencyClassification: {
      suggestedLevel: suggestedUrgency,
      forHumanReviewOnly: true,
      rationale,
    },
    compatibilityHint: compatibility
      ? {
          componentLabel: COMPONENT_LABELS[draft.componentType || 'rbc'],
          compatibleDonorGroups: compatibility.compatibleDonorGroups,
          note: compatibility.clinicalNote,
        }
      : null,
    disclaimer: AI_SAFETY_DISCLAIMER,
  };
}

function buildRuleBasedChatReply(question = '', draft = null) {
  const q = String(question || '').toLowerCase();

  if (draft && Object.keys(draft).length > 0) {
    const analysis = analyzeRequestDraftRuleBased(draft);
    const missingText =
      analysis.missingFields.length > 0
        ? `Missing required details: ${analysis.missingFields.join(', ')}.`
        : 'All 10 required request fields are populated.';
    return {
      mode: 'rule_based_fallback',
      reply: `Request Completeness: ${analysis.completenessScore}%.\n${missingText}\nSuggested Urgency (for human review): ${analysis.urgencyClassification.suggestedLevel.toUpperCase()} — ${analysis.urgencyClassification.rationale.join(' ')}`,
      analysis,
      disclaimer: AI_SAFETY_DISCLAIMER,
    };
  }

  if (q.includes('plasma') || q.includes('rbc') || q.includes('compat')) {
    return {
      mode: 'rule_based_fallback',
      reply:
        'BloodConnect separates Red Blood Cells (RBC) and Plasma (FFP) compatibility:\n• For RBCs: O- is the universal donor and AB+ is the universal recipient.\n• For Plasma: ABO compatibility is inverted—AB is the universal plasma donor and O is the universal plasma recipient.\n• For Whole Blood: ABO-identical matching is used.\nFinal crossmatching is always performed by the hospital blood bank.',
      disclaimer: AI_SAFETY_DISCLAIMER,
    };
  }

  if (q.includes('workflow') || q.includes('how') || q.includes('status')) {
    return {
      mode: 'rule_based_fallback',
      reply:
        'BloodConnect Request Workflow:\n1. Submit request details (Pending).\n2. Smart Matching identifies nearby compatible, available donors and sends alerts (Matching Donors).\n3. When a donor accepts and consents to share contact details, status updates to Donor Responded.\n4. After clinical screening and donation at the hospital blood bank, mark the request Fulfilled (or Cancelled if no longer needed).',
      disclaimer: AI_SAFETY_DISCLAIMER,
    };
  }

  if (q.includes('privac') || q.includes('phone') || q.includes('contact')) {
    return {
      mode: 'rule_based_fallback',
      reply:
        'Privacy Protection: Donor phone numbers, emails, and street addresses are never displayed in public searches. Contact information is shared with a requester only when a donor explicitly accepts a blood request and checks the consent box.',
      disclaimer: AI_SAFETY_DISCLAIMER,
    };
  }

  if (q.includes('required') || q.includes('create') || q.includes('need') || q.includes('field')) {
    return {
      mode: 'rule_based_fallback',
      reply:
        'To create an effective blood request on BloodConnect, prepare:\n1. Patient Name / Case Label\n2. Required Blood Group & Blood Component (RBC, Whole Blood, Plasma, or Platelets)\n3. Units Required & Required-By Date\n4. Hospital Name, Address, and City\n5. Coordinator Name & Phone Number\n6. Urgency Level (Critical, Urgent, or Standard) + gate/ward instructions.',
      disclaimer: AI_SAFETY_DISCLAIMER,
    };
  }

  return {
    mode: 'rule_based_fallback',
    reply:
      'I am the BloodConnect Request Assistant. I can:\n• Check your draft blood request for missing details\n• Classify urgency (Critical / Urgent / Standard) for human review\n• Explain RBC vs. Plasma compatibility options in the form\n• Walk you through the BloodConnect request & donor privacy workflow.\nNote: I cannot provide medical diagnoses or determine donor medical eligibility.',
    disclaimer: AI_SAFETY_DISCLAIMER,
  };
}

/**
 * Calls configured external AI provider (Gemini or OpenAI) when API credentials exist,
 * automatically falling back to the deterministic rule-based assistant otherwise.
 */
export async function runAiAssistant({ question = '', draft = null }) {
  const baseline = draft ? analyzeRequestDraftRuleBased(draft) : null;

  // Guard against any prompt asking for diagnosis or medical clearance
  const lowerQ = String(question || '').toLowerCase();
  if (
    lowerQ.includes('diagnos') ||
    lowerQ.includes('am i medically eligible') ||
    lowerQ.includes('prescribe')
  ) {
    return {
      mode: 'safety_guardrail',
      reply:
        'I cannot provide medical diagnoses, prescribe treatment, or certify donor medical eligibility. Please consult a qualified physician or a licensed hospital blood bank for clinical evaluation and screening.',
      analysis: baseline,
      disclaimer: AI_SAFETY_DISCLAIMER,
    };
  }

  if (env.ai.geminiApiKey) {
    try {
      const systemInstruction =
        'You are the BloodConnect Request Assistant for an emergency blood donor coordination app. Help users understand required blood request fields, identify incomplete request details, explain the BloodConnect workflow, and suggest urgency (critical/urgent/standard) strictly for human review. NEVER diagnose patients, NEVER make medical decisions, NEVER certify donor medical eligibility, and ALWAYS remind users to rely on licensed blood banks and physicians.';

      const userPrompt = JSON.stringify({ question, draft, ruleBasedCheck: baseline });

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.ai.model)}:generateContent?key=${encodeURIComponent(env.ai.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemInstruction}\n\nUser Context:\n${userPrompt}` }],
              },
            ],
          }),
        }
      );

      if (response.ok) {
        const json = await response.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            mode: 'external_gemini',
            reply: text,
            analysis: baseline,
            disclaimer: AI_SAFETY_DISCLAIMER,
          };
        }
      }
    } catch (err) {
      console.warn('[AI] Gemini API unavailable, using rule-based fallback:', err.message);
    }
  }

  if (env.ai.openAiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.ai.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: env.ai.model || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are the BloodConnect Request Assistant. Help with request completeness, platform workflow, and non-medical urgency classification for human review. Never diagnose or replace medical professionals.',
            },
            {
              role: 'user',
              content: JSON.stringify({ question, draft, ruleBasedCheck: baseline }),
            },
          ],
          max_tokens: 350,
        }),
      });

      if (response.ok) {
        const json = await response.json();
        const text = json?.choices?.[0]?.message?.content;
        if (text) {
          return {
            mode: 'external_openai',
            reply: text,
            analysis: baseline,
            disclaimer: AI_SAFETY_DISCLAIMER,
          };
        }
      }
    } catch (err) {
      console.warn('[AI] OpenAI API unavailable, using rule-based fallback:', err.message);
    }
  }

  return buildRuleBasedChatReply(question, draft);
}
