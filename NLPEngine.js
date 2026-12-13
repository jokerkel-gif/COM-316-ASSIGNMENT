/**
 * NLPEngine.js
 * Client-Side ES6+ NLP Pipeline for Karatina University Academic Registry Advisor
 * Supports Kenyan English, Kiswahili, and Sheng lexical variants with zero external APIs.
 */
export class NLPEngine {
  constructor() {
    // 1. Multi-lingual Stop-Words (English, Kiswahili, Sheng)
    this.stopWords = new Set([
      // English
      'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
      'in', 'on', 'at', 'to', 'for', 'with', 'about', 'against', 'between',
      'into', 'through', 'during', 'before', 'after', 'above', 'below', 'from',
      'up', 'down', 'of', 'off', 'over', 'under', 'again', 'further', 'then',
      'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any',
      'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'only',
      'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will',
      'just', 'should', 'now', 'i', 'me', 'my', 'myself', 'we', 'our', 'you',
      'your', 'he', 'she', 'it', 'they', 'them', 'what', 'which', 'who', 'this',
      'that', 'am', 'do', 'does', 'did', 'having', 'please', 'hi', 'hello',
      // Kiswahili
      'na', 'ya', 'wa', 'kwa', 'ni', 'si', 'katika', 'kwenye', 'kama', 'au',
      'lakini', 'ili', 'hii', 'hiyo', 'hayo', 'hizi', 'vile', 'sana', 'tu',
      'je', 'mimi', 'wewe', 'yeye', 'sisi', 'nyinyi', 'wao', 'yangu', 'wangu',
      'kwamba', 'pia', 'bado', 'hadi', 'mpaka',
      // Sheng
      'manze', 'maze', 'bro', 'sisteh', 'msee', 'wasupa', 'yaani', 'ati',
      'bana', 'walai', 'alafu', 'alaf', 'cheki', 'skiza', 'sasa', 'niaje',
      'vipi', 'buda', 'mzae', 'jo', 'aki', 'kuwa'
    ]);

    // 2. Negation triggers & scope window
    this.negationWords = new Set([
      'not', 'no', 'never', "n't", 'dont', "don't", 'didnt', "didn't",
      'cant', "can't", 'cannot', 'wont', "won't", 'without', 'neither', 'nor',
      'fail', 'failed', 'failing', 'miss', 'missed',
      // Kiswahili & Sheng negations
      'hapana', 'la', 'sijui', 'sija', 'sikupita', 'sikufanya', 'hawezi',
      'siwezi', 'bila', 'hakuna', 'sijapita', 'sijamaliza', 'zii', 'apana'
    ]);

    // 3. Kenyan English, Kiswahili, and Sheng Stemming / Lemmatization Dictionary
    this.lemmaMap = {
      // Kiswahili & Sheng verb/noun roots
      'nisome': 'soma', 'kusoma': 'soma', 'nilisoma': 'soma', 'nitasoma': 'soma',
      'wasome': 'soma', 'masomo': 'soma', 'kudrop': 'drop', 'nimedrop': 'drop',
      'nimepita': 'pita', 'kupita': 'pita', 'alipita': 'pita', 'wamepita': 'pita',
      'nimekuwa': 'kuwa', 'alikuwa': 'kuwa', 'kuwa': 'kuwa',
      'nimefail': 'fail', 'kufail': 'fail', 'alifail': 'fail', 'nimeanguka': 'fail',
      'kuanguka': 'fail', 'nilikosa': 'miss', 'kukosa': 'miss', 'nimekosa': 'miss',
      'mtihani': 'exam', 'mitihani': 'exam', 'sup': 'supplementary',
      'supp': 'supplementary', 'supps': 'supplementary', 'special': 'special_exam',
      'specials': 'special_exam', 'spesho': 'special_exam', 'retakes': 'retake',
      'kuretake': 'retake', 'nimeretake': 'retake', 'kuomoka': 'graduate',
      'kuhitimu': 'graduate', 'mahafali': 'graduate', 'likizo': 'leave',
      'ruhusa': 'leave', 'deferment': 'defer', 'kudefer': 'defer',
      'nimedefer': 'defer', 'uhamisho': 'transfer', 'kuhamisha': 'transfer',
      'kuhama': 'transfer', 'alama': 'mark', 'maksi': 'mark', 'mwaka': 'year',
      'muhula': 'semester', 'sem': 'semester', 'sems': 'semester',
      'kozi': 'course', 'unit': 'course', 'units': 'course',
      'usajili': 'register', 'kusajili': 'register', 'kuregister': 'register',
      'nimeregister': 'register', 'mgonjwa': 'sick', 'ugonjwa': 'sick',
      'hospitali': 'medical', 'cheti': 'certificate', 'daktari': 'medical',
      'ada': 'fees', 'karo': 'fees', 'helb': 'fees', 'bursary': 'fees',
      // English morphological forms
      'studying': 'study', 'studied': 'study', 'studies': 'study',
      'passing': 'pass', 'passed': 'pass', 'passes': 'pass',
      'failing': 'fail', 'failed': 'fail', 'fails': 'fail',
      'taking': 'take', 'taken': 'take', 'took': 'take',
      'registering': 'register', 'registered': 'register', 'registration': 'register',
      'prerequisites': 'prerequisite', 'prereq': 'prerequisite', 'prereqs': 'prerequisite',
      'deferring': 'defer', 'deferred': 'defer', 'deferral': 'defer',
      'leaving': 'leave', 'leaves': 'leave',
      'transferring': 'transfer', 'transferred': 'transfer', 'transfers': 'transfer',
      'graduating': 'graduate', 'graduated': 'graduate', 'graduation': 'graduate',
      'progressing': 'progress', 'progression': 'progress',
      'missing': 'miss', 'missed': 'miss', 'misses': 'miss',
      'grades': 'grade', 'marks': 'mark', 'credits': 'credit', 'exams': 'exam'
    };

    // 4. Intent Training Corpus for TF-IDF + Cosine Similarity Scoring
    this.intentCorpus = {
      prerequisite_check: [
        'take register course unit prerequisite prereq require before eligible soma',
        'can i enroll register com 316 cs 201 prerequisite passed failed unit'
      ],
      supplementary_exam: [
        'supplementary exam sup supp failed mark 30 39 gpa retake sit',
        'failed unit what mark qualify supplementary exam resit'
      ],
      special_exam: [
        'special exam spesho sick medical bereavement emergency missed exam doctor certificate',
        'missed regular exam hospital grieving special exam within 14 days'
      ],
      retake_policy: [
        'retake repeat unit course below 30 failed supplementary thrice three times',
        'must i retake course repeat class attendance tuition fee'
      ],
      academic_leave: [
        'academic leave defer deferment break semester year financial fees medical',
        'take break from university studies defer semester re-entry carry over'
      ],
      credit_transfer: [
        'credit transfer accredited university institution diploma degree max units grade',
        'transfer credits from another college university equivalent course'
      ],
      progression_graduation: [
        'graduate graduation progression total credits minimum gpa capstone project final year',
        'eligible to graduate academic standing warning probation discontinuation'
      ]
    };

    this.idfWeights = this._computeIDF();
  }

  /**
   * Computes Inverse Document Frequency weights across intent corpus documents.
   */
  _computeIDF() {
    const docFreq = {};
    const intents = Object.keys(this.intentCorpus);
    const totalDocs = intents.length;

    intents.forEach((intent) => {
      const uniqueTerms = new Set(
        this.intentCorpus[intent].join(' ').toLowerCase().split(/\s+/)
      );
      uniqueTerms.forEach((term) => {
        docFreq[term] = (docFreq[term] || 0) + 1;
      });
    });

    const idf = {};
    Object.keys(docFreq).forEach((term) => {
      idf[term] = Math.log((totalDocs + 1) / (docFreq[term] + 1)) + 1;
    });
    return idf;
  }

  /**
   * Multi-word & regex-aware tokenizer preserving course codes, GPAs, marks, exam types, and timelines.
   */
  tokenize(text) {
    const patterns = [
      /\b[A-Z]{2,4}\s?\d{3}\b/gi,                                      // Course codes: COM 316, CS 201
      /\b(?:KU|KRT|SCI)\/\d{2,4}\/\d{2,5}\b/gi,                        // Student IDs: SCI/0123/2023
      /\b(?:special\s+exam|academic\s+leave|credit\s+transfer)\b/gi,   // Compound academic terms
      /\b(?:within\s+\d+\s+(?:days|weeks|months)|end\s+of\s+(?:term|semester)|semester\s+[123]|year\s+[1-4])\b/gi, // Timelines
      /\b\d+(?:\.\d+)?%?\b/g,                                          // GPA/Marks/Numbers: 2.5, 60%, 35
      /\b[A-F][+-]?\b/g,                                               // Letter grades: D+, B-
      /[a-zA-Z\u00C0-\u017F']+/g                                       // Standard words
    ];

    const masterRegex = new RegExp(patterns.map((p) => p.source).join('|'), 'gi');
    const rawMatches = text.match(masterRegex) || [];
    return rawMatches.map((t) => t.trim()).filter(Boolean);
  }

  /**
   * Lightweight rule-based POS tagger for XAI HUD inspection.
   */
  tagPOS(token, lemma) {
    if (/^[A-Z]{2,4}\s?\d{3}$/i.test(token)) return 'NNP-COURSE';
    if (/^\d+(?:\.\d+)?%?$/.test(token) || /^[A-F][+-]?$/.test(token)) return 'CD-NUM';
    if (/^(?:supplementary|special_exam|special exam|retake|deferred)$/i.test(lemma)) return 'NN-EXAM';
    if (/^(?:within|end of|semester|year)/i.test(token)) return 'NN-TIME';
    if (this.negationWords.has(token.toLowerCase())) return 'RB-NEG';
    if (['pass', 'fail', 'study', 'soma', 'pita', 'register', 'take', 'defer', 'transfer', 'graduate', 'miss'].includes(lemma)) return 'VB';
    if (['can', 'could', 'should', 'would', 'must', 'may'].includes(token.toLowerCase())) return 'MD';
    if (this.stopWords.has(token.toLowerCase())) return 'DT/IN';
    return 'NN';
  }

  /**
   * Morphological stemmer / lemmatizer covering Kenyan English, Kiswahili, and Sheng.
   */
  lemmatize(token) {
    const lower = token.toLowerCase().replace(/^'+|'+$/g, '');
    if (this.lemmaMap[lower]) return this.lemmaMap[lower];

    // Kiswahili prefix stripping (ni-, u-, a-, tu-, wa-, ku-, nime-, ame-, wame-, sija-)
    if (/^(nime|ame|wame|sija|nili|ali|nita|ata)[a-z]{3,}$/.test(lower)) {
      const stripped = lower.replace(/^(nime|ame|wame|sija|nili|ali|nita|ata)/, '');
      if (this.lemmaMap[stripped]) return this.lemmaMap[stripped];
      return stripped;
    }

    // English suffix stripping
    if (lower.length > 4) {
      if (lower.endsWith('ing')) return lower.slice(0, -3);
      if (lower.endsWith('ied')) return lower.slice(0, -3) + 'y';
      if (lower.endsWith('ed')) return lower.slice(0, -2);
      if (lower.endsWith('es')) return lower.slice(0, -2);
      if (lower.endsWith('s') && !lower.endsWith('ss')) return lower.slice(0, -1);
    }
    return lower;
  }

  /**
   * Named Entity Recognition (NER) for academic registry domain entities.
   */
  extractEntities(rawText) {
    const entities = {
      courses: [],
      examTypes: [],
      gpaValues: [],
      markPercentages: [],
      letterGrades: [],
      timelines: [],
      studentIds: [],
      departments: [],
      failedCount: null,
      medicalOrEmergency: false,
      accreditedInstitution: null
    };

    // Course codes (normalize spacing e.g., COM316 -> COM 316)
    const courseMatches = rawText.match(/\b([A-Z]{2,4})\s?(\d{3})\b/gi) || [];
    courseMatches.forEach((m) => {
      const normalized = m.toUpperCase().replace(/^([A-Z]+)\s?(\d+)$/, '$1 $2');
      if (!entities.courses.includes(normalized)) entities.courses.push(normalized);
    });

    // Exam types
    const examRegex = /\b(supplementary|sup|supp|special\s+exam|spesho|retake|deferred|ordinary\s+exam)\b/gi;
    let em;
    while ((em = examRegex.exec(rawText)) !== null) {
      let norm = em[1].toLowerCase();
      if (norm === 'sup' || norm === 'supp') norm = 'supplementary';
      if (norm === 'spesho') norm = 'special exam';
      if (!entities.examTypes.includes(norm)) entities.examTypes.push(norm);
    }

    // GPA values (e.g., 2.3, GPA 1.8)
    const gpaRegex = /\b(?:gpa\s*(?:of|is|=|:)?\s*)?([0-4]\.\d{1,2})\b/gi;
    let gm;
    while ((gm = gpaRegex.exec(rawText)) !== null) {
      entities.gpaValues.push(parseFloat(gm[1]));
    }

    // Marks / Percentages (e.g., 35%, 38 marks, got 28)
    const markRegex = /\b(\d{1,3})\s*(?:%|marks?|maksi|alama)\b/gi;
    let mm;
    while ((mm = markRegex.exec(rawText)) !== null) {
      entities.markPercentages.push(parseInt(mm[1], 10));
    }

    // Letter grades (excluding standalone 'A' unless preceded by 'grade')
    const gradeRegex = /\b(?:grade\s+([A-F][+-]?)|([B-F][+-]))\b/g;
    let lgm;
    while ((lgm = gradeRegex.exec(rawText)) !== null) {
      entities.letterGrades.push(lgm[1] || lgm[2]);
    }

    // Timelines
    const timeRegex = /\b(within\s+\d+\s+(?:days|weeks|months)|end\s+of\s+(?:term|semester)|semester\s+[123]|year\s+[1-4]|\d+\s+(?:semesters?|years?))\b/gi;
    let tm;
    while ((tm = timeRegex.exec(rawText)) !== null) {
      entities.timelines.push(tm[1].toLowerCase());
    }

    // Student IDs
    const idMatches = rawText.match(/\b(?:KU|KRT|SCI|EDU|BUS)\/\d{2,4}\/\d{2,5}\b/gi) || [];
    entities.studentIds = idMatches.map((id) => id.toUpperCase());

    // Departments
    const deptRegex = /\b(computer\s+science|information\s+technology|computing\s+and\s+informatics|software\s+engineering|education|business)\b/gi;
    let dm;
    while ((dm = deptRegex.exec(rawText)) !== null) {
      entities.departments.push(dm[1].toLowerCase());
    }

    // Failed unit count
    const failedCountMatch = rawText.match(/\bfailed\s+(\d+)\s+(?:units?|courses?)\b/i);
    if (failedCountMatch) {
      entities.failedCount = parseInt(failedCountMatch[1], 10);
    }

    // Medical / Emergency trigger
    if (/\b(sick|medical|hospital|doctor|bereavement|emergency|mgonjwa|daktari|hospitali|accident)\b/i.test(rawText)) {
      entities.medicalOrEmergency = true;
    }

    // Accreditation status
    if (/\b(unaccredited|non-accredited)\b/i.test(rawText)) {
      entities.accreditedInstitution = false;
    } else if (/\b(accredited|chartered|cue)\b/i.test(rawText)) {
      entities.accreditedInstitution = true;
    }

    return entities;
  }

  /**
   * Detects negation scope and flips valence of following action/status lemmas.
   */
  detectNegations(tokens, lemmas) {
    const negationFlags = [];
    let scopeRemaining = 0;
    let activeNegator = null;

    for (let i = 0; i < tokens.length; i++) {
      const rawLower = tokens[i].toLowerCase();
      const lemma = lemmas[i];

      if (this.negationWords.has(rawLower) || ['fail', 'miss'].includes(lemma)) {
        scopeRemaining = 4; // Next 4 tokens fall under negation scope
        activeNegator = tokens[i];
        negationFlags.push({
          token: tokens[i],
          lemma,
          negated: true,
          valence: -1,
          trigger: activeNegator
        });
      } else if (scopeRemaining > 0) {
        scopeRemaining--;
        const isCourse = /^[A-Z]{2,4}\s?\d{3}$/i.test(tokens[i]);
        const isTargetPredicate = ['pass', 'pita', 'complete', 'register', 'soma', 'attend'].includes(lemma) || isCourse;
        if (isTargetPredicate) {
          negationFlags.push({
            token: tokens[i],
            lemma,
            negated: true,
            valence: -1,
            trigger: activeNegator
          });
        }
      }
    }
    return negationFlags;
  }

  /**
   * Computes TF-IDF Cosine Similarity scores between query lemmas and intent definitions.
   */
  scoreIntents(lemmas, entities) {
    const qTf = {};
    lemmas.forEach((l) => {
      qTf[l] = (qTf[l] || 0) + 1;
    });

    const scores = {};
    Object.entries(this.intentCorpus).forEach(([intent, docs]) => {
      const docTerms = docs.join(' ').toLowerCase().split(/\s+/);
      const dTf = {};
      docTerms.forEach((t) => {
        dTf[t] = (dTf[t] || 0) + 1;
      });

      const vocab = new Set([...Object.keys(qTf), ...Object.keys(dTf)]);
      let dot = 0;
      let normQ = 0;
      let normD = 0;

      vocab.forEach((term) => {
        const w = this.idfWeights[term] || 1.0;
        const vQ = (qTf[term] || 0) * w;
        const vD = (dTf[term] || 0) * w;
        dot += vQ * vD;
        normQ += vQ * vQ;
        normD += vD * vD;
      });

      let sim = normQ && normD ? dot / (Math.sqrt(normQ) * Math.sqrt(normD)) : 0;

      // Boost score using extracted NER signals
      if (intent === 'prerequisite_check' && entities.courses.length > 0) sim += 0.25;
      if (intent === 'supplementary_exam' && (entities.examTypes.includes('supplementary') || entities.markPercentages.length > 0)) sim += 0.35;
      if (intent === 'special_exam' && (entities.examTypes.includes('special exam') || entities.medicalOrEmergency)) sim += 0.40;
      if (intent === 'retake_policy' && entities.examTypes.includes('retake')) sim += 0.35;
      if (intent === 'academic_leave' && /leave|defer/i.test(lemmas.join(' '))) sim += 0.35;
      if (intent === 'credit_transfer' && /transfer/i.test(lemmas.join(' '))) sim += 0.35;
      if (intent === 'progression_graduation' && (/graduate|progression/i.test(lemmas.join(' ')) || entities.gpaValues.length > 0)) sim += 0.25;

      scores[intent] = Number(Math.min(1, sim).toFixed(4));
    });

    return Object.fromEntries(
      Object.entries(scores).sort(([, a], [, b]) => b - a)
    );
  }

  /**
   * Primary public API required by specification.
   * @param {string} query
   * @returns {{ tokens: string[], posTags: Array<{token: string, lemma: string, pos: string, isStopWord: boolean}>, entities: object, negationFlags: Array<object>, intentScores: object, rawText: string }}
   */
  parse(query) {
    const rawText = (query || '').trim();
    const rawTokens = this.tokenize(rawText);
    const posTags = [];
    const filteredTokens = [];
    const lemmas = [];

    rawTokens.forEach((tok) => {
      const lower = tok.toLowerCase();
      const isStopWord = this.stopWords.has(lower) && !this.negationWords.has(lower);
      const lemma = this.lemmatize(tok);
      const pos = this.tagPOS(tok, lemma);

      posTags.push({ token: tok, lemma, pos, isStopWord });

      if (!isStopWord) {
        filteredTokens.push(tok);
        lemmas.push(lemma);
      }
    });

    const entities = this.extractEntities(rawText);
    const negationFlags = this.detectNegations(rawTokens, rawTokens.map((t) => this.lemmatize(t)));
    const intentScores = this.scoreIntents(lemmas, entities);

    return {
      tokens: filteredTokens,
      posTags,
      entities,
      negationFlags,
      intentScores,
      rawText
    };
  }
}