import { RequestError } from '../http-errors.js';

export function parseMatchResult(text) {
  try {
    const result = JSON.parse(text);
    if (typeof result.matchScore !== 'number' || !Number.isFinite(result.matchScore) ||
        result.matchScore < 0 || result.matchScore > 100) {
      throw new Error('Invalid score');
    }
    const output = { matchScore: Math.round(result.matchScore) };
    for (const key of ['matchedSkills', 'skillGaps', 'talkingPoints', 'suggestedQuestions']) {
      if (!Array.isArray(result[key]) || !result[key].every((item) => typeof item === 'string')) {
        throw new Error('Invalid match list');
      }
      output[key] = result[key].map((item) => item.trim()).filter(Boolean);
    }
    return output;
  } catch {
    throw new RequestError(502, 'AI returned an incomplete match. Try analyzing the job again.');
  }
}
