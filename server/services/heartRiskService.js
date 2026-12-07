const fs = require('fs');
const path = require('path');

const FEATURE_NAMES = [
  'age',
  'sex',
  'cp',
  'trestbps',
  'chol',
  'fbs',
  'restecg',
  'thalach',
  'exang',
  'oldpeak',
  'slope',
  'ca',
  'thal'
];

function sigmoid(z) {
  if (z > 35) return 1;
  if (z < -35) return 0;
  return 1 / (1 + Math.exp(-z));
}

function fitLogisticRegression(X, y, epochs = 500, lr = 0.15, reg = 0.01) {
  const n = X.length;
  const d = X[0].length;
  const w = new Array(d).fill(0);
  let b = 0;

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const gradW = new Array(d).fill(0);
    let gradB = 0;

    for (let i = 0; i < n; i += 1) {
      let z = b;
      for (let j = 0; j < d; j += 1) {
        z += w[j] * X[i][j];
      }
      const err = sigmoid(z) - y[i];
      gradB += err;
      for (let j = 0; j < d; j += 1) {
        gradW[j] += err * X[i][j];
      }
    }

    b -= (lr * gradB) / n;
    for (let j = 0; j < d; j += 1) {
      w[j] -= lr * (gradW[j] / n + reg * w[j]);
    }
  }

  return { w, b };
}

class HeartRiskService {
  constructor() {
    this.rows = [];
    this.means = [];
    this.stds = [];
    this.weights = [];
    this.bias = 0;
    this.testAccuracy = 0;
    this.stats = null;
    this.loaded = false;
  }

  init() {
    const candidates = [
      path.join(__dirname, '..', 'data', 'heart-disease.csv'),
      path.join(__dirname, '..', '..', 'heart-disease.csv')
    ];
    const csvPath = candidates.find((p) => fs.existsSync(p));
    if (!csvPath) {
      throw new Error('heart-disease.csv not found');
    }

    const raw = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/);
    const header = raw[0].split(',').map((h) => h.trim());

    this.rows = raw.slice(1).map((line) => {
      const vals = line.split(',').map(Number);
      const record = {};
      header.forEach((col, idx) => {
        record[col] = vals[idx];
      });
      return record;
    });

    const n = this.rows.length;
    const d = FEATURE_NAMES.length;
    this.means = new Array(d).fill(0);
    this.stds = new Array(d).fill(1);

    for (let j = 0; j < d; j += 1) {
      const col = FEATURE_NAMES[j];
      const sum = this.rows.reduce((s, r) => s + r[col], 0);
      this.means[j] = sum / n;
      const variance = this.rows.reduce((s, r) => s + (r[col] - this.means[j]) ** 2, 0) / n;
      this.stds[j] = Math.sqrt(variance) || 1;
    }

    const normalizeRow = (r) =>
      FEATURE_NAMES.map((col, j) => (r[col] - this.means[j]) / this.stds[j]);

    // Deterministic 80/20 split (every 5th row in test set) to evaluate accuracy honestly
    const trainX = [];
    const trainY = [];
    const testX = [];
    const testY = [];

    this.rows.forEach((row, idx) => {
      const x = normalizeRow(row);
      if (idx % 5 === 0) {
        testX.push(x);
        testY.push(row.target);
      } else {
        trainX.push(x);
        trainY.push(row.target);
      }
    });

    const evalModel = fitLogisticRegression(trainX, trainY);
    let correct = 0;
    for (let i = 0; i < testX.length; i += 1) {
      let z = evalModel.b;
      for (let j = 0; j < d; j += 1) z += evalModel.w[j] * testX[i][j];
      const pred = sigmoid(z) >= 0.5 ? 1 : 0;
      if (pred === testY[i]) correct += 1;
    }
    this.testAccuracy = Number((correct / testX.length).toFixed(4));

    // Fit final model on all rows
    const allX = this.rows.map(normalizeRow);
    const allY = this.rows.map((r) => r.target);
    const fullModel = fitLogisticRegression(allX, allY);
    this.weights = fullModel.w;
    this.bias = fullModel.b;

    // Precompute dataset EDA summary (mirrors & upgrades Data_Analysis.ipynb)
    const positive = this.rows.filter((r) => r.target === 1);
    const negative = this.rows.filter((r) => r.target === 0);
    const avg = (arr, key) =>
      Number((arr.reduce((s, r) => s + r[key], 0) / (arr.length || 1)).toFixed(1));

    const cpCounts = [0, 1, 2, 3].map((cpType) => ({
      cp: cpType,
      total: this.rows.filter((r) => r.cp === cpType).length,
      diseasePositive: this.rows.filter((r) => r.cp === cpType && r.target === 1).length
    }));

    this.stats = {
      totalRecords: n,
      positiveCount: positive.length,
      negativeCount: negative.length,
      testAccuracy: this.testAccuracy,
      averagesByDiagnosis: {
        positive: {
          age: avg(positive, 'age'),
          trestbps: avg(positive, 'trestbps'),
          chol: avg(positive, 'chol'),
          thalach: avg(positive, 'thalach')
        },
        negative: {
          age: avg(negative, 'age'),
          trestbps: avg(negative, 'trestbps'),
          chol: avg(negative, 'chol'),
          thalach: avg(negative, 'thalach')
        }
      },
      chestPainBreakdown: cpCounts
    };

    this.loaded = true;
  }

  getDatasetStats() {
    if (!this.loaded) this.init();
    return this.stats;
  }

  predict(inputs) {
    if (!this.loaded) this.init();

    const x = FEATURE_NAMES.map((col, j) => (Number(inputs[col]) - this.means[j]) / this.stds[j]);
    let z = this.bias;
    for (let j = 0; j < x.length; j += 1) {
      z += this.weights[j] * x[j];
    }

    const probability = Number(sigmoid(z).toFixed(4));
    const prediction = probability >= 0.5 ? 1 : 0;
    let riskLevel = 'Low';
    if (probability >= 0.65) riskLevel = 'High';
    else if (probability >= 0.35) riskLevel = 'Moderate';

    const factors = [];
    if (inputs.trestbps >= 140) factors.push(`Elevated resting blood pressure (${inputs.trestbps} mm Hg)`);
    if (inputs.chol >= 240) factors.push(`High cholesterol (${inputs.chol} mg/dl)`);
    if (inputs.exang === 1) factors.push('Exercise-induced angina reported');
    if (inputs.oldpeak >= 2.0) factors.push(`Notable ST depression (oldpeak ${inputs.oldpeak})`);
    if (inputs.cp >= 1) factors.push('Non-zero chest pain classification');
    if (inputs.ca > 0) factors.push(`${inputs.ca} major vessel(s) colored by fluoroscopy`);
    if (factors.length === 0) factors.push('Major clinical markers fall within lower-risk ranges in the reference dataset');

    return {
      probability,
      prediction,
      riskLevel,
      modelAccuracy: this.testAccuracy,
      factors
    };
  }
}

module.exports = new HeartRiskService();
