import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { BLOOD_GROUPS, COMPONENT_OPTIONS } from '../utils/constants';
import { ErrorAlert } from '../components/StateFeedback';

const QUICK_PROMPTS = [
  'What information is required to create a blood request?',
  'How does the BloodConnect request workflow work?',
  'How do RBC and Plasma compatibility rules differ?',
  'How is donor privacy protected on BloodConnect?',
];

export default function AIAssistantPage() {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      mode: 'rule_based_fallback',
      text: 'Hello! I am the BloodConnect Request Assistant. Ask me about creating a blood request, understanding RBC vs. Plasma compatibility, or check your draft request details on the right for completeness and suggested urgency (for human review).',
    },
  ]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  const [draft, setDraft] = useState({
    patientName: '',
    bloodGroup: 'A+',
    componentType: 'rbc',
    unitsRequired: '1',
    hospitalName: '',
    hospitalAddress: '',
    city: 'Nagpur',
    requiredByDate: '',
    contactName: '',
    contactPhone: '',
    additionalInstructions: '',
  });
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const handleAsk = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (!promptText) setQuestion('');
    setAsking(true);

    try {
      const { data } = await api.post('/ai/assist', { question: q });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          mode: data.mode,
          text: data.reply,
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  };

  const handleAnalyzeDraft = async (e) => {
    e.preventDefault();
    setAnalyzing(true);
    setError('');
    try {
      const { data } = await api.post('/ai/analyze-request', { draft });
      setAnalysis(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson-light px-3 py-1 text-xs font-semibold text-crimson">
            <Sparkles className="h-3.5 w-3.5" />
            AI Blood Request Assistant
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Request Guidance & Readiness Checker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Get step-by-step workflow help, detect incomplete request details, and classify urgency
            for human review.
          </p>
        </div>
        <Link to="/requests/new" className="btn-primary">
          Go to Create Blood Request
        </Link>
      </div>

      {/* Strict Non-Medical AI Safety Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-bold">Non-Medical AI Scope Notice</p>
          <p className="mt-0.5">
            This assistant helps structure request forms, explain platform workflows, and suggest
            urgency priority for <strong>human review only</strong>. It never diagnoses patients,
            certifies donor medical eligibility, or replaces professional medical judgment.
          </p>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Conversational Guidance Panel */}
        <div className="card flex flex-col lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Bot className="h-5 w-5 text-crimson" />
            <h2 className="text-base font-bold text-ink">Interactive Guidance Chat</h2>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleAsk(qp)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 hover:border-crimson hover:text-crimson"
              >
                {qp}
              </button>
            ))}
          </div>

          <div className="mt-4 flex-1 space-y-3 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/70 p-4 max-h-96 min-h-[280px]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3 text-xs leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'ml-8 bg-crimson text-white'
                    : 'mr-8 border border-slate-200 bg-white text-ink'
                }`}
              >
                {m.role === 'assistant' && m.mode && (
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Mode: {m.mode.replace(/_/g, ' ')}
                  </p>
                )}
                {m.text}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about required fields, compatibility, or workflow..."
              className="input-field"
            />
            <button type="submit" disabled={asking} className="btn-primary shrink-0">
              <Send className="h-4 w-4" />
              {asking ? 'Thinking...' : 'Ask'}
            </button>
          </form>
        </div>

        {/* Draft Completeness & Urgency Classifier */}
        <div className="card space-y-4 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ClipboardCheck className="h-5 w-5 text-crimson" />
            <h2 className="text-base font-bold text-ink">
              Draft Request Completeness & Urgency Classifier
            </h2>
          </div>

          <form onSubmit={handleAnalyzeDraft} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Patient Name / Case</label>
                <input
                  type="text"
                  value={draft.patientName}
                  onChange={(e) => setDraft({ ...draft, patientName: e.target.value })}
                  placeholder="e.g., ICU Trauma Case"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Required By Date</label>
                <input
                  type="datetime-local"
                  value={draft.requiredByDate}
                  onChange={(e) => setDraft({ ...draft, requiredByDate: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Blood Group</label>
                <select
                  value={draft.bloodGroup}
                  onChange={(e) => setDraft({ ...draft, bloodGroup: e.target.value })}
                  className="input-field"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Component</label>
                <select
                  value={draft.componentType}
                  onChange={(e) => setDraft({ ...draft, componentType: e.target.value })}
                  className="input-field"
                >
                  {COMPONENT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Hospital Name</label>
                <input
                  type="text"
                  value={draft.hospitalName}
                  onChange={(e) => setDraft({ ...draft, hospitalName: e.target.value })}
                  placeholder="e.g., GMCH Nagpur or AIIMS Nagpur"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">City</label>
                <input
                  type="text"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Hospital Address</label>
                <input
                  type="text"
                  value={draft.hospitalAddress}
                  onChange={(e) => setDraft({ ...draft, hospitalAddress: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Units Needed</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={draft.unitsRequired}
                  onChange={(e) => setDraft({ ...draft, unitsRequired: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Coordinator Name</label>
                <input
                  type="text"
                  value={draft.contactName}
                  onChange={(e) => setDraft({ ...draft, contactName: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Coordinator Phone</label>
                <input
                  type="tel"
                  value={draft.contactPhone}
                  onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Context / Notes</label>
              <input
                type="text"
                value={draft.additionalInstructions}
                onChange={(e) => setDraft({ ...draft, additionalInstructions: e.target.value })}
                placeholder="e.g., Immediate surgery today or scheduled pre-op tomorrow"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={analyzing} className="btn-primary w-full">
              {analyzing ? 'Analyzing Draft...' : 'Analyze Request Completeness & Urgency'}
            </button>
          </form>

          {analysis && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-ink">
                  Completeness Score: {analysis.completenessScore}%
                </span>
                <span className="rounded-full bg-crimson-light px-2.5 py-0.5 font-bold uppercase text-crimson">
                  Suggested Urgency: {analysis.urgencyClassification.suggestedLevel}
                </span>
              </div>

              {analysis.missingFields.length > 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Missing Required Fields ({analysis.missingFields.length}):
                  </p>
                  <p className="mt-1">{analysis.missingFields.join(', ')}</p>
                </div>
              ) : (
                <p className="flex items-center gap-1.5 font-semibold text-emerald-clinical">
                  <CheckCircle2 className="h-4 w-4" />
                  All required request fields are complete.
                </p>
              )}

              <div>
                <p className="font-bold text-ink">Urgency Classification Rationale (Human Review):</p>
                <ul className="mt-1 list-disc pl-4 text-slate-600">
                  {analysis.urgencyClassification.rationale.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>

              {analysis.compatibilityHint && (
                <div className="border-t border-slate-200 pt-2">
                  <p className="font-semibold text-ink">
                    Compatible Donor Groups ({analysis.compatibilityHint.componentLabel}):{' '}
                    <span className="text-crimson">
                      {analysis.compatibilityHint.compatibleDonorGroups.join(', ')}
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
