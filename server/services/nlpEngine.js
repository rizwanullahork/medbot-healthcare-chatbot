const CONTRACTIONS = {
  "what's": 'what is',
  "who's": 'who is',
  "how's": 'how is',
  "i'm": 'i am',
  "i've": 'i have',
  "i'll": 'i will',
  "don't": 'do not',
  "doesn't": 'does not',
  "can't": 'can not',
  "won't": 'will not',
  "it's": 'it is',
  "you're": 'you are',
  "isn't": 'is not',
  "aren't": 'are not'
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'am', 'are', 'was', 'were', 'be', 'been',
  'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'and', 'or',
  'this', 'that', 'it', 'me', 'my', 'i', 'you', 'your', 'some', 'any',
  'got', 'have', 'has', 'had', 'do', 'does', 'can', 'could', 'would', 'should'
]);

const SYNONYMS = {
  feverish: 'fever',
  temperature: 'fever',
  pyrexia: 'fever',
  tired: 'fatigue',
  tiredness: 'fatigue',
  exhausted: 'fatigue',
  exhaustion: 'fatigue',
  breathless: 'shortness breath',
  breathing: 'breath',
  pimple: 'acne',
  pimples: 'acne',
  zit: 'acne',
  zits: 'acne',
  blackhead: 'blackheads',
  depressed: 'depression',
  sad: 'depression',
  sadness: 'depression',
  diabetic: 'diabetes',
  sugar: 'diabetes',
  pee: 'urination',
  urinating: 'urination',
  wheeze: 'wheezing',
  doctor: 'consultation',
  physician: 'consultation',
  medicine: 'medicines',
  medication: 'medicines',
  medications: 'medicines',
  drug: 'medicines',
  drugs: 'medicines',
  prevent: 'prevention',
  preventing: 'prevention',
  food: 'foods',
  eat: 'foods',
  drink: 'foods',
  diet: 'foods',
  ciao: 'bye',
  cao: 'bye'
};

const CRISIS_PHRASES = [
  'looking at death',
  'suicidal',
  'suicide',
  'want to die',
  'kill myself',
  'end my life',
  'self harm',
  'hurt myself',
  "can't breathe at all",
  'severe chest pain'
];

function simpleStem(word) {
  let w = word;
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('ness') && w.length > 6) return w.slice(0, -4);
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
  return w;
}

function normalizeText(text) {
  if (!text || typeof text !== 'string') return '';
  let clean = text.toLowerCase().trim();
  for (const [k, v] of Object.entries(CONTRACTIONS)) {
    clean = clean.replace(new RegExp(`\\b${k}\\b`, 'g'), v);
  }
  clean = clean.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean;
}

function tokenize(text, keepStopWords = false) {
  const clean = normalizeText(text);
  if (!clean) return [];
  const rawTokens = clean.split(' ');
  const tokens = [];

  for (const tok of rawTokens) {
    if (!tok) continue;
    const mapped = SYNONYMS[tok] || tok;
    for (const part of mapped.split(' ')) {
      if (!keepStopWords && STOP_WORDS.has(part) && rawTokens.length > 2) {
        continue;
      }
      tokens.push(simpleStem(part));
    }
  }

  // Fallback if all words were stop words (e.g., "who are you")
  if (tokens.length === 0) {
    return rawTokens.map((t) => simpleStem(SYNONYMS[t] || t));
  }
  return tokens;
}

function buildNgrams(tokens) {
  const features = [...tokens];
  for (let i = 0; i < tokens.length - 1; i += 1) {
    features.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return features;
}

function softmax(logits) {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((x) => Math.exp(x - maxLogit));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / (sum || 1));
}

function cosineSimilarity(vecA, vecB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

class NlpEngine {
  constructor() {
    this.vocab = new Map();
    this.idf = [];
    this.classes = [];
    this.intentsByTag = new Map();
    this.weights = [];
    this.biases = [];
    this.patternVectors = [];
    this.trained = false;
    this.stats = {
      intentCount: 0,
      patternCount: 0,
      vocabSize: 0,
      trainingAccuracy: 0,
      trainedAt: null
    };
  }

  train(intents) {
    if (!Array.isArray(intents) || intents.length === 0) {
      throw new Error('Cannot train NLP engine with empty intents');
    }

    this.vocab.clear();
    this.intentsByTag.clear();
    this.classes = intents.map((i) => i.tag);

    const docs = [];
    const docFreq = new Map();

    for (let classIdx = 0; classIdx < intents.length; classIdx += 1) {
      const intent = intents[classIdx];
      this.intentsByTag.set(intent.tag, intent);

      for (const pattern of intent.patterns) {
        const tokens = tokenize(pattern);
        const features = buildNgrams(tokens);
        docs.push({ classIdx, tag: intent.tag, features });

        const uniqueFeatures = new Set(features);
        for (const feat of uniqueFeatures) {
          docFreq.set(feat, (docFreq.get(feat) || 0) + 1);
          if (!this.vocab.has(feat)) {
            this.vocab.set(feat, this.vocab.size);
          }
        }
      }
    }

    const vocabSize = this.vocab.size;
    const numDocs = docs.length;
    this.idf = new Array(vocabSize).fill(1);
    for (const [feat, idx] of this.vocab.entries()) {
      const df = docFreq.get(feat) || 1;
      this.idf[idx] = Math.log((numDocs + 1) / (df + 1)) + 1;
    }

    const vectorize = (features) => {
      const vec = new Array(vocabSize).fill(0);
      if (features.length === 0) return vec;
      const counts = new Map();
      for (const f of features) {
        if (this.vocab.has(f)) {
          counts.set(f, (counts.get(f) || 0) + 1);
        }
      }
      for (const [f, count] of counts.entries()) {
        const idx = this.vocab.get(f);
        vec[idx] = (count / features.length) * this.idf[idx];
      }
      const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
      if (norm > 0) {
        for (let i = 0; i < vec.length; i += 1) vec[i] /= norm;
      }
      return vec;
    };

    this.patternVectors = docs.map((d) => ({
      classIdx: d.classIdx,
      tag: d.tag,
      vec: vectorize(d.features)
    }));

    const numClasses = this.classes.length;
    this.weights = Array.from({ length: numClasses }, () => new Array(vocabSize).fill(0));
    this.biases = new Array(numClasses).fill(0);

    // Train softmax logistic regression with L2 regularization
    const lr = 0.6;
    const reg = 0.0005;
    const epochs = 260;

    for (let epoch = 0; epoch < epochs; epoch += 1) {
      const gradW = Array.from({ length: numClasses }, () => new Array(vocabSize).fill(0));
      const gradB = new Array(numClasses).fill(0);

      for (const item of this.patternVectors) {
        const logits = new Array(numClasses);
        for (let c = 0; c < numClasses; c += 1) {
          let z = this.biases[c];
          const w = this.weights[c];
          for (let j = 0; j < vocabSize; j += 1) {
            if (item.vec[j] !== 0) z += w[j] * item.vec[j];
          }
          logits[c] = z;
        }

        const probs = softmax(logits);
        for (let c = 0; c < numClasses; c += 1) {
          const target = c === item.classIdx ? 1 : 0;
          const err = probs[c] - target;
          gradB[c] += err;
          for (let j = 0; j < vocabSize; j += 1) {
            if (item.vec[j] !== 0) {
              gradW[c][j] += err * item.vec[j];
            }
          }
        }
      }

      for (let c = 0; c < numClasses; c += 1) {
        this.biases[c] -= (lr * gradB[c]) / numDocs;
        for (let j = 0; j < vocabSize; j += 1) {
          const g = gradW[c][j] / numDocs + reg * this.weights[c][j];
          this.weights[c][j] -= lr * g;
        }
      }
    }

    // Evaluate training accuracy
    let correct = 0;
    for (const item of this.patternVectors) {
      const logits = this.classes.map((_, c) => {
        let z = this.biases[c];
        for (let j = 0; j < vocabSize; j += 1) {
          if (item.vec[j] !== 0) z += this.weights[c][j] * item.vec[j];
        }
        return z;
      });
      const probs = softmax(logits);
      const pred = probs.indexOf(Math.max(...probs));
      if (pred === item.classIdx) correct += 1;
    }

    this.trained = true;
    this.stats = {
      intentCount: intents.length,
      patternCount: numDocs,
      vocabSize,
      trainingAccuracy: Number((correct / numDocs).toFixed(4)),
      trainedAt: new Date().toISOString()
    };

    return this.stats;
  }

  vectorizeInput(text) {
    const tokens = tokenize(text);
    const features = buildNgrams(tokens);
    const vec = new Array(this.vocab.size).fill(0);
    if (features.length === 0) return { vec, unknownRatio: 1, tokenCount: 0 };

    let known = 0;
    const counts = new Map();
    for (const f of features) {
      if (this.vocab.has(f)) {
        known += 1;
        counts.set(f, (counts.get(f) || 0) + 1);
      }
    }

    for (const [f, count] of counts.entries()) {
      const idx = this.vocab.get(f);
      vec[idx] = (count / features.length) * this.idf[idx];
    }

    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
    if (norm > 0) {
      for (let i = 0; i < vec.length; i += 1) vec[i] /= norm;
    }

    return {
      vec,
      unknownRatio: 1 - known / features.length,
      tokenCount: tokens.length
    };
  }

  predict(message) {
    if (!this.trained) {
      throw new Error('NLP engine has not been trained yet');
    }

    const clean = normalizeText(message);
    if (!clean || clean.length < 2) {
      return {
        tag: 'fallback',
        confidence: 0,
        isEmergency: false,
        reply:
          "It looks like your message was empty or too short. Tell me your symptoms (for example: 'I have a runny nose and cough') or ask about prevention, consultation, or heart risk.",
        structuredAdvice: null
      };
    }

    // Safety-first crisis keyword check
    const hasCrisisPhrase = CRISIS_PHRASES.some((phrase) => clean.includes(phrase));
    if (hasCrisisPhrase && this.intentsByTag.has('crisis_support')) {
      const crisisIntent = this.intentsByTag.get('crisis_support');
      return {
        tag: crisisIntent.tag,
        confidence: 0.99,
        isEmergency: true,
        reply: crisisIntent.responses[0],
        structuredAdvice: crisisIntent.structuredAdvice || null
      };
    }

    const { vec, unknownRatio } = this.vectorizeInput(message);
    if (unknownRatio === 1) {
      return {
        tag: 'fallback',
        confidence: 0,
        isEmergency: false,
        reply:
          "I didn't recognize any medical keywords or common phrases in that message. Try asking about symptoms or prevention for common cold, fever, diabetes, asthma, depression, acne, or doctor consultations.",
        structuredAdvice: null
      };
    }

    const logits = this.classes.map((_, c) => {
      let z = this.biases[c];
      for (let j = 0; j < vec.length; j += 1) {
        if (vec[j] !== 0) z += this.weights[c][j] * vec[j];
      }
      return z;
    });
    const nnProbs = softmax(logits);

    const maxSimPerClass = new Array(this.classes.length).fill(0);
    for (const pv of this.patternVectors) {
      const sim = cosineSimilarity(vec, pv.vec);
      if (sim > maxSimPerClass[pv.classIdx]) {
        maxSimPerClass[pv.classIdx] = sim;
      }
    }

    const scored = this.classes
      .map((tag, idx) => {
        const combined = 0.55 * nnProbs[idx] + 0.45 * maxSimPerClass[idx];
        return { tag, score: combined, nnProb: nnProbs[idx], sim: maxSimPerClass[idx] };
      })
      .sort((a, b) => b.score - a.score);

    const top = scored[0];
    const THRESHOLD = 0.28;

    if (!top || top.score < THRESHOLD) {
      return {
        tag: 'fallback',
        confidence: Number((top ? top.score : 0).toFixed(2)),
        isEmergency: false,
        reply:
          "I'm not fully certain I understood your health query. Could you describe your symptoms more specifically? You can ask about cold, fever, diabetes, asthma, depression, acne, or doctor consultations.",
        structuredAdvice: null
      };
    }

    const matchedIntent = this.intentsByTag.get(top.tag);
    const responses = matchedIntent.responses;
    const reply = responses[Math.floor(Math.random() * responses.length)];

    return {
      tag: matchedIntent.tag,
      confidence: Number(Math.min(0.99, top.score).toFixed(2)),
      isEmergency: Boolean(matchedIntent.isEmergency),
      reply,
      structuredAdvice: matchedIntent.structuredAdvice || null
    };
  }
}

module.exports = new NlpEngine();
