/**
 * InferenceEngine.js
 * Decoupled Backward-Chaining Inference Engine with Explicit Conflict Resolution
 * and Interactive WHY / HOW Handbook Clause Explanation Generator.
 */
export class InferenceEngine {
  constructor(kbData) {
    this.rules = kbData.rules || [];
    this.courseGraph = kbData.courseGraph || {};
  }

  /**
   * Builds a unified working-memory fact base from NLPEngine.parse() output.
   */
  _buildFactBase(parsedInput) {
    const { entities, negationFlags, intentScores, rawText } = parsedInput;
    const topIntent = Object.keys(intentScores)[0] || 'prerequisite_check';
    const lowerText = rawText.toLowerCase();

    // Determine failed courses via negation flags or explicit "failed <COURSE>"
    const failedCourses = new Set();
    const passedCourses = new Set();

    entities.courses.forEach((course) => {
      const escaped = course.replace(/\s+/g, '\\s?');
      const failPattern = new RegExp(`(?:fail(?:ed)?|not\\s+pass(?:ed)?|miss(?:ed)?|sikupita|nimefail)\\s+${escaped}`, 'i');
      const passPattern = new RegExp(`(?:pass(?:ed)?|clear(?:ed)?|completed|nimepita)\\s+${escaped}`, 'i');

      const hasNegFlag = negationFlags.some(
        (f) => f.negated && f.token.toUpperCase().replace(/\s+/g, ' ') === course
      );

      if (failPattern.test(rawText) || hasNegFlag) {
        failedCourses.add(course);
      } else if (passPattern.test(rawText)) {
        passedCourses.add(course);
      }
    });

    // Primary target course (first course mentioned that wasn't explicitly listed as failed/passed, or first course overall)
    const targetCourse =
      entities.courses.find((c) => !failedCourses.has(c) && !passedCourses.has(c)) ||
      entities.courses[0] ||
      null;

    // Infer target course's failed prerequisites
    const targetCourseDef = targetCourse ? this.courseGraph[targetCourse] : null;
    const failedPrereqsForTarget = targetCourseDef
      ? targetCourseDef.prereqs.filter((p) => failedCourses.has(p))
      : [];

    const primaryGpa = entities.gpaValues.length > 0 ? entities.gpaValues[0] : null;
    const primaryMark = entities.markPercentages.length > 0 ? entities.markPercentages[0] : null;
    const primaryExamType = entities.examTypes[0] || null;

    // Timeline / Deadline checks
    let withinDeadlineDays = null;
    let lateSubmission = false;
    const dayMatch = rawText.match(/(\d+)\s*days?/i);
    if (dayMatch) {
      const days = parseInt(dayMatch[1], 10);
      if (days <= 14) withinDeadlineDays = days;
      else lateSubmission = true;
    }
    if (/\b(late|after deadline|missed deadline|month later|weeks later)\b/i.test(lowerText)) {
      lateSubmission = true;
    }

    // Semester duration checks
    let durationSemesters = null;
    const semMatch = rawText.match(/(\d+)\s*semesters?/i);
    const yrMatch = rawText.match(/(\d+)\s*years?/i);
    if (semMatch) durationSemesters = parseInt(semMatch[1], 10);
    else if (yrMatch) durationSemesters = parseInt(yrMatch[1], 10) * 2;

    return {
      topIntent,
      intentScores,
      targetCourse,
      allCourses: entities.courses,
      failedCourses: Array.from(failedCourses),
      passedCourses: Array.from(passedCourses),
      failedPrereqsForTarget,
      gpa: primaryGpa,
      mark: primaryMark,
      examType: primaryExamType,
      failedCount: entities.failedCount ?? failedCourses.size,
      medicalOrEmergency: entities.medicalOrEmergency,
      hasMissedExam: /\b(miss(?:ed)?|absent|did not sit|sikufanya)\b/i.test(lowerText),
      withinDeadlineDays,
      lateSubmission,
      failedSupplementary: /\bfail(?:ed)?\s+(?:my\s+)?(?:supp|supplementary)\b/i.test(lowerText),
      durationSemesters,
      hasCreditCarryOverQuery: /\b(carry\s*over|keep\s+credits|preserve|retain|credits)\b/i.test(lowerText),
      hasReentryQuery: /\b(re-?entry|resume|come\s+back|return|readmission)\b/i.test(lowerText),
      accreditedInstitution: entities.accreditedInstitution,
      minGrade: entities.letterGrades[0] || null
    };
  }

  /**
   * Backward-Chaining Goal Verification:
   * Recursively verifies whether a rule's antecedent clauses are satisfied by working memory
   * or sub-goals in the prerequisite graph.
   */
  _verifyAntecedent(rule, facts, subGoalTrace = []) {
    const ant = rule.antecedent;
    const keys = Object.keys(ant);
    if (keys.length === 0) return { satisfied: false, specificity: 0, subGoals: [] };

    let specificity = 0;

    for (const [key, expected] of Object.entries(ant)) {
      specificity++;

      switch (key) {
        case 'intent':
          if (facts.topIntent !== expected && (facts.intentScores[expected] || 0) < 0.35) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'course':
          if (facts.targetCourse !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'courseIn':
          if (!expected.includes(facts.targetCourse)) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'requires': {
          // Backward-chain through course prerequisite sub-goals
          const prereqStatus = expected.map((reqCourse) => {
            const isFailed = facts.failedCourses.includes(reqCourse);
            const isPassed = facts.passedCourses.includes(reqCourse);
            const status = isFailed ? 'FAILED' : isPassed ? 'PASSED' : 'UNVERIFIED_ASSUMED_MET';
            subGoalTrace.push({
              goal: `Verify prerequisite ${reqCourse} for ${facts.targetCourse}`,
              status
            });
            return { reqCourse, isFailed, isPassed };
          });
          // If any required prerequisite is explicitly failed, R01 shouldn't approve; R02 fires instead
          if (prereqStatus.some((p) => p.isFailed)) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;
        }

        case 'failedPrereqIn': {
          const matchedFailed = expected.filter((c) => facts.failedCourses.includes(c));
          if (matchedFailed.length === 0) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          specificity += matchedFailed.length;
          subGoalTrace.push({
            goal: `Backward-check failed prerequisite(s): ${matchedFailed.join(', ')}`,
            status: 'VIOLATED'
          });
          break;
        }

        case 'minGpa':
          if (facts.gpa === null || facts.gpa < expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'gpaMax':
          if (facts.gpa === null || facts.gpa > expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'markMin':
          if (facts.mark === null || facts.mark < expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'markMax':
          if (facts.mark === null || facts.mark > expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'examType':
          if (facts.examType !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'failedCountMax':
          if (facts.failedCount === 0 || facts.failedCount > expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'failedCountMin':
          if (facts.failedCount < expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'medicalOrEmergency':
          if (facts.medicalOrEmergency !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'hasMissedExam':
          if (facts.hasMissedExam !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'withinDeadlineDays':
          if (facts.withinDeadlineDays === null || facts.withinDeadlineDays > expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'lateSubmission':
          if (facts.lateSubmission !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'failedSupplementary':
          if (facts.failedSupplementary !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'durationSemestersMax':
          if (facts.durationSemesters === null || facts.durationSemesters > expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'durationSemestersMin':
          if (facts.durationSemesters === null || facts.durationSemesters < expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'hasCreditCarryOverQuery':
          if (facts.hasCreditCarryOverQuery !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'hasReentryQuery':
          if (facts.hasReentryQuery !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'accreditedInstitution':
          if (facts.accreditedInstitution !== expected) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;

        case 'minGrade': {
          const validGrades = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'];
          if (!facts.minGrade || !validGrades.includes(facts.minGrade)) {
            return { satisfied: false, specificity, subGoals: subGoalTrace };
          }
          break;
        }

        default:
          return { satisfied: false, specificity, subGoals: subGoalTrace };
      }
    }

    return { satisfied: true, specificity, subGoals: subGoalTrace };
  }

  /**
   * Computes full recursive prerequisite chain for 3D tree visualization.
   */
  tracePrerequisiteTree(courseCode, facts) {
    if (!courseCode || !this.courseGraph[courseCode]) return [];
    const chain = [];
    const visited = new Set();

    const walk = (code, depth = 0) => {
      if (visited.has(code) || !this.courseGraph[code]) return;
      visited.add(code);
      const node = this.courseGraph[code];

      let status = 'satisfied';
      if (code === courseCode) {
        status = facts.failedPrereqsForTarget.length > 0 || (facts.gpa !== null && facts.gpa < 2.0 && node.level === 3)
          ? 'blocked'
          : 'target';
      } else if (facts.failedCourses.includes(code)) {
        status = 'failed';
      } else if (facts.passedCourses.includes(code)) {
        status = 'passed';
      }

      chain.push({
        course: code,
        title: node.title,
        level: node.level,
        prereqs: node.prereqs,
        status,
        depth
      });

      node.prereqs.forEach((p) => walk(p, depth + 1));
    };

    walk(courseCode, 0);
    return chain;
  }

  /**
   * Explicit Conflict Resolution:
   * Priority 1: Highest Certainty Factor (CF)
   * Priority 2: Most Specific Antecedent (highest number of matched conditions)
   * Priority 3: Recency (latest rule index in kb.json)
   */
  _resolveConflicts(candidateMatches) {
    if (candidateMatches.length === 0) {
      return {
        winner: null,
        conflictLog: 'No domain rules matched the extracted facts.'
      };
    }

    if (candidateMatches.length === 1) {
      const only = candidateMatches[0];
      return {
        winner: only,
        conflictLog: `Single rule fired (${only.rule.id}, CF=${only.rule.cf}); no conflict resolution needed.`
      };
    }

    const sorted = [...candidateMatches].sort((a, b) => {
      if (b.rule.cf !== a.rule.cf) return b.rule.cf - a.rule.cf;
      if (b.specificity !== a.specificity) return b.specificity - a.specificity;
      return b.ruleIndex - a.ruleIndex;
    });

    const winner = sorted[0];
    const runnersUp = sorted.slice(1).map((m) => `${m.rule.id}(CF=${m.rule.cf},spec=${m.specificity})`);

    const hasActionConflict = new Set(sorted.map((m) => m.rule.consequent.action)).size > 1;
    const conflictType = hasActionConflict ? 'POLICY CONFLICT RESOLVED' : 'MULTIPLE RULES RANKED';

    const conflictLog =
      `${conflictType}: [${sorted.map((m) => m.rule.id).join(' vs ')}] -> Selected ${winner.rule.id} ` +
      `(CF=${winner.rule.cf}, specificity=${winner.specificity}) over ${runnersUp.join(', ')} ` +
      `via Highest-CF -> Specificity -> Recency.`;

    return { winner, conflictLog };
  }

  /**
   * Primary public API required by specification.
   * @param {object} parsedInput Output from NLPEngine.parse()
   * @returns {{ firedRules: Array<object>, resolvedAction: object, cf: number, explanationChain: object, conflictLog: string, prereqTree: Array<object>, facts: object }}
   */
  infer(parsedInput) {
    const facts = this._buildFactBase(parsedInput);
    const matchedCandidates = [];

    // Backward-chaining scan over rules matching the inferred goal/intent or target entities
    this.rules.forEach((rule, idx) => {
      const subGoals = [];
      const result = this._verifyAntecedent(rule, facts, subGoals);
      if (result.satisfied) {
        matchedCandidates.push({
          rule,
          ruleIndex: idx,
          specificity: result.specificity,
          subGoals
        });
      }
    });

    const { winner, conflictLog } = this._resolveConflicts(matchedCandidates);
    const prereqTree = this.tracePrerequisiteTree(facts.targetCourse, facts);

    if (!winner) {
      return {
        firedRules: [],
        resolvedAction: {
          action: 'clarify_query',
          decision: 'INSUFFICIENT_ACADEMIC_CONTEXT',
          message: 'Please specify a Karatina University course code (e.g., COM 316), exam type (supplementary/special/retake), or GPA/mark.'
        },
        cf: 0.4,
        conflictLog,
        prereqTree,
        facts,
        explanationChain: {
          why: 'None of the 28 handbook rules had all antecedent conditions satisfied by your query.',
          how: `Detected intent "${facts.topIntent}" with entities: courses=[${facts.allCourses.join(', ')}], GPA=${facts.gpa ?? 'N/A'}, mark=${facts.mark ?? 'N/A'}.`,
          clause: 'Handbook §1.0 (General Academic Advising)'
        }
      };
    }

    const r = winner.rule;
    const firedRules = matchedCandidates.map((m) => ({
      id: m.rule.id,
      category: m.rule.category,
      action: m.rule.consequent.action,
      cf: m.rule.cf,
      specificity: m.specificity,
      clause: m.rule.clause
    }));

    // Interactive WHY / HOW explanation citing exact handbook clause
    const explanationChain = {
      why: `Rule ${r.id} (${r.category.toUpperCase()}) fired because antecedent ${JSON.stringify(r.antecedent)} matched your academic query facts.`,
      how:
        (winner.subGoals.length > 0
          ? `Backward-Chaining Trace: ${winner.subGoals.map((sg) => `${sg.goal} [${sg.status}]`).join(' -> ')}. `
          : '') + `${r.consequent.message}`,
      clause: r.clause,
      conflictResolution: conflictLog
    };

    return {
      firedRules,
      resolvedAction: r.consequent,
      cf: r.cf,
      conflictLog,
      prereqTree,
      facts,
      explanationChain
    };
  }
}