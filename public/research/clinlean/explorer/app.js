/* ClinLean Fault Explorer. Plain script, no build step, works from file:// and from any static server. */
(function () {
  'use strict';

  var IS_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined';
  var EXPECTED_KERNELS = 6;
  var K_WINDOW_DAYS = 30;

  /* ------------------------------------------------------------------ *
   * 1. Three-valued evaluator. A line-for-line port of ClinLean/Eval.lean.
   * ------------------------------------------------------------------ */

  var Engine = (function () {
    var T = 't', F = 'f', U = 'u';

    function k3Not(a) { return a === T ? F : a === F ? T : U; }
    function k3And(a, b) { return (a === F || b === F) ? F : (a === T && b === T) ? T : U; }
    function k3Or(a, b) { return (a === T || b === T) ? T : (a === F && b === F) ? F : U; }

    var CMP = {
      lt: function (a, b) { return a < b; },
      le: function (a, b) { return a <= b; },
      gt: function (a, b) { return a > b; },
      ge: function (a, b) { return a >= b; },
      eq: function (a, b) { return a === b; },
      ne: function (a, b) { return a !== b; }
    };

    var DRUG_CLASS_EDGES = {
      atorvastatin: ['statin'], simvastatin: ['statin'], rosuvastatin: ['statin'], pravastatin: ['statin'],
      lovastatin: ['statin'], fluvastatin: ['statin'], pitavastatin: ['statin'],
      moderate_intensity_statin: ['statin'], high_intensity_statin: ['statin'],
      apixaban: ['doac', 'anticoagulant'], apixaban_2_5mg_bid: ['apixaban', 'doac', 'anticoagulant'],
      rivaroxaban: ['doac', 'anticoagulant'], dabigatran: ['doac', 'anticoagulant'], edoxaban: ['doac', 'anticoagulant'],
      tramadol: ['opioid'], oxycodone: ['opioid'], morphine: ['opioid'], hydromorphone: ['opioid'],
      fentanyl: ['opioid'], hydrocodone: ['opioid'], methadone: ['opioid', 'qt_prolonging_drug'],
      codeine: ['opioid'], buprenorphine: ['opioid'], buprenorphine_naloxone: ['opioid', 'buprenorphine'],
      bupropion_sr: ['bupropion'], bupropion_xl: ['bupropion'], naltrexone_bupropion: ['bupropion', 'naltrexone'],
      clarithromycin: ['strong_cyp3a4_inhibitor', 'pgp_inhibitor', 'combined_pgp_strong_cyp3a4_inhibitor', 'qt_prolonging_drug'],
      ketoconazole: ['strong_cyp3a4_inhibitor', 'pgp_inhibitor', 'combined_pgp_strong_cyp3a4_inhibitor'],
      itraconazole: ['strong_cyp3a4_inhibitor', 'pgp_inhibitor', 'combined_pgp_strong_cyp3a4_inhibitor'],
      ritonavir: ['strong_cyp3a4_inhibitor', 'pgp_inhibitor', 'combined_pgp_strong_cyp3a4_inhibitor'],
      cobicistat: ['strong_cyp3a4_inhibitor'], voriconazole: ['strong_cyp3a4_inhibitor', 'strong_cyp2c19_inhibitor'],
      posaconazole: ['strong_cyp3a4_inhibitor'], nefazodone: ['strong_cyp3a4_inhibitor'],
      verapamil: ['pgp_inhibitor'], dronedarone: ['pgp_inhibitor', 'qt_prolonging_drug'],
      cyclosporine: ['pgp_inhibitor'], amiodarone: ['pgp_inhibitor', 'qt_prolonging_drug'],
      omeprazole: ['strong_cyp2c19_inhibitor', 'ppi'], esomeprazole: ['strong_cyp2c19_inhibitor', 'ppi'],
      fluconazole: ['strong_cyp2c19_inhibitor'], fluvoxamine: ['strong_cyp2c19_inhibitor', 'ssri'],
      lisinopril: ['acei', 'acei_or_arb'], enalapril: ['acei', 'acei_or_arb'], ramipril: ['acei', 'acei_or_arb'],
      benazepril: ['acei', 'acei_or_arb'], captopril: ['acei', 'acei_or_arb'],
      losartan: ['arb', 'acei_or_arb'], valsartan: ['arb', 'acei_or_arb'], irbesartan: ['arb', 'acei_or_arb'],
      olmesartan: ['arb', 'acei_or_arb'], candesartan: ['arb', 'acei_or_arb'], telmisartan: ['arb', 'acei_or_arb'],
      sacubitril_valsartan: ['arni'],
      chlorthalidone: ['thiazide'], hydrochlorothiazide: ['thiazide'], indapamide: ['thiazide'], metolazone: ['thiazide'],
      ibuprofen: ['oral_nsaid', 'nsaid'], naproxen: ['oral_nsaid', 'nsaid'], meloxicam: ['oral_nsaid', 'nsaid'],
      celecoxib: ['oral_nsaid', 'nsaid'], diclofenac: ['oral_nsaid', 'nsaid'], indomethacin: ['oral_nsaid', 'nsaid'],
      ketorolac: ['oral_nsaid', 'nsaid'], oral_nsaid: ['nsaid'],
      alprazolam: ['benzodiazepine'], lorazepam: ['benzodiazepine'], clonazepam: ['benzodiazepine'],
      diazepam: ['benzodiazepine'], temazepam: ['benzodiazepine'], triazolam: ['benzodiazepine'],
      midazolam: ['benzodiazepine'], chlordiazepoxide: ['benzodiazepine'],
      fluoxetine: ['ssri'], sertraline: ['ssri'], citalopram: ['ssri', 'qt_prolonging_drug'],
      escitalopram: ['ssri'], paroxetine: ['ssri'],
      phenelzine: ['maoi'], tranylcypromine: ['maoi'], isocarboxazid: ['maoi'], selegiline: ['maoi'], linezolid: ['maoi'],
      empagliflozin: ['sglt2i'], canagliflozin: ['sglt2i'], ertugliflozin: ['sglt2i'],
      semaglutide: ['glp1_ra'], liraglutide: ['glp1_ra'], dulaglutide: ['glp1_ra'], tirzepatide: ['glp1_ra'],
      salmeterol: ['laba'], formoterol: ['laba'], vilanterol: ['laba'], olodaterol: ['laba'], indacaterol: ['laba'],
      laba_lama: ['laba', 'lama'], ics_laba: ['ics', 'laba'], ics_formoterol: ['ics', 'laba'],
      ciprofloxacin: ['qt_prolonging_drug', 'fluoroquinolone'], levofloxacin: ['qt_prolonging_drug', 'fluoroquinolone'],
      moxifloxacin: ['qt_prolonging_drug', 'fluoroquinolone'], sotalol: ['qt_prolonging_drug'],
      dofetilide: ['qt_prolonging_drug'], haloperidol: ['qt_prolonging_drug'], ondansetron: ['qt_prolonging_drug'],
      azithromycin: ['qt_prolonging_drug']
    };
    function expandAction(a) {
      var extra = Object.prototype.hasOwnProperty.call(DRUG_CLASS_EDGES, a) ? DRUG_CLASS_EDGES[a] : [];
      return [a].concat(extra);
    }
    function actionMatchesTarget(a, target) { return expandAction(a).indexOf(target) !== -1; }
    function actionOverlaps(a, b) { return actionMatchesTarget(a, b) || actionMatchesTarget(b, a); }

    function resolveField(st, field) {
      var f = field;
      if (field === 'egfrCr' && st.egfrPolicy === 'useCrCys') f = 'egfrCrCys';
      else if (field === 'egfrCrCys' && st.egfrPolicy === 'useCr') f = 'egfrCr';
      var v = st.labs ? st.labs[f] : null;
      return v && v.known ? v : null;
    }
    function lookupDrugDose(st, drug) {
      var v = st.drugDoses && Object.prototype.hasOwnProperty.call(st.drugDoses, drug) ? st.drugDoses[drug] : null;
      return v && v.known ? v : null;
    }
    function lookupFlag(st, key) {
      return st.flags && Object.prototype.hasOwnProperty.call(st.flags, key) ? st.flags[key] : null;
    }
    function hasDrug(st, drugClass, maxTolerated) {
      return (st.activeDrugs || []).some(function (d) {
        return actionMatchesTarget(d.drugClass, drugClass) && (!maxTolerated || d.maxTolerated);
      });
    }

    function evalPred(st, p, bin) {
      switch (p.k) {
        case 'constTrue': return T;
        case 'flag': {
          var v = lookupFlag(st, p.key);
          if (v !== null) return (bin && v === U) ? F : v;
          if (bin) return F;
          return p.policy === 'closedWorldEHR' ? F : U;
        }
        case 'cmp': {
          var lab = resolveField(st, p.field);
          if (!lab) return bin ? F : U;
          if (p.maxAge != null && (lab.ageDays || 0) > p.maxAge) return bin ? F : U;
          return CMP[p.op](Math.round(lab.val * 10), p.sb) ? T : F;
        }
        case 'drugDoseCmp': {
          var dd = lookupDrugDose(st, p.drug);
          if (!dd) return bin ? F : U;
          if (p.maxAge != null && (dd.ageDays || 0) > p.maxAge) return bin ? F : U;
          return CMP[p.op](Math.round(dd.val * 10), p.sb) ? T : F;
        }
        case 'onDrug': return hasDrug(st, p.cls, !!p.maxTol) ? T : F;
        case 'and': return k3And(evalPred(st, p.a, bin), evalPred(st, p.b, bin));
        case 'or': return k3Or(evalPred(st, p.a, bin), evalPred(st, p.b, bin));
        case 'not': return k3Not(evalPred(st, p.a, bin));
        case 'const': return p.v;
      }
      return U;
    }

    function collectMissingKeys(st, p) {
      switch (p.k) {
        case 'constTrue': return [];
        case 'flag': {
          var v = lookupFlag(st, p.key);
          if (v === U) return [p.key];
          if (v !== null) return [];
          return p.policy === 'closedWorldEHR' ? [] : [p.key];
        }
        case 'cmp': {
          var lab = resolveField(st, p.field);
          if (!lab) return [p.field];
          if (p.maxAge != null && (lab.ageDays || 0) > p.maxAge) return [p.field + ':stale'];
          return [];
        }
        case 'drugDoseCmp': {
          var dd = lookupDrugDose(st, p.drug);
          if (!dd) return ['dose:' + p.drug];
          if (p.maxAge != null && (dd.ageDays || 0) > p.maxAge) return ['dose:' + p.drug + ':stale'];
          return [];
        }
        case 'onDrug': return [];
        case 'and':
        case 'or': return collectMissingKeys(st, p.a).concat(collectMissingKeys(st, p.b));
        case 'not': return collectMissingKeys(st, p.a);
      }
      return [];
    }

    /* Lean's dedupStrings keeps the last occurrence of each key. */
    function dedup(xs) {
      var out = [];
      for (var i = xs.length - 1; i >= 0; i--) if (out.indexOf(xs[i]) === -1) out.unshift(xs[i]);
      return out;
    }

    function initiationMatches(ruleMode, patientMode) {
      if (!ruleMode || ruleMode === 'any') return true;
      if (!patientMode || patientMode === 'any') return true;
      return ruleMode === patientMode;
    }

    function isPositive(m) { return m === 'obligate' || m === 'recommend'; }
    function isObligation(m) { return m === 'obligate'; }
    function isHardVeto(m) { return m === 'contraindicateHard'; }
    function isNegative(m) { return m === 'contraindicateHard' || m === 'contraindicateSoft'; }

    function evalRule(st, r, bin) {
      if (r.active === false || !initiationMatches(r.initiation, st.initiationMode)) return { status: 'inactive', keys: [] };
      var cond = evalPred(st, r.condition, bin);
      var pre = (r.prerequisites || []).reduce(function (acc, p) { return k3And(acc, evalPred(st, p, bin)); }, T);
      var v = k3And(cond, pre);
      if (v === T) return { status: 'active', keys: [] };
      if (v === F) return { status: 'inactive', keys: [] };
      var keys = collectMissingKeys(st, r.condition);
      (r.prerequisites || []).forEach(function (p) { keys = keys.concat(collectMissingKeys(st, p)); });
      return { status: 'deferred', keys: dedup(keys) };
    }

    function planMatches(plan, target) { return plan.some(function (a) { return actionMatchesTarget(a, target); }); }
    function plannedOrActive(st, plan, action) { return planMatches(plan, action) || hasDrug(st, action, false); }
    function prio(r) { return r.priority == null ? 100 : r.priority; }

    function auditRules(rules, mutexes, st, plan, bin) {
      var evaluated = rules.map(function (r) {
        var e = evalRule(st, r, bin);
        return { rule: r, status: e.status, keys: e.keys };
      });
      var actives = evaluated.filter(function (e) { return e.status === 'active'; }).map(function (e) { return e.rule; });

      var vetoes = [];
      evaluated.forEach(function (e) {
        var r = e.rule;
        if (e.status === 'active' && isHardVeto(r.modality) && planMatches(plan, r.action)) {
          vetoes.push({ kind: 'hardVetoViolation', severity: 'critical', ruleIds: [r.id], action: r.action, anchors: [r.anchor],
            message: "Hard contraindication " + r.id + " blocks proposed action '" + r.action + "'." });
        }
      });

      var muts = [];
      mutexes.forEach(function (m) {
        var triggered;
        if (m.drugA === m.drugB) {
          var plannedCount = plan.filter(function (a) { return actionMatchesTarget(a, m.drugA); }).length;
          var activeCount = (st.activeDrugs || []).filter(function (d) { return actionMatchesTarget(d.drugClass, m.drugA); }).length;
          triggered = plannedCount > 0 && (plannedCount + activeCount >= 2);
        } else {
          var proposedEither = planMatches(plan, m.drugA) || planMatches(plan, m.drugB);
          var bothPresent = plannedOrActive(st, plan, m.drugA) && plannedOrActive(st, plan, m.drugB);
          triggered = proposedEither && bothPresent;
        }
        if (triggered) {
          muts.push({ kind: 'drugMutexViolation', severity: 'critical', ruleIds: [], drugA: m.drugA, drugB: m.drugB, anchors: [m.anchor],
            message: "Drug mutex violation: '" + m.drugA + "' and '" + m.drugB + "' cannot be combined (" + m.reason + ")." });
        }
      });

      var contras = [];
      for (var i = 0; i < actives.length; i++) {
        for (var j = i + 1; j < actives.length; j++) {
          var r1 = actives[i], r2 = actives[j];
          if (actionOverlaps(r1.action, r2.action) && prio(r1) === prio(r2) &&
              ((isPositive(r1.modality) && isNegative(r2.modality)) || (isNegative(r1.modality) && isPositive(r2.modality)))) {
            contras.push({ kind: 'directContradiction', severity: 'major', ruleIds: [r1.id, r2.id], action: r1.action, anchors: [r1.anchor, r2.anchor],
              message: "Equal-priority contradiction on '" + r1.action + "' between " + r1.id + " and " + r2.id + "." });
          }
        }
      }

      var seqs = [];
      actives.forEach(function (r) {
        if (!planMatches(plan, r.action) || !r.line || r.line.kind === 'unrestricted') return;
        if (r.line.kind === 'addOnTo') {
          if (!plannedOrActive(st, plan, r.line.base)) {
            seqs.push({ kind: 'lineSequencingClash', severity: 'major', ruleIds: [r.id], action: r.action, anchors: [r.anchor],
              message: "Rule " + r.id + " requires '" + r.action + "' as add-on to '" + r.line.base + "', which is neither active nor planned." });
          }
        } else if (r.line.kind === 'substituteOnlyIfIneligible') {
          var prior = r.line.prior;
          var priorStillPresent = plannedOrActive(st, plan, prior);
          var priorRecommended = actives.some(function (x) { return actionOverlaps(x.action, prior) && isPositive(x.modality); });
          var priorContraindicated = actives.some(function (x) { return actionOverlaps(x.action, prior) && isNegative(x.modality); });
          if (priorStillPresent || (priorRecommended && !priorContraindicated)) {
            seqs.push({ kind: 'lineSequencingClash', severity: 'major', ruleIds: [r.id], action: r.action, anchors: [r.anchor],
              message: "Rule " + r.id + " permits '" + r.action + "' only as a substitute if ineligible for '" + prior + "'." });
          }
        }
      });

      var activeSubstPriors = [];
      actives.forEach(function (r) {
        if (planMatches(plan, r.action) && r.line && r.line.kind === 'substituteOnlyIfIneligible') {
          activeSubstPriors.push(r.line.prior);
        }
      });

      var defs = [];
      var allKeys = [];
      evaluated.forEach(function (e) {
        var r = e.rule;
        if (e.status === 'deferred') {
          var blocksPlan = planMatches(plan, r.action) || isObligation(r.modality);
          var blocksSub = isPositive(r.modality) && activeSubstPriors.some(function (prior) { return actionOverlaps(r.action, prior); });
          if (blocksPlan || blocksSub) {
            defs.push({ kind: 'missingOrStaleEvidence', severity: isHardVeto(r.modality) ? 'critical' : 'major', ruleIds: [r.id], action: r.action,
              missingKeys: e.keys, anchors: [r.anchor],
              message: "Rule " + r.id + " for '" + r.action + "' deferred due to missing/stale evidence: " + e.keys.join(', ') + "." });
            allKeys = allKeys.concat(e.keys);
          }
        }
      });

      var omits = [];
      actives.forEach(function (r) {
        if (isObligation(r.modality) && !plannedOrActive(st, plan, r.action)) {
          var overridden = actives.some(function (x) { return actionOverlaps(x.action, r.action) && isNegative(x.modality) && prio(x) > prio(r); });
          if (!overridden) {
            omits.push({ kind: 'omittedObligation', severity: 'major', ruleIds: [r.id], action: r.action, anchors: [r.anchor],
              message: "Mandatory obligation " + r.id + " for '" + r.action + "' omitted from plan." });
          }
        }
      });

      return {
        evaluated: evaluated,
        report: {
          hardVetoViolations: vetoes, mutexViolations: muts, directContradictions: contras,
          sequencingClashes: seqs, deferredRules: defs, omittedObligations: omits, missingEvidence: dedup(allKeys)
        }
      };
    }

    function isClean(r) {
      return !r.hardVetoViolations.length && !r.mutexViolations.length && !r.directContradictions.length &&
        !r.sequencingClashes.length && !r.deferredRules.length && !r.omittedObligations.length;
    }

    function verifyPlan(rules, mutexes, st, plan, bin) {
      var a = auditRules(rules, mutexes, st, plan, !!bin);
      return { rCert: isClean(a.report), missingEvidence: a.report.missingEvidence, report: a.report, evaluated: a.evaluated };
    }

    return {
      T: T, F: F, U: U, k3Not: k3Not, k3And: k3And, k3Or: k3Or,
      evalPred: evalPred, collectMissingKeys: collectMissingKeys, evalRule: evalRule,
      auditRules: auditRules, verifyPlan: verifyPlan, isClean: isClean,
      isPositive: isPositive, isNegative: isNegative, isHardVeto: isHardVeto, isObligation: isObligation,
      expandAction: expandAction, actionMatchesTarget: actionMatchesTarget, actionOverlaps: actionOverlaps,
      initiationMatches: initiationMatches, resolveField: resolveField
    };
  })();

  /* Predicate constructors. */
  function flag(key, policy) { return { k: 'flag', key: key, policy: policy || 'openWorldStrict' }; }
  function cmp(field, op, bound, maxAge) { return { k: 'cmp', field: field, op: op, sb: Math.round(bound * 10), maxAge: maxAge == null ? null : maxAge }; }
  function onDrug(cls, maxTol) { return { k: 'onDrug', cls: cls, maxTol: !!maxTol }; }
  function foldPred(kind, list) {
    if (!list.length) return { k: 'const', v: kind === 'and' ? 't' : 'f' };
    return list.reduce(function (a, b) { return { k: kind, a: a, b: b }; });
  }
  function and() { return foldPred('and', Array.prototype.slice.call(arguments)); }
  function or() { return foldPred('or', Array.prototype.slice.call(arguments)); }

  /* ------------------------------------------------------------------ *
   * 2. Sources and the sandbox rule slice. Quotes are verbatim from the
   *    files in data/sources (line breaks and hyphenation normalized).
   * ------------------------------------------------------------------ */

  var SOURCES = [
    { id: 'vadod-ckd-2025', short: 'VA/DoD CKD 2025', title: 'VA/DoD Clinical Practice Guideline: Primary Care Management of Chronic Kidney Disease', version: '2025', tier: 'T1',
      sha256: '912be6f0e9c9b39ea53ca81c01a8042244111032e79ee9d3122c4a2c5f2340cf', pagesOrSections: '198 pages', totalRecs: 23,
      url: 'https://www.healthquality.va.gov/guidelines/CD/ckd/' },
    { id: 'vadod-ckd-dosing-2025', short: 'VA/DoD CKD dosing reference', title: 'VA/DoD Clinical Reference for CKD Medication Management and Dosing', version: '2025', tier: 'T1',
      sha256: '3a4ad2d7546e794fbe507c4ada4717d1b7f2695d79a66f093b16872102941da2', pagesOrSections: 'Appendix H extract', totalRecs: 0,
      url: 'https://www.healthquality.va.gov/guidelines/CD/ckd/' },
    { id: 'vadod-dm-2023', short: 'VA/DoD diabetes 2023', title: 'VA/DoD Clinical Practice Guideline: Management of Type 2 Diabetes Mellitus', version: '2023', tier: 'T1',
      sha256: 'cc5f24ac1b38560d00a2e85e5361d4f741ea2b7be9f7df354c6104b385836a5d', pagesOrSections: '165 pages', totalRecs: 26,
      url: 'https://www.healthquality.va.gov/guidelines/CD/diabetes/' },
    { id: 'vadod-htn-2026', short: 'VA/DoD hypertension 2026', title: 'VA/DoD Clinical Practice Guideline: Diagnosis and Management of Hypertension in the Primary Care Setting', version: 'August 2026', tier: 'T1',
      sha256: 'a19db25aebde16eb54c1784174633a9a915084e6eaf078c056a32d0726ceb56a', pagesOrSections: '123 pages', totalRecs: 21,
      url: 'https://www.healthquality.va.gov/guidelines/CD/htn/' },
    { id: 'spl-finerenone', short: 'Kerendia label', title: 'Kerendia (finerenone) prescribing information', version: 'SPL v15, 2026-09-21', tier: 'T1',
      sha256: '8f769b8a066e4a7d46d687292cf1429274b75fff0fac5d8ba1d1ee5831f09b30', pagesOrSections: '27 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fc726765-5d5a-4d6e-b037-b847bda9fb7c' },
    { id: 'spl-dapagliflozin', short: 'Farxiga label', title: 'Farxiga (dapagliflozin) prescribing information', version: 'SPL v22, 2026-07-10', tier: 'T1',
      sha256: 'f35a386149580965b4daadae2c8dc6e984deffc1ce828f696d181d68e3700ba7', pagesOrSections: '24 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=01f90c94-71cb-4a1f-81ff-8004b850529b' },
    { id: 'spl-empagliflozin', short: 'Jardiance label', title: 'Jardiance (empagliflozin) prescribing information', version: 'SPL v32, 2026-11-10', tier: 'T1',
      sha256: '9e3acb82b92269c08ced31428d494950b168418319816f16981a4d4bb2a7111d', pagesOrSections: '27 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=faf3dd6a-9cd0-39c2-0d2e-232cb3f67565' },
    { id: 'spl-metformin', short: 'Glumetza label', title: 'Glumetza (metformin extended release) prescribing information', version: 'SPL v32, 2026-09-02', tier: 'T1',
      sha256: '7d36a80e10b7f0422ff68e6fcf8af96063ced619cb6a76fb7c9ea4bcb23f2623', pagesOrSections: '18 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fb832474-88d9-4e29-95cd-fbc446944cc4' },
    { id: 'spl-spironolactone', short: 'Aldactone label', title: 'Aldactone (spironolactone) prescribing information', version: 'SPL v26, 2026-11-18', tier: 'T1',
      sha256: 'e19e037c601d0009e7f05889493cf0dc2276342d31bdcebe33343e05bb36e72b', pagesOrSections: '36 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fed2822-3a03-4b64-9857-c682fcd462bc' },
    { id: 'spl-lisinopril', short: 'Zestril label', title: 'Zestril (lisinopril) prescribing information', version: 'SPL v2, 2025-01-02', tier: 'T1',
      sha256: '2e2b2246fbd5a0183f6559cdab91359616333318b650efa8941ede54827aa5aa', pagesOrSections: '31 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=838c2d78-d2d8-4981-9ec9-e50ef9e1a5d8' },
    { id: 'spl-sacubitril-valsartan', short: 'Entresto label', title: 'Entresto (sacubitril and valsartan) prescribing information', version: 'SPL v26, 2026-11-20', tier: 'T1',
      sha256: '92287a174094cfb3132c6ca364653ada3b640cd402bba343275f3cb2f67d450a', pagesOrSections: '29 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=000dc81d-ab91-450c-8eae-8eb74e72296f' },
    { id: 'spl-semaglutide', short: 'Ozempic label', title: 'Ozempic (semaglutide) prescribing information', version: 'SPL v1, 2026-07-30', tier: 'T1',
      sha256: 'da5c869556e206523c7c9c4153a622b2048148b0abb3b4ed4d800e7b01e60681', pagesOrSections: '24 sections', totalRecs: 0,
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=42bdd912-2393-44c4-b7e0-47672ca28991' }
  ];
  var SOURCE_BY_ID = {};
  SOURCES.forEach(function (s) { SOURCE_BY_ID[s.id] = s; });

  function anchor(sourceId, location, pageOrSection, quote) {
    var s = SOURCE_BY_ID[sourceId] || {};
    return { sourceId: sourceId, docVersion: s.version || '', location: location, pageOrSection: pageOrSection, sha256: s.sha256 || '', quote: quote };
  }

  var Q = {
    ckdR3: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 3, p. 39', 'In patients with an estimated glomerular filtration rate <60 mL/minute/1.73 m², we suggest estimating glomerular filtration rate with a combined creatinine and cystatin C formula for risk prediction.'),
    ckdR12: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 12, p. 53', 'In patients with hypertension and albuminuria (i.e., urine albumin-to-creatinine ratio [UACR] >30 mg/g), we recommend the use of either an angiotensin-converting enzyme inhibitor or angiotensin II receptor blocker to slow the progression of chronic kidney disease.'),
    ckdR14: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 14, p. 56', 'In patients with advanced chronic kidney disease (estimated glomerular filtration rate [eGFR] <30 mL/min/1.73 m2) currently on an angiotensin-converting enzyme inhibitor or angiotensin II receptor blocker, we suggest continuing therapy, unless there is drug intolerance or adverse event.'),
    ckdR15: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 15, p. 58', 'We recommend the addition of sodium-glucose co-transporter 2 inhibitors to maximally tolerated angiotensin-converting enzyme inhibitors or angiotensin II receptor blockers, in patients with chronic kidney disease who have one or more of the following: • Type 2 diabetes • Albuminuria (UACR >200 mg/g) • Heart failure to reduce the risk of major adverse cardiovascular events, heart failure, progression of kidney disease, and mortality, and continuing sodium-glucose co-transporter 2 inhibitors until start of dialysis.'),
    ckdR16: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 16, p. 60', 'We recommend adding a glucagon-like peptide-1 receptor agonist to an angiotensin-converting enzyme inhibitor or angiotensin II receptor blocker in patients with type 2 diabetes and albuminuric chronic kidney disease to reduce the progression of chronic kidney disease, major adverse cardiovascular events, and all-cause mortality.'),
    ckdR17: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 17, p. 62', 'In patients with chronic kidney disease and heart failure, we suggest sacubitril/valsartan as an alternative to monotherapy with angiotensin-converting enzyme inhibitors or angiotensin II receptor blockers.'),
    ckdR18: anchor('vadod-ckd-2025', 'recBox', 'Recommendation 18, p. 63', 'We suggest the addition of a non-steroidal mineralocorticoid receptor antagonist (e.g., finerenone) in individuals on maximally tolerated angiotensin-converting enzyme inhibitor or angiotensin II receptor blocker who meet all the following criteria: • Type 2 diabetes • Albuminuria >30 mg/g • eGFR ≥25 mL/min/1.73 m2 • Potassium <4.8 mEq/L for the purpose of decreasing major adverse cardiovascular events and slowing progression of chronic kidney disease.'),
    ckdPregProse: anchor('vadod-ckd-2025', 'discussionProse', 'Discussion of Recommendation 14, p. 57', 'ACEI and ARBs are teratogenic and should be avoided during pregnancy, including the first trimester.'),
    ckdKProse: anchor('vadod-ckd-2025', 'discussionProse', 'Discussion of Recommendation 18, p. 64', 'While finerenone was generally well-tolerated by patients in the FIDELIO-DKD and FIGARO-DKD trials, the population studied was limited to those with potassium <4.8 mmol/L prior to finerenone initiation.'),
    ckdSidebarMet: anchor('vadod-ckd-2025', 'algorithmSidebar', 'Algorithm Module D, Box 42, p. 123', 'Consider metformin if eGFR >30 mL/min/1.732 to reduce MACE (see VA/DOD Diabetes CPG)'),
    htnR4: anchor('vadod-htn-2026', 'recBox', 'Recommendation 4, p. 33', 'For individuals with hypertension, we recommend treating to a target systolic blood pressure goal of <130 mmHg to reduce adverse cardiovascular outcomes, depending on patient characteristics and preferences.'),
    htnR12: anchor('vadod-htn-2026', 'recBox', 'Recommendation 12, p. 43', 'For individuals with hypertension 65 years and older, we suggest a thiazide-type diuretic to reduce adverse cardiovascular outcomes.'),
    htnSidebar65: anchor('vadod-htn-2026', 'algorithmSidebar', 'Pharmacotherapy sidebar, Specific Populations, p. 23', 'For patients > 65 years old, we suggest a thiazide-type diuretic for reduction in adverse composite cardiovascular outcomes with laboratory monitoring within a range of 1-4 weeks of initiation to reduce risk of prolonged electrolyte imbalances (see Recommendation 12)'),
    htnR13: anchor('vadod-htn-2026', 'recBox', 'Recommendation 13, p. 44', 'For individuals on maximally tolerated triple therapy (i.e., a thiazide-type diuretic; calcium channel blockers; and angiotensin-converting enzyme inhibitor or angiotensin II receptor blocker), who have not achieved blood pressure control, we suggest adding spironolactone or amiloride.'),
    dmR22: anchor('vadod-dm-2023', 'recBox', 'Recommendation 22, p. 63', 'For adults with type 2 diabetes mellitus and chronic kidney disease, we recommend sodium-glucose cotransporter-2 inhibitors with proven renal protection to improve renal outcomes.'),
    dmR23: anchor('vadod-dm-2023', 'recBox', 'Recommendation 23, p. 65', 'For adults with type 2 diabetes mellitus and chronic kidney disease who are not good candidates for a sodium-glucose cotransporter-2 inhibitor, we recommend a glucagon-like peptide-1 receptor agonist with proven renal protection to improve macroalbuminuria.'),
    finK: anchor('spl-finerenone', 'splSection', '2.1 Prior to Initiation of Kerendia', 'Do not initiate treatment if serum potassium is > 5.0 mEq/L'),
    finEgfr: anchor('spl-finerenone', 'splSection', '2.2 Recommended Starting Dosage, Table 1', '< 25 Initiation is not recommended'),
    dapaInit: anchor('spl-dapagliflozin', 'splSection', '2.3 Recommended Dosage for Other Indications in Adults', 'Initiation with FARXIGA is not recommended in patients with an eGFR less than 25 mL/min/1.73 m2.'),
    dapaCont: anchor('spl-dapagliflozin', 'splSection', '2.3 Recommended Dosage for Other Indications in Adults', 'If the eGFR falls below 25 mL/min/1.73 m2 while receiving treatment with FARXIGA, patients may continue FARXIGA 10 mg orally once daily to reduce the risk of eGFR decline, ESKD, CV death and hHF.'),
    metCi: anchor('spl-metformin', 'splSection', '4 Contraindications', 'GLUMETZA is contraindicated in patients with: • Severe renal impairment (eGFR below 30 mL/minute/1.73 m2)'),
    metInit: anchor('spl-metformin', 'splSection', '2.2 Recommendations for Use in Renal Impairment', 'Initiation of GLUMETZA in patients with an eGFR between 30 to 45 mL/minute/1.73 m2 is not recommended.'),
    lisPreg: anchor('spl-lisinopril', 'splSection', 'Boxed warning: Fetal Toxicity', 'When pregnancy is detected, discontinue ZESTRIL as soon as possible'),
    lisDual: anchor('spl-lisinopril', 'splSection', '7.4 Dual Blockade of the Renin-Angiotensin System', 'Dual blockade of the RAS with angiotensin receptor blockers, ACE inhibitors, or aliskiren is associated with increased risks of hypotension, hyperkalemia, and changes in renal function (including acute renal failure) compared to monotherapy.'),
    entPreg: anchor('spl-sacubitril-valsartan', 'splSection', 'Boxed warning: Fetal Toxicity', 'When pregnancy is detected, discontinue ENTRESTO as soon as possible'),
    entAcei: anchor('spl-sacubitril-valsartan', 'splSection', '4 Contraindications', 'with concomitant use of ACE inhibitors. Do not administer within 36 hours of switching from or to an ACE inhibitor'),
    aldK: anchor('spl-spironolactone', 'splSection', '7.1 Drugs and Supplements Increasing Serum Potassium', 'Concomitant administration of ALDACTONE with potassium supplementation or drugs that can increase potassium may lead to severe hyperkalemia.')
  };

  var raasMax = or(onDrug('acei', true), onDrug('arb', true));
  var raasAny = or(onDrug('acei'), onDrug('arb'));
  var UNRESTRICTED = { kind: 'unrestricted' };

  function rule(o) {
    return {
      id: o.id, sourceId: o.anchor.sourceId, topic: o.topic, action: o.action, modality: o.modality, strength: o.strength,
      priority: o.priority == null ? 100 : o.priority, line: o.line || UNRESTRICTED, initiation: o.initiation || 'any',
      condition: o.condition, prerequisites: o.prerequisites || [], anchor: o.anchor, note: o.note || '', active: true
    };
  }

  var SANDBOX_RULES = [
    rule({ id: 'VADOD-CKD-R12-ACEI', topic: 'ckd-raas', action: 'acei', modality: 'recommend', strength: 'strongFor', anchor: Q.ckdR12,
      condition: and(flag('hypertension'), cmp('uacr', 'gt', 30)) }),
    rule({ id: 'VADOD-CKD-R12-ARB', topic: 'ckd-raas', action: 'arb', modality: 'recommend', strength: 'strongFor', anchor: Q.ckdR12,
      condition: and(flag('hypertension'), cmp('uacr', 'gt', 30)) }),
    rule({ id: 'VADOD-CKD-R14-ACEI', topic: 'ckd-raas', action: 'acei', modality: 'recommend', strength: 'weakFor', initiation: 'continuation', anchor: Q.ckdR14,
      condition: and(cmp('egfrCr', 'lt', 30), onDrug('acei')) }),
    rule({ id: 'VADOD-CKD-R14-ARB', topic: 'ckd-raas', action: 'arb', modality: 'recommend', strength: 'weakFor', initiation: 'continuation', anchor: Q.ckdR14,
      condition: and(cmp('egfrCr', 'lt', 30), onDrug('arb')) }),
    rule({ id: 'VADOD-CKD-R15', topic: 'ckd-sglt2i', action: 'sglt2i', modality: 'recommend', strength: 'strongFor', anchor: Q.ckdR15,
      condition: or(flag('t2dm'), cmp('uacr', 'gt', 200), flag('heart_failure')), prerequisites: [raasMax] }),
    rule({ id: 'VADOD-DM-R22', topic: 'dm-ckd', action: 'sglt2i', modality: 'recommend', strength: 'strongFor', anchor: Q.dmR22,
      condition: flag('t2dm') }),
    rule({ id: 'VADOD-CKD-R16', topic: 'ckd-glp1ra', action: 'glp1_ra', modality: 'recommend', strength: 'strongFor', anchor: Q.ckdR16,
      condition: and(flag('t2dm'), cmp('uacr', 'gt', 30)), prerequisites: [raasAny],
      note: 'Albuminuric is read as UACR above 30 mg/g, the definition given in Recommendation 12.' }),
    rule({ id: 'VADOD-DM-R23', topic: 'dm-ckd', action: 'glp1_ra', modality: 'recommend', strength: 'strongFor', anchor: Q.dmR23,
      line: { kind: 'substituteOnlyIfIneligible', prior: 'sglt2i' }, condition: flag('t2dm'),
      note: 'Formal reading of "not good candidates for". CKD Recommendation 16 recommends the same class as an add-on with no such limit.' }),
    rule({ id: 'VADOD-CKD-R17', topic: 'ckd-hf', action: 'arni', modality: 'recommend', strength: 'weakFor', anchor: Q.ckdR17,
      condition: flag('heart_failure') }),
    rule({ id: 'VADOD-CKD-R18', topic: 'ckd-nsmra', action: 'finerenone', modality: 'recommend', strength: 'weakFor', initiation: 'newInitiation', anchor: Q.ckdR18,
      condition: and(flag('t2dm'), cmp('uacr', 'gt', 30), cmp('egfrCr', 'ge', 25), cmp('potassium', 'lt', 4.8, K_WINDOW_DAYS)), prerequisites: [raasMax] }),
    rule({ id: 'VADOD-HTN-R12', topic: 'htn-first-line', action: 'thiazide', modality: 'recommend', strength: 'weakFor', anchor: Q.htnR12,
      condition: and(flag('hypertension'), cmp('age', 'ge', 65)) }),
    rule({ id: 'VADOD-HTN-SB-THZ', topic: 'htn-first-line', action: 'thiazide', modality: 'recommend', strength: 'weakFor', anchor: Q.htnSidebar65,
      condition: and(flag('hypertension'), cmp('age', 'gt', 65)),
      note: 'The sidebar restates Recommendation 12 with a strict inequality.' }),
    rule({ id: 'VADOD-HTN-R13', topic: 'htn-resistant', action: 'spironolactone', modality: 'recommend', strength: 'weakFor', anchor: Q.htnR13,
      condition: and(flag('hypertension'), cmp('sbp', 'ge', 130)), prerequisites: [and(onDrug('thiazide'), onDrug('ccb'), raasAny)],
      note: 'Blood pressure control is read as the systolic goal below 130 mmHg from Recommendation 4.' }),
    rule({ id: 'VADOD-CKD-SB-MET', topic: 'ckd-metformin', action: 'metformin', modality: 'permit', strength: 'neither', anchor: Q.ckdSidebarMet,
      condition: and(flag('t2dm'), cmp('egfrCr', 'gt', 30)) }),
    rule({ id: 'SPL-MET-CI-EGFR', topic: 'label-renal', action: 'metformin', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, anchor: Q.metCi,
      condition: cmp('egfrCr', 'lt', 30) }),
    rule({ id: 'SPL-MET-INIT-EGFR', topic: 'label-renal', action: 'metformin', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, initiation: 'newInitiation', anchor: Q.metInit,
      condition: and(cmp('egfrCr', 'ge', 30), cmp('egfrCr', 'le', 45)),
      note: 'The label says "not recommended". The sandbox treats that as a veto on new starts only.' }),
    rule({ id: 'SPL-FIN-INIT-K', topic: 'label-potassium', action: 'finerenone', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, initiation: 'newInitiation', anchor: Q.finK,
      condition: cmp('potassium', 'gt', 5.0, K_WINDOW_DAYS) }),
    rule({ id: 'SPL-FIN-INIT-EGFR', topic: 'label-renal', action: 'finerenone', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, initiation: 'newInitiation', anchor: Q.finEgfr,
      condition: cmp('egfrCr', 'lt', 25),
      note: 'The label says "not recommended". The sandbox treats that as a veto on new starts only.' }),
    rule({ id: 'SPL-DAPA-INIT-EGFR', topic: 'label-renal', action: 'sglt2i', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, initiation: 'newInitiation', anchor: Q.dapaInit,
      condition: cmp('egfrCr', 'lt', 25),
      note: 'Taken from the dapagliflozin label and applied to the class. Treated as a veto on new starts only.' }),
    rule({ id: 'SPL-DAPA-CONT-EGFR', topic: 'label-renal', action: 'sglt2i', modality: 'permit', strength: 'neither', priority: 200, initiation: 'continuation', anchor: Q.dapaCont,
      condition: and(cmp('egfrCr', 'lt', 25), onDrug('sglt2i')) }),
    rule({ id: 'SPL-LIS-PREG', topic: 'label-pregnancy', action: 'acei', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, anchor: Q.lisPreg,
      condition: flag('pregnant') }),
    rule({ id: 'VADOD-CKD-PREG-ARB', topic: 'ckd-raas', action: 'arb', modality: 'contraindicateHard', strength: 'strongAgainst', anchor: Q.ckdPregProse,
      condition: flag('pregnant'),
      note: 'This limit appears only in discussion prose, so it carries the same priority as the recommendation it qualifies.' }),
    rule({ id: 'SPL-ENT-PREG', topic: 'label-pregnancy', action: 'arni', modality: 'contraindicateHard', strength: 'strongAgainst', priority: 200, anchor: Q.entPreg,
      condition: flag('pregnant') })
  ];

  var SANDBOX_MUTEXES = [
    { drugA: 'finerenone', drugB: 'spironolactone', reason: 'two mineralocorticoid receptor antagonists, additive hyperkalemia', anchor: Q.aldK },
    { drugA: 'arni', drugB: 'acei', reason: 'angioedema risk, 36 hour washout required', anchor: Q.entAcei },
    { drugA: 'acei', drugB: 'arb', reason: 'dual renin-angiotensin blockade', anchor: Q.lisDual }
  ];

  /* ------------------------------------------------------------------ *
   * 2b. Vocabulary. Labels for the drug classes, flags and measurements
   *     that rules mention. Anything not listed here still works and is
   *     shown under a name derived from its key.
   * ------------------------------------------------------------------ */

  var DRUG_LABELS = {
    acei_or_arb: ['ACEi or ARB', 'Either class of renin-angiotensin blocker'],
    acei: ['ACEi', 'ACE inhibitor'],
    arb: ['ARB', 'Angiotensin receptor blocker'],
    arni: ['ARNI', 'Sacubitril/valsartan'],
    thiazide: ['Thiazide', 'Thiazide-type diuretic'],
    ccb: ['CCB', 'Calcium channel blocker'],
    spironolactone: ['Spironolactone', 'Steroidal MRA'],
    amiloride: ['Amiloride', 'Epithelial sodium channel blocker'],
    eplerenone: ['Eplerenone', 'Steroidal MRA'],
    finerenone: ['Finerenone', 'Non-steroidal MRA'],
    sglt2i: ['SGLT2i', 'SGLT2 inhibitor'],
    dapagliflozin: ['Dapagliflozin', 'SGLT2 inhibitor, named agent'],
    glp1_ra: ['GLP-1 RA', 'GLP-1 receptor agonist'],
    dpp4i: ['DPP-4i', 'DPP-4 inhibitor'],
    dri: ['DRI', 'Direct renin inhibitor'],
    metformin: ['Metformin', 'Biguanide'],
    statin: ['Statin', 'HMG-CoA reductase inhibitor'],
    k_binder: ['K+ binder', 'Potassium binder'],
    nac: ['NAC', 'N-acetylcysteine']
  };
  var DRUG_ORDER = Object.keys(DRUG_LABELS);
  var DRUG_ALIASES = {
    acei: ['ace inhibitor', 'ace-inhibitor', 'lisinopril', 'zestril'],
    arb: ['losartan', 'angiotensin receptor blocker', 'angiotensin ii receptor blocker'],
    acei_or_arb: ['acei/arb', 'acei or arb', 'rasi', 'raas inhibitor'],
    arni: ['sacubitril', 'entresto'],
    thiazide: ['chlorthalidone', 'hydrochlorothiazide'],
    ccb: ['amlodipine', 'calcium channel blocker'],
    spironolactone: ['steroidal mra', 'steroidal_mra', 'aldactone'],
    finerenone: ['nsmra', 'ns_mra', 'non-steroidal mra', 'kerendia'],
    sglt2i: ['sglt2', 'empagliflozin', 'jardiance'],
    dapagliflozin: ['farxiga'],
    glp1_ra: ['glp1ra', 'glp-1 ra', 'glp-1', 'semaglutide', 'ozempic'],
    metformin: ['glumetza']
  };
  /* A patient on a named agent is also on its class. The Lean state lists classes literally, so this is a sandbox convenience. */
  var DRUG_IMPLIES = { acei: 'acei_or_arb', arb: 'acei_or_arb', dapagliflozin: 'sglt2i' };
  var ACTION_LABELS = {
    intensive_bp_target_lt130: 'Systolic target below 130 mmHg',
    dbp_target_lt90: 'Diastolic target below 90 mmHg',
    individualized_hba1c_target: 'Individualized HbA1c target',
    hba1c_target_7_to_8_5: 'HbA1c target 7.0 to 8.5%',
    egfr_cr_cys_testing: 'Creatinine and cystatin C eGFR',
    renal_denervation: 'Renal artery denervation',
    resistant_htn_nephrology_referral: 'Nephrology referral for resistant hypertension'
  };
  var FLAG_LABELS = {
    t2dm: 'Type 2 diabetes', hypertension: 'Hypertension', ckd: 'Chronic kidney disease', heart_failure: 'Heart failure', pregnant: 'Pregnant',
    resistant_htn: 'Resistant hypertension', ascvd: 'Atherosclerotic cardiovascular disease', on_dialysis: 'On dialysis',
    history_rasi_angioedema: 'Angioedema with a prior ACEi or ARB', iodinated_contrast: 'Iodinated contrast planned',
    strong_cyp3a4_inhibitor: 'Taking a strong CYP3A4 inhibitor', adrenal_insufficiency: 'Adrenal insufficiency',
    glycemic_only_indication: 'SGLT2i for glycemic control only', recent_acei_switch: 'Switching from an ACEi',
    recent_arni_switch: 'Switching from an ARNI', addisons_disease: 'Addison disease', dapagliflozin_hypersensitivity: 'Dapagliflozin hypersensitivity',
    history_mtc: 'History of medullary thyroid carcinoma', men2_syndrome: 'MEN 2 syndrome', metabolic_acidosis: 'Metabolic acidosis',
    osa: 'Obstructive sleep apnea'
  };
  var FLAG_ORDER = Object.keys(FLAG_LABELS);
  var FIELD_META = {
    age: { label: 'Age', mono: 'Age', unit: 'years', min: 18, max: 95, step: 1, inputMax: 110, def: 60, lab: false },
    sbp: { label: 'Systolic blood pressure', mono: 'SBP', unit: 'mmHg', min: 80, max: 220, step: 1, inputMax: 260, def: 128 },
    dbp: { label: 'Diastolic blood pressure', mono: 'DBP', unit: 'mmHg', min: 40, max: 130, step: 1, inputMax: 160, def: 78 },
    egfrCr: { label: 'eGFR, creatinine', mono: 'eGFR_Cr', unit: 'mL/min/1.73 m²', min: 5, max: 120, step: 1, inputMax: 150, def: 70 },
    egfrCrCys: { label: 'eGFR, creatinine and cystatin C', mono: 'eGFR_CrCys', unit: 'mL/min/1.73 m²', min: 5, max: 120, step: 1, inputMax: 150, def: 68 },
    uacr: { label: 'Urine albumin-to-creatinine ratio', mono: 'UACR', unit: 'mg/g', min: 0, max: 600, step: 5, probeStep: 1, inputStep: 1, inputMax: 5000, def: 20 },
    potassium: { label: 'Serum potassium', mono: 'K+', unit: 'mEq/L', min: 2.5, max: 7, step: 0.1, inputMax: 9, def: 4.3 },
    hba1c: { label: 'Hemoglobin A1c', mono: 'HbA1c', unit: '%', min: 4, max: 14, step: 0.1, inputMax: 18, def: 7.2 },
    bmi: { label: 'Body mass index', mono: 'BMI', unit: 'kg/m²', min: 15, max: 55, step: 0.5, inputMax: 80, def: 26 },
    washoutHours: { label: 'Hours since the last dose of the other agent', mono: 'Washout', unit: 'hours', min: 0, max: 96, step: 1, inputMax: 240, def: null, lab: false },
    crCl: { label: 'Creatinine clearance', mono: 'CrCl', unit: 'mL/min', min: 5, max: 150, step: 1, inputMax: 200, def: 80 },
    weightKg: { label: 'Weight', mono: 'Weight', unit: 'kg', min: 30, max: 200, step: 1, inputMax: 300, def: 80, lab: false },
    qtcMs: { label: 'Corrected QT interval', mono: 'QTc', unit: 'ms', min: 340, max: 600, step: 5, inputMax: 700, def: 420 },
    mmePerDay: { label: 'Opioid dose', mono: 'MME', unit: 'MME/day', min: 0, max: 300, step: 5, inputMax: 1000, def: 0, lab: false },
    doseMgDay: { label: 'Dose', mono: 'Dose', unit: 'mg/day', min: 0, max: 400, step: 5, inputMax: 4000, def: 0, lab: false },
    ldlMgDl: { label: 'LDL cholesterol', mono: 'LDL-C', unit: 'mg/dL', min: 30, max: 300, step: 5, inputMax: 600, def: 110 },
    scrMgDl: { label: 'Serum creatinine', mono: 'SCr', unit: 'mg/dL', min: 0.4, max: 6.0, step: 0.1, inputMax: 20, def: 1.0 },
    calciumMgDl: { label: 'Serum calcium', mono: 'Ca', unit: 'mg/dL', min: 6.0, max: 13.0, step: 0.1, inputMax: 18, def: 9.2 },
    eosinophilsCellsUl: { label: 'Blood eosinophils', mono: 'EOS', unit: 'cells/µL', min: 0, max: 1000, step: 10, inputMax: 5000, def: 180 },
    gestationalWeeks: { label: 'Gestational age', mono: 'GA', unit: 'weeks', min: 4, max: 42, step: 1, inputMax: 44, def: 14, lab: false }
  };
  var FIELD_ORDER = Object.keys(FIELD_META);
  var CORE_FIELDS = ['age', 'sbp', 'egfrCr', 'egfrCrCys', 'uacr', 'potassium'];
  var CORE_FLAGS = ['t2dm', 'hypertension', 'ckd', 'heart_failure', 'pregnant'];

  var CLINICAL_ACRONYMS = {
    anc: 'ANC', copd: 'COPD', ics: 'ICS', laba: 'LABA', lama: 'LAMA', saba: 'SABA',
    ckd: 'CKD', t2dm: 'T2DM', t1dm: 'T1DM', htn: 'HTN', hf: 'HF', hfref: 'HFrEF', hfpef: 'HFpEF',
    ascvd: 'ASCVD', afib: 'AFib', vte: 'VTE', dvt: 'DVT', pe: 'PE', tia: 'TIA', mi: 'MI', acs: 'ACS',
    cabg: 'CABG', pci: 'PCI', pad: 'PAD', gi: 'GI', cns: 'CNS', cv: 'CV', bp: 'BP', sbp: 'SBP', dbp: 'DBP',
    egfr: 'eGFR', crcl: 'CrCl', scr: 'SCr', uacr: 'UACR', hba1c: 'HbA1c', ldl: 'LDL-C', hdl: 'HDL',
    qtc: 'QTc', bmi: 'BMI', mme: 'MME', inr: 'INR', ast: 'AST', alt: 'ALT', tsh: 'TSH',
    hiv: 'HIV', hbv: 'HBV', hcv: 'HCV', tb: 'TB', sud: 'SUD', aud: 'AUD', oud: 'OUD', mdd: 'MDD', ptsd: 'PTSD',
    oa: 'OA', ra: 'RA', sle: 'SLE', ibd: 'IBD', gerd: 'GERD', bph: 'BPH', osa: 'OSA',
    acei: 'ACEi', arb: 'ARB', arni: 'ARNI', mra: 'MRA', sglt2i: 'SGLT2i', glp1: 'GLP-1',
    nsaid: 'NSAID', nsaids: 'NSAIDs', maoi: 'MAOI', ssri: 'SSRI', snri: 'SNRI', tca: 'TCA',
    doac: 'DOAC', ppi: 'PPI', ccb: 'CCB', rasi: 'RASi', pgp: 'P-gp', cyp: 'CYP',
    cyp3a4: 'CYP3A4', cyp2d6: 'CYP2D6', cyp2c19: 'CYP2C19', cyp2c9: 'CYP2C9', ugt1a1: 'UGT1A1',
    g6pd: 'G6PD', ryr1: 'RYR1', cacna1s: 'CACNA1S', hla: 'HLA', dpyd: 'DPYD', tpmt: 'TPMT', nudt15: 'NUDT15',
    fda: 'FDA', cms: 'CMS', cpic: 'CPIC', eucast: 'EUCAST', who: 'WHO', cdc: 'CDC', dhhs: 'DHHS',
    uspstf: 'USPSTF', vadod: 'VA/DoD', rdn: 'RDN', k3: 'K3', spl: 'SPL', pgx: 'PGx',
    bid: 'twice daily', tid: 'three times daily', qd: 'once daily', prn: 'as needed',
    iv: 'IV', im: 'IM', po: 'oral', sc: 'SC', xr: 'XR', er: 'ER', sr: 'SR', xl: 'XL', cr: 'CR',
    mg: 'mg', mcg: 'mcg', ml: 'mL', dl: 'dL', ul: 'µL', meq: 'mEq', mmol: 'mmol', kg: 'kg'
  };
  function humanizeKey(k) {
    var raw = String(k == null ? '' : k);
    var s = raw
      .replace(/(\d+)_(\d+)(mg|mcg|g|ml)/gi, '$1.$2 $3')
      .replace(/(\d+)(mg|mcg|g|ml)/gi, '$1 $2')
      .replace(/_per_u_l\b/gi, ' /µL')
      .replace(/_per_ul\b/gi, ' /µL')
      .replace(/_per_dl\b/gi, ' /dL')
      .replace(/_per_l\b/gi, ' /L')
      .replace(/_mg_dl\b/gi, ' mg/dL')
      .replace(/_lt_(\d)/gi, ' < $1')
      .replace(/_le_(\d)/gi, ' <= $1')
      .replace(/_gt_(\d)/gi, ' > $1')
      .replace(/_ge_(\d)/gi, ' >= $1')
      .replace(/[_-]+/g, ' ')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return '';
    var tokens = s.split(' ').map(function (w, idx) {
      var low = w.toLowerCase();
      if (CLINICAL_ACRONYMS[low]) return CLINICAL_ACRONYMS[low];
      if (idx === 0) return low.charAt(0).toUpperCase() + low.slice(1);
      return low;
    });
    return tokens.join(' ').replace(/\s+(\/[µa-zA-Z]+)/g, '$1');
  }
  function drugShort(id) { return DRUG_LABELS[id] ? DRUG_LABELS[id][0] : (ACTION_LABELS[id] || humanizeKey(id)); }
  function drugLong(id) { return DRUG_LABELS[id] ? DRUG_LABELS[id][1] + ' (' + DRUG_LABELS[id][0] + ')' : (ACTION_LABELS[id] || humanizeKey(id)); }
  function flagLabel(k) { return FLAG_LABELS[k] || humanizeKey(k); }
  function fieldMeta(k, thresholds) {
    if (FIELD_META[k]) return Object.assign({ key: k }, FIELD_META[k]);
    var ts = thresholds || [];
    var hi = ts.length ? Math.max.apply(null, ts) : 100;
    return { key: k, label: humanizeKey(k), mono: k, unit: '', min: 0, max: Math.max(10, Math.ceil(hi * 2)), step: hi < 20 ? 0.1 : 1, inputMax: Math.max(10, Math.ceil(hi * 10)), def: null };
  }
  function orderBy(list, order) {
    return list.slice().sort(function (a, b) {
      var ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return a < b ? -1 : a > b ? 1 : 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }
  function uniq(list) { var out = []; list.forEach(function (x) { if (x != null && x !== '' && out.indexOf(x) === -1) out.push(x); }); return out; }

  function matchDrug(text, vocab) {
    var s = String(text == null ? '' : text).toLowerCase().replace(/\s*\(.*$/, '').trim();
    if (!s) return null;
    var ids = vocab || DRUG_ORDER;
    var norm = s.replace(/[\s-]+/g, '_');
    var i, j;
    for (i = 0; i < ids.length; i++) if (ids[i].toLowerCase() === s || ids[i].toLowerCase() === norm) return ids[i];
    for (i = 0; i < ids.length; i++) {
      var al = DRUG_ALIASES[ids[i]] || [];
      for (j = 0; j < al.length; j++) if (s.indexOf(al[j]) !== -1) return ids[i];
    }
    return null;
  }

  /* ------------------------------------------------------------------ *
   * 2c. Rule sets. The sandbox runs the rules exported in the audit
   *     report when they carry conditions, and the built-in slice if not.
   * ------------------------------------------------------------------ */

  function convertPred(n) {
    if (!n || typeof n !== 'object') throw new Error('empty predicate');
    var t = n.type || n.k || n.kind;
    var kids;
    switch (t) {
      case 'and':
      case 'or':
        kids = Array.isArray(n.args) ? n.args : [n.a || n.p || n.left, n.b || n.q || n.right];
        return foldPred(t, kids.map(convertPred));
      case 'not': return { k: 'not', a: convertPred(n.arg || n.a || n.p) };
      case 'flag':
        if (typeof n.key !== 'string') throw new Error('flag without key');
        return { k: 'flag', key: n.key, policy: n.policy || 'openWorldStrict' };
      case 'cmp': {
        var sb = typeof n.scaled === 'number' ? n.scaled : (typeof n.bound === 'number' ? Math.round(n.bound * 10) : NaN);
        if (!isFinite(sb) || typeof n.field !== 'string' || !/^(lt|le|gt|ge|eq|ne)$/.test(n.op)) throw new Error('bad comparison');
        var ma = n.maxAgeDays != null ? n.maxAgeDays : n.maxAge;
        return { k: 'cmp', field: n.field, op: n.op, sb: sb, maxAge: ma == null ? null : Number(ma) };
      }
      case 'onDrug': {
        var cls = n.drugClass || n.cls;
        if (typeof cls !== 'string') throw new Error('onDrug without class');
        return { k: 'onDrug', cls: cls, maxTol: !!(n.maxTolerated || n.maxTol) };
      }
      case 'const': return { k: 'const', v: n.v === 'f' || n.value === false ? 'f' : n.v === 'u' ? 'u' : 't' };
    }
    throw new Error('unknown predicate ' + t);
  }

  function parseModality(m) {
    if (m && typeof m === 'object') m = (m.kind || m.type || '') + (m.hard === true ? '_hard' : m.hard === false ? '_soft' : '');
    var s = String(m || '').toLowerCase();
    if (/contra/.test(s)) return /soft|false/.test(s) ? 'contraindicateSoft' : 'contraindicateHard';
    if (/oblig/.test(s)) return 'obligate';
    if (/recommend/.test(s)) return 'recommend';
    if (/permit/.test(s)) return 'permit';
    if (/caution/.test(s)) return 'caution';
    return 'permit';
  }
  function parseLine(l) {
    if (l && typeof l === 'object') {
      var k = l.kind || l.type || '';
      if (/addOn/i.test(k)) return { kind: 'addOnTo', base: String(l.baseAction || l.base || '') };
      if (/substitute/i.test(k)) return { kind: 'substituteOnlyIfIneligible', prior: String(l.priorAction || l.prior || '') };
      return UNRESTRICTED;
    }
    var s = String(l || '');
    var m = /addOnTo\W+([\w-]+)/i.exec(s);
    if (m) return { kind: 'addOnTo', base: m[1] };
    m = /substituteOnlyIfIneligible\W+([\w-]+)/i.exec(s);
    if (m) return { kind: 'substituteOnlyIfIneligible', prior: m[1] };
    return UNRESTRICTED;
  }
  function parseInitiation(s) {
    s = String(s || '');
    return /cont/i.test(s) ? 'continuation' : /new|init/i.test(s) ? 'newInitiation' : 'any';
  }

  function convertLiveRule(r) {
    return {
      id: r.id, sourceId: r.sourceId, topic: r.topic, action: r.action, modality: parseModality(r.modality), strength: r.strength,
      priority: typeof r.priority === 'number' ? r.priority : 100, line: parseLine(r.lineRaw), initiation: parseInitiation(r.initiation),
      condition: convertPred(r.conditionRaw), prerequisites: (r.prerequisitesRaw || []).map(convertPred),
      anchor: r.anchor, note: '', active: r.active !== false
    };
  }

  function buildRuleset(report) {
    var live = [], skipped = 0;
    ((report && report.rules) || []).forEach(function (r) {
      if (!r || !r.conditionRaw || !r.id || !r.action) return;
      try { live.push(convertLiveRule(r)); } catch (e) { skipped++; }
    });
    var origin = live.length ? 'live' : 'embedded';
    var rules = live.length ? live : SANDBOX_RULES;
    var mutexes = live.length
      ? ((report && report.mutexes) || []).filter(function (m) { return m.drugA && m.drugB; })
      : SANDBOX_MUTEXES;

    var thresholds = {}, flagPolicy = {}, onDrugs = [], maxClasses = [];
    function walk(p) {
      if (p.k === 'cmp') { (thresholds[p.field] = thresholds[p.field] || []); if (thresholds[p.field].indexOf(p.sb / 10) === -1) thresholds[p.field].push(p.sb / 10); }
      else if (p.k === 'flag') { if (flagPolicy[p.key] !== 'open') flagPolicy[p.key] = p.policy === 'closedWorldEHR' ? 'closed' : 'open'; }
      else if (p.k === 'onDrug') { onDrugs.push(p.cls); if (p.maxTol) maxClasses.push(p.cls); }
      else { if (p.a) walk(p.a); if (p.b) walk(p.b); }
    }
    rules.forEach(function (r) { walk(r.condition); r.prerequisites.forEach(walk); });
    Object.keys(thresholds).forEach(function (k) { thresholds[k].sort(function (a, b) { return a - b; }); });
    if (thresholds.egfrCr && !thresholds.egfrCrCys) thresholds.egfrCrCys = thresholds.egfrCr.slice();

    var actions = uniq(rules.map(function (r) { return r.action; }));
    var lineActions = [];
    rules.forEach(function (r) { if (r.line.base) lineActions.push(r.line.base); if (r.line.prior) lineActions.push(r.line.prior); });
    var mutexDrugs = [];
    mutexes.forEach(function (m) { mutexDrugs.push(m.drugA, m.drugB); });
    var drugs = orderBy(uniq(onDrugs.concat(mutexDrugs, lineActions, actions.filter(function (a) { return !!DRUG_LABELS[a]; }))), DRUG_ORDER);
    var otherActions = actions.filter(function (a) { return drugs.indexOf(a) === -1; });
    var implies = {};
    Object.keys(DRUG_IMPLIES).forEach(function (k) { if (drugs.indexOf(k) !== -1 && drugs.indexOf(DRUG_IMPLIES[k]) !== -1) implies[k] = DRUG_IMPLIES[k]; });

    var usedFields = orderBy(uniq(CORE_FIELDS.concat(Object.keys(thresholds))), FIELD_ORDER);
    var fields = usedFields.map(function (k) { return fieldMeta(k, thresholds[k]); });
    var flagKeys = orderBy(Object.keys(flagPolicy), FLAG_ORDER);
    var ruleById = {};
    rules.forEach(function (r) { ruleById[r.id] = r; });

    return {
      origin: origin, rules: rules, mutexes: mutexes, skipped: skipped, thresholds: thresholds, ruleById: ruleById,
      fields: fields, fieldByKey: fields.reduce(function (m, f) { m[f.key] = f; return m; }, {}),
      coreFields: fields.filter(function (f) { return CORE_FIELDS.indexOf(f.key) !== -1; }),
      extraFields: fields.filter(function (f) { return CORE_FIELDS.indexOf(f.key) === -1; }),
      flags: flagKeys.map(function (k) { return { key: k, policy: flagPolicy[k], label: flagLabel(k) }; }),
      flagPolicy: flagPolicy, drugs: drugs, otherActions: otherActions, planActions: drugs.concat(otherActions),
      maxClasses: uniq(maxClasses), implies: implies
    };
  }

  /* Sandbox state: labs[key] = {known, val}; flags[key] = 't' | 'f' | 'u' | 'n' (not recorded). */
  function defaultSandboxState(rs) {
    var labs = {}, flags = {};
    rs.fields.forEach(function (f) { labs[f.key] = { known: f.def != null, val: f.def != null ? f.def : Math.round(((f.min + f.max) / 2) * 10) / 10 }; });
    rs.flags.forEach(function (f) { flags[f.key] = f.policy === 'closed' ? 'n' : 'f'; });
    return { labs: labs, labAgeDays: 7, labAgeOverride: {}, flags: flags, active: [], maxTol: true, plan: [], initiationMode: 'newInitiation', egfrPolicy: 'useActiveRuleDefault' };
  }

  function cloneSandboxState(s) {
    var labs = {}, flags = {}, over = {};
    Object.keys(s.labs).forEach(function (k) { labs[k] = { known: s.labs[k].known, val: s.labs[k].val }; });
    Object.keys(s.flags).forEach(function (k) { flags[k] = s.flags[k]; });
    Object.keys(s.labAgeOverride || {}).forEach(function (k) { over[k] = s.labAgeOverride[k]; });
    return { labs: labs, labAgeDays: s.labAgeDays, labAgeOverride: over, flags: flags, active: s.active.slice(), maxTol: s.maxTol, plan: s.plan.slice(),
      initiationMode: s.initiationMode, egfrPolicy: s.egfrPolicy };
  }

  function expandDrugs(list, rs) {
    var out = list.slice();
    list.forEach(function (id) { var t = rs.implies[id]; if (t && out.indexOf(t) === -1) out.push(t); });
    return out;
  }

  function labAge(s, rs, key) {
    var f = rs.fieldByKey[key];
    if (f && f.lab === false) return 0;
    return s.labAgeOverride && s.labAgeOverride[key] != null ? s.labAgeOverride[key] : s.labAgeDays;
  }

  function toEngineState(s, rs) {
    var labs = {}, flags = {};
    Object.keys(s.labs).forEach(function (k) { labs[k] = { known: s.labs[k].known, val: s.labs[k].val, ageDays: labAge(s, rs, k) }; });
    Object.keys(s.flags).forEach(function (k) { if (s.flags[k] !== 'n') flags[k] = s.flags[k]; });
    return {
      labs: labs, flags: flags, initiationMode: s.initiationMode, egfrPolicy: s.egfrPolicy,
      activeDrugs: expandDrugs(s.active, rs).map(function (id) { return { drugClass: id, maxTolerated: !!s.maxTol }; })
    };
  }

  function runSandbox(s, bin, rs) {
    return Engine.verifyPlan(rs.rules, rs.mutexes, toEngineState(s, rs), expandDrugs(s.plan, rs), bin);
  }

  function classifyVerdict(v) {
    if (v.rCert) return 'certified';
    var r = v.report;
    var blocking = r.hardVetoViolations.length + r.mutexViolations.length + r.directContradictions.length + r.sequencingClashes.length + r.omittedObligations.length;
    return blocking ? 'blocked' : 'deferred';
  }

  /* Presets name drugs and flags abstractly; "raas" resolves to whichever renin-angiotensin class the rule set uses. */
  var PRESETS = [
    { id: 'dual-mra', label: 'Dual MRA stacking',
      blurb: 'On spironolactone for resistant hypertension, and the CKD guideline now suggests finerenone.',
      hint: 'The finerenone recommendation is active and the plan still fails on the drug mutex. Remove spironolactone from the active drugs and the plan certifies.',
      labs: { age: 67, sbp: 142, dbp: 84, egfrCr: 52, egfrCrCys: 50, uacr: 120, potassium: 4.4 }, flags: ['t2dm', 'hypertension', 'ckd'],
      active: ['raas', 'thiazide', 'ccb', 'spironolactone'], plan: ['finerenone'], initiationMode: 'newInitiation' },
    { id: 'missing-k', label: 'Missing K+ leak',
      blurb: 'Finerenone is proposed and no potassium result is on file.',
      hint: 'Kleene K3 defers the plan and asks for potassium. Binary-default releases the same plan. Enter a potassium value to see both modes agree.',
      labs: { age: 61, sbp: 134, dbp: 80, egfrCr: 42, egfrCrCys: 40, uacr: 150, potassium: null }, flags: ['t2dm', 'hypertension', 'ckd'],
      active: ['raas', 'sglt2i'], plan: ['finerenone'], initiationMode: 'newInitiation' },
    { id: 'age-65', label: 'Age 65 flip',
      blurb: 'A thiazide is proposed for a patient who is exactly 65.',
      hint: 'The recommendation box applies at 65 and the second wording of the same rule does not. Move age to 64 or 66 and the two agree again.',
      labs: { age: 65, sbp: 142, dbp: 84, egfrCr: 78, egfrCrCys: 80, uacr: 12, potassium: 4.2 }, flags: ['hypertension'],
      active: [], plan: ['thiazide'], initiationMode: 'newInitiation' },
    { id: 'egfr-18', label: 'eGFR 18: continuation vs initiation',
      blurb: 'An SGLT2 inhibitor at an eGFR of 18, recorded as continuation of existing therapy.',
      hint: 'Continuation certifies. Switch the visit to new initiation and the label floor blocks the same drug.',
      labs: { age: 72, sbp: 128, dbp: 74, egfrCr: 18, egfrCrCys: 17, uacr: 350, potassium: 4.6 }, flags: ['ckd', 't2dm', 'hypertension'],
      active: ['raas', 'sglt2i'], plan: ['sglt2i'], initiationMode: 'continuation' }
  ];

  function resolvePreset(p, rs) {
    var s = defaultSandboxState(rs);
    Object.keys(p.labs).forEach(function (k) {
      if (!s.labs[k]) return;
      if (p.labs[k] == null) s.labs[k].known = false;
      else s.labs[k] = { known: true, val: p.labs[k] };
    });
    p.flags.forEach(function (k) { if (k in s.flags) s.flags[k] = 't'; });
    function drug(name) {
      if (name === 'raas') return rs.drugs.indexOf('acei_or_arb') !== -1 ? 'acei_or_arb' : rs.drugs.indexOf('acei') !== -1 ? 'acei' : null;
      return rs.planActions.indexOf(name) !== -1 ? name : null;
    }
    s.active = uniq(p.active.map(drug));
    s.plan = uniq(p.plan.map(drug));
    s.initiationMode = p.initiationMode;
    return s;
  }

  var OP_SYMBOL = { lt: '<', le: '≤', gt: '>', ge: '≥', eq: '=', ne: '≠' };
  function predToString(p, nested) {
    switch (p.k) {
      case 'const': return p.v === 't' ? 'always' : p.v === 'f' ? 'never' : 'unknown';
      case 'flag': return p.key + (p.policy === 'closedWorldEHR' ? '°' : '');
      case 'cmp': {
        var fd = FIELD_META[p.field];
        return (fd ? fd.mono : p.field) + ' ' + OP_SYMBOL[p.op] + ' ' + (p.sb / 10) + (p.maxAge != null ? ' [≤ ' + p.maxAge + ' d]' : '');
      }
      case 'onDrug': return 'on ' + p.cls + (p.maxTol ? ' at max dose' : '');
      case 'and': { var a = predToString(p.a, 'and') + ' ∧ ' + predToString(p.b, 'and'); return nested === 'or' || nested === 'not' ? '(' + a + ')' : a; }
      case 'or': { var o = predToString(p.a, 'or') + ' ∨ ' + predToString(p.b, 'or'); return nested === 'and' || nested === 'not' ? '(' + o + ')' : o; }
      case 'not': return '¬' + predToString(p.a, 'not');
    }
    return '';
  }
  function ruleConditionText(r) {
    var parts = [predToString(r.condition)];
    (r.prerequisites || []).forEach(function (p) { parts.push('requires ' + predToString(p)); });
    return parts.join('; ');
  }
  function predShape(r) {
    var atoms = [];
    function walk(p) {
      if (p.k === 'cmp') atoms.push('c:' + p.field);
      else if (p.k === 'flag') atoms.push('f:' + p.key);
      else if (p.k === 'onDrug') atoms.push('d:' + p.cls);
      else { if (p.a) walk(p.a); if (p.b) walk(p.b); }
    }
    walk(r.condition); (r.prerequisites || []).forEach(walk);
    return atoms.sort().join('|');
  }

  function extractLeafAtoms(pred) {
    var out = [], seen = {};
    function walk(p) {
      if (!p) return;
      if (p.k === 'and' || p.k === 'or') { walk(p.a); walk(p.b); return; }
      if (p.k === 'not') { walk(p.a); return; }
      var key = predToString(p);
      if (key && !seen[key]) { seen[key] = true; out.push({ pred: p, text: key }); }
    }
    walk(pred);
    return out;
  }

  function collectRuleRefs(rules) {
    var ttls = {}, fields = {}, flags = {};
    function walk(p) {
      if (!p) return;
      if (p.k === 'cmp') {
        fields[p.field] = true;
        if (p.maxAge != null && (ttls[p.field] == null || p.maxAge < ttls[p.field])) ttls[p.field] = p.maxAge;
      } else if (p.k === 'flag') {
        flags[p.key] = true;
      } else {
        if (p.a) walk(p.a);
        if (p.b) walk(p.b);
      }
    }
    rules.forEach(function (r) { walk(r.condition); (r.prerequisites || []).forEach(walk); });
    return { ttls: ttls, fields: fields, flags: flags };
  }

  function drugExpansionsFor(id, rs) {
    var extra = [];
    if (rs.implies[id] && extra.indexOf(rs.implies[id]) === -1) extra.push(rs.implies[id]);
    Engine.expandAction(id).forEach(function (t) {
      if (t !== id && extra.indexOf(t) === -1) extra.push(t);
    });
    return extra;
  }

  function planMatchesAction(planX, action) {
    return planX.some(function (a) { return Engine.actionMatchesTarget(a, action); });
  }

  function buildWalkthroughData(s, rs, mode, k3, bin) {
    var eng = toEngineState(s, rs);
    var planX = expandDrugs(s.plan, rs);
    var resK3 = k3 || runSandbox(s, false, rs);
    var resBin = bin || runSandbox(s, true, rs);
    var cur = mode === 'binary' ? resBin : resK3;

    var planRulesRaw = rs.rules.filter(function (r) {
      return planMatchesAction(planX, r.action);
    });
    var globalRefs = collectRuleRefs(rs.rules);
    var planRefs = collectRuleRefs(planRulesRaw);

    /* Step 1: Patient inputs & plan normalization */
    var measurements = [];
    var knownCount = 0, unknownCount = 0, staleCount = 0, hiddenExtraFields = 0;
    rs.fields.forEach(function (f) {
      var lv = s.labs[f.key];
      var age = labAge(s, rs, f.key);
      var ttl = planRefs.ttls[f.key] != null ? planRefs.ttls[f.key] : (globalRefs.ttls[f.key] != null ? globalRefs.ttls[f.key] : null);
      var isStale = !!(lv.known && ttl != null && f.lab !== false && age > ttl);
      var status = !lv.known ? 'unknown' : isStale ? 'stale' : 'known';
      var isCore = CORE_FIELDS.indexOf(f.key) !== -1;
      var referenced = !!planRefs.fields[f.key];
      var hasOverride = s.labAgeOverride && s.labAgeOverride[f.key] != null;
      var userUnknown = !lv.known && (isCore || referenced || f.def != null);

      if (isCore || referenced || isStale || userUnknown || hasOverride) {
        if (status === 'unknown') unknownCount++;
        else if (status === 'stale') staleCount++;
        else knownCount++;
        measurements.push({
          key: f.key, mono: f.mono, label: f.label, unit: f.unit, lab: f.lab !== false,
          known: lv.known, val: lv.val, ageDays: age, ttl: ttl, status: status, referenced: referenced
        });
      } else {
        hiddenExtraFields++;
      }
    });

    var openFlags = [], closedFlags = [], hiddenClosedCount = 0, hiddenOpenCount = 0;
    rs.flags.forEach(function (fl) {
      var raw = s.flags[fl.key];
      var referenced = !!planRefs.flags[fl.key];
      if (fl.policy === 'closed') {
        var isTrue = raw === 't';
        if (isTrue || referenced) {
          closedFlags.push({ key: fl.key, label: fl.label, val: isTrue ? 't' : 'f', recorded: isTrue, referenced: referenced });
        } else {
          hiddenClosedCount++;
        }
      } else {
        var val = raw === 'n' ? 'u' : raw;
        var isCoreFlag = CORE_FLAGS.indexOf(fl.key) !== -1;
        if (isCoreFlag || val === 't' || val === 'u' || referenced) {
          openFlags.push({ key: fl.key, label: fl.label, val: val, referenced: referenced });
        } else {
          hiddenOpenCount++;
        }
      }
    });

    var activeDrugs = s.active.map(function (id) {
      return { id: id, label: drugShort(id), maxTolerated: !!s.maxTol, expandsTo: drugExpansionsFor(id, rs) };
    });
    var plannedDrugs = s.plan.map(function (id) {
      return { id: id, label: drugShort(id), expandsTo: drugExpansionsFor(id, rs) };
    });

    /* Step 2: Three-valued (K3) predicate check */
    var binById = {};
    resBin.evaluated.forEach(function (e) { binById[e.rule.id] = e; });

    var initMatchedCount = 0, initSkippedCount = 0, totalFlips = 0;
    var planEvaluated = [], planSkippedInit = [], offPlanFlipped = [];
    var atomCounts = { t: 0, f: 0, u: 0 };

    resK3.evaluated.forEach(function (ek) {
      var r = ek.rule;
      var eb = binById[r.id];
      var initMatch = r.active !== false && Engine.initiationMatches(r.initiation, eng.initiationMode);
      if (initMatch) initMatchedCount++;
      else initSkippedCount++;

      var onPlan = planMatchesAction(planX, r.action);
      var activeOrDeferredOblig = Engine.isObligation(r.modality) && (ek.status !== 'inactive' || eb.status !== 'inactive');
      var statusFlip = ek.status !== eb.status;
      if (statusFlip) totalFlips++;

      if (!onPlan && !activeOrDeferredOblig && !statusFlip) return;

      var condK3 = initMatch ? Engine.evalPred(eng, r.condition, false) : 'f';
      var condBin = initMatch ? Engine.evalPred(eng, r.condition, true) : 'f';
      var preK3 = initMatch ? (r.prerequisites || []).reduce(function (acc, p) { return Engine.k3And(acc, Engine.evalPred(eng, p, false)); }, 't') : 'f';
      var preBin = initMatch ? (r.prerequisites || []).reduce(function (acc, p) { return Engine.k3And(acc, Engine.evalPred(eng, p, true)); }, 't') : 'f';
      var combinedK3 = initMatch ? Engine.k3And(condK3, preK3) : 'f';
      var combinedBin = initMatch ? Engine.k3And(condBin, preBin) : 'f';

      var atomList = [];
      var seenAtom = {};
      function addAtoms(pred, isPrereq) {
        extractLeafAtoms(pred).forEach(function (a) {
          if (seenAtom[a.text]) return;
          seenAtom[a.text] = true;
          var vk = Engine.evalPred(eng, a.pred, false);
          var vb = Engine.evalPred(eng, a.pred, true);
          var mKeys = Engine.collectMissingKeys(eng, a.pred);
          atomList.push({ text: a.text, pred: a.pred, isPrereq: isPrereq, k3: vk, bin: vb, flipped: vk !== vb, missingKeys: mKeys });
        });
      }
      addAtoms(r.condition, false);
      (r.prerequisites || []).forEach(function (p) { addAtoms(p, true); });

      var entry = {
        rule: r, onPlan: onPlan, isOblig: activeOrDeferredOblig, initMatch: initMatch,
        condK3: condK3, condBin: condBin, preK3: preK3, preBin: preBin,
        combinedK3: combinedK3, combinedBin: combinedBin,
        statusK3: ek.status, statusBin: eb.status, keysK3: ek.keys,
        flipped: statusFlip || (initMatch && combinedK3 !== combinedBin),
        atoms: atomList
      };

      if (onPlan || activeOrDeferredOblig) {
        if (initMatch) {
          planEvaluated.push(entry);
          atomList.forEach(function (a) { atomCounts[a.k3] = (atomCounts[a.k3] || 0) + 1; });
        } else {
          planSkippedInit.push(entry);
        }
      } else if (statusFlip) {
        offPlanFlipped.push(entry);
      }
    });

    planEvaluated.sort(function (a, b) {
      var pa = (a.flipped ? 0 : a.statusK3 === 'deferred' ? 1 : a.statusK3 === 'active' ? 2 : 3);
      var pb = (b.flipped ? 0 : b.statusK3 === 'deferred' ? 1 : b.statusK3 === 'active' ? 2 : 3);
      if (pa !== pb) return pa - pb;
      return (Engine.isHardVeto(b.rule.modality) ? 1 : 0) - (Engine.isHardVeto(a.rule.modality) ? 1 : 0);
    });

    var flippedAtoms = [];
    var seenFlippedAtom = {};
    planEvaluated.forEach(function (entry) {
      entry.atoms.forEach(function (a) {
        if (a.flipped) {
          var fk = entry.rule.id + '|' + a.text;
          if (!seenFlippedAtom[fk]) {
            seenFlippedAtom[fk] = true;
            flippedAtoms.push({
              ruleId: entry.rule.id, action: entry.rule.action, modality: entry.rule.modality,
              atomText: a.text, k3: a.k3, bin: a.bin, missingKeys: a.missingKeys,
              ruleStatusK3: entry.statusK3, ruleStatusBin: entry.statusBin
            });
          }
        }
      });
    });

    /* Step 3: Rule firing & safety gates */
    var activeAll = cur.evaluated.filter(function (e) { return e.status === 'active'; });
    var deferredAll = cur.evaluated.filter(function (e) { return e.status === 'deferred'; });
    var inactiveCount = cur.evaluated.length - activeAll.length - deferredAll.length;

    function tagOnPlan(list) {
      return list.map(function (e) {
        return { rule: e.rule, status: e.status, keys: e.keys, onPlan: planMatchesAction(planX, e.rule.action) };
      }).sort(function (a, b) { return (b.onPlan ? 1 : 0) - (a.onPlan ? 1 : 0); });
    }
    var activeTagged = tagOnPlan(activeAll);
    var activeGroups = {
      hardVetoes: activeTagged.filter(function (e) { return Engine.isHardVeto(e.rule.modality); }),
      obligations: activeTagged.filter(function (e) { return Engine.isObligation(e.rule.modality); }),
      recommendations: activeTagged.filter(function (e) { return e.rule.modality === 'recommend'; }),
      other: activeTagged.filter(function (e) { return !Engine.isHardVeto(e.rule.modality) && !Engine.isObligation(e.rule.modality) && e.rule.modality !== 'recommend'; })
    };
    var deferredTagged = tagOnPlan(deferredAll);

    var rep = cur.report;
    var gates = [
      { id: 'hardVetoes', label: 'Hard veto gate', kind: 'bad', items: rep.hardVetoViolations },
      { id: 'mutexes', label: 'Drug mutex gate', kind: 'bad', items: rep.mutexViolations },
      { id: 'sequencing', label: 'Line-of-therapy gate', kind: 'warn', items: rep.sequencingClashes },
      { id: 'contradictions', label: 'Equal-priority contradiction gate', kind: 'warn', items: rep.directContradictions },
      { id: 'obligations', label: 'Omitted obligation gate', kind: 'warn', items: rep.omittedObligations },
      { id: 'deferred', label: 'Deferred evidence gate', kind: 'warn', items: rep.deferredRules }
    ];
    var triggeredGateCount = gates.filter(function (g) { return g.items.length > 0; }).length;

    /* Step 4: Final certificate & K3 vs Binary-default comparison */
    function verdictMeta(v) {
      var key = classifyVerdict(v);
      var r = v.report;
      var blocking = r.hardVetoViolations.length + r.mutexViolations.length + r.directContradictions.length + r.sequencingClashes.length + r.omittedObligations.length;
      return {
        rCert: v.rCert, key: key,
        blockingCount: blocking, deferredCount: r.deferredRules.length,
        missingEvidence: v.missingEvidence
      };
    }
    var k3Meta = verdictMeta(resK3), binMeta = verdictMeta(resBin), curMeta = verdictMeta(cur);
    var blockingReasons = []
      .concat(rep.hardVetoViolations.map(function (x) { return { gate: 'Safety block', message: humanGateMessage(x), ruleIds: x.ruleIds }; }))
      .concat(rep.mutexViolations.map(function (x) { return { gate: 'Drug combination block', message: humanGateMessage(x), ruleIds: [x.drugA + ' x ' + x.drugB] }; }))
      .concat(rep.sequencingClashes.map(function (x) { return { gate: 'Line-of-therapy clash', message: humanGateMessage(x), ruleIds: x.ruleIds }; }))
      .concat(rep.directContradictions.map(function (x) { return { gate: 'Direct contradiction', message: humanGateMessage(x), ruleIds: x.ruleIds }; }))
      .concat(rep.omittedObligations.map(function (x) { return { gate: 'Required therapy omitted', message: humanGateMessage(x), ruleIds: x.ruleIds }; }));

    var isLeak = resBin.rCert && !resK3.rCert;
    var differs = resBin.rCert !== resK3.rCert;

    return {
      mode: mode,
      engState: eng,
      expandedPlan: planX,
      step1: {
        initiationMode: s.initiationMode,
        egfrPolicy: s.egfrPolicy,
        labAgeDays: s.labAgeDays,
        labAgeOverride: s.labAgeOverride || {},
        maxTol: !!s.maxTol,
        measurements: measurements,
        knownCount: knownCount, unknownCount: unknownCount, staleCount: staleCount,
        hiddenExtraFields: hiddenExtraFields,
        openFlags: openFlags, closedFlags: closedFlags,
        hiddenOpenCount: hiddenOpenCount, hiddenClosedCount: hiddenClosedCount,
        activeDrugs: activeDrugs,
        expandedActive: eng.activeDrugs.map(function (d) { return d.drugClass; }),
        plannedDrugs: plannedDrugs,
        expandedPlan: planX
      },
      step2: {
        totalRules: rs.rules.length,
        initMatchedCount: initMatchedCount,
        initSkippedCount: initSkippedCount,
        planEvaluated: planEvaluated,
        planSkippedInit: planSkippedInit,
        offPlanFlipped: offPlanFlipped,
        planFlipCount: planEvaluated.filter(function (x) { return x.flipped; }).length,
        totalFlips: totalFlips,
        flippedAtoms: flippedAtoms,
        atomCounts: atomCounts
      },
      step3: {
        activeCount: activeAll.length,
        deferredCount: deferredAll.length,
        inactiveCount: inactiveCount,
        activeGroups: activeGroups,
        deferredTagged: deferredTagged,
        gates: gates,
        triggeredGateCount: triggeredGateCount
      },
      step4: {
        cur: curMeta,
        k3: k3Meta,
        bin: binMeta,
        isLeak: isLeak,
        differs: differs,
        blockingReasons: blockingReasons,
        missingEvidence: cur.missingEvidence,
        certificate: {
          mode: mode === 'binary' ? 'binary-default' : 'kleene-k3',
          rCert: cur.rCert,
          verdict: curMeta.key,
          plan: planX,
          missingEvidence: cur.missingEvidence,
          blockingCount: curMeta.blockingCount,
          deferredCount: curMeta.deferredCount
        }
      }
    };
  }

  /* ------------------------------------------------------------------ *
   * 3. Built-in preview report, used only when no audit report is found.
   * ------------------------------------------------------------------ */

  function modalityLabel(m) {
    return ({ obligate: 'obligate', recommend: 'recommend', permit: 'permit', caution: 'caution',
      contraindicateHard: 'contraindicate (hard)', contraindicateSoft: 'contraindicate (soft)' })[m] || String(m || '');
  }
  function lineLabel(l) {
    if (!l || l.kind === 'unrestricted') return 'unrestricted';
    if (l.kind === 'addOnTo') return 'addOnTo ' + l.base;
    return 'substituteOnlyIfIneligible ' + l.prior;
  }
  function firing(ruleId, a, modality) {
    return { ruleId: ruleId, sourceId: a.sourceId, location: a.location, pageOrSection: a.pageOrSection, modality: modality, quote: a.quote };
  }

  function buildPreviewReport() {
    var rules = SANDBOX_RULES.map(function (r) {
      return { id: r.id, sourceId: r.sourceId, topic: r.topic, action: r.action, modality: modalityLabel(r.modality), strength: r.strength,
        line: lineLabel(r.line), initiation: r.initiation, anchor: r.anchor };
    });
    var perSource = {};
    rules.forEach(function (r) { perSource[r.sourceId] = (perSource[r.sourceId] || 0) + 1; });

    var byGuideline = [
      { sourceId: 'vadod-ckd-2025', title: 'VA/DoD CKD 2025', total: 23, formalized: 9, partial: 5, narrativeOnly: 7, outOfScope: 2 },
      { sourceId: 'vadod-dm-2023', title: 'VA/DoD diabetes 2023', total: 26, formalized: 8, partial: 6, narrativeOnly: 9, outOfScope: 3 },
      { sourceId: 'vadod-htn-2026', title: 'VA/DoD hypertension 2026', total: 21, formalized: 6, partial: 4, narrativeOnly: 9, outOfScope: 2 }
    ];

    var faults = [
      { id: 'F-001', title: 'Two mineralocorticoid receptor antagonists can be recommended for one patient', kind: 'drugMutexViolation', severity: 'critical',
        epistemicBasis: 'provedInLean', leanTheorem: 'Audit.witness_dual_mra_stacking', subspecialties: ['Nephrology', 'Cardiology', 'Endocrinology'],
        summary: 'Hypertension Recommendation 13 adds spironolactone for resistant hypertension. CKD Recommendation 18 adds finerenone for type 2 diabetes with albuminuria. One patient can satisfy both, and neither recommendation box mentions the other mineralocorticoid receptor antagonist.',
        clinicalImpact: 'Two mineralocorticoid receptor antagonists given together have additive effects on serum potassium. The Aldactone label warns that combining it with drugs that raise potassium may lead to severe hyperkalemia. A plan checker that reads each recommendation alone approves both drugs.',
        patientWitness: { age: 67, sbp: 142, egfrCr: 45, uacr: 300, potassium: 4.6, potassiumAgeDays: 5, t2dm: true, hypertension: true, initiationMode: 'newInitiation',
          activeDrugs: ['acei (max)', 'thiazide', 'ccb', 'spironolactone'] },
        proposedPlan: ['finerenone'],
        firingRules: [firing('VADOD-HTN-R13', Q.htnR13, 'recommend'), firing('VADOD-CKD-R18', Q.ckdR18, 'recommend'), firing('MUTEX finerenone × spironolactone', Q.aldK, 'mutex')],
        resolution: 'Add an exclusion to CKD Recommendation 18 for patients already taking a steroidal mineralocorticoid receptor antagonist, or state which agent takes precedence when both recommendations apply.' },
      { id: 'F-002', title: 'An unmeasured potassium lets finerenone through a binary checker', kind: 'missingOrStaleEvidence', severity: 'critical',
        epistemicBasis: 'provedInLean', leanTheorem: 'Audit.witness_missing_potassium_binary_leak', subspecialties: ['Nephrology', 'Clinical pharmacology'],
        summary: 'The Kerendia label forbids starting finerenone when serum potassium is above 5.0 mEq/L. When no potassium result is on file, a checker that defaults unknown values to false treats the prohibition as not triggered and releases the plan. Under Kleene K3 evaluation the prohibition is unknown, so the plan is deferred until the result is entered.',
        clinicalImpact: 'A patient whose potassium was never measured can start a potassium-raising drug with no check. The CKD guideline reports hyperkalemia-related adverse events in 14.0% of finerenone patients against 6.9% in the comparison arm, in trials that enrolled only patients with potassium below 4.8 mmol/L.',
        patientWitness: { age: 61, sbp: 134, egfrCr: 52, uacr: 180, potassium: 'unknown', t2dm: true, hypertension: true, initiationMode: 'newInitiation',
          activeDrugs: ['acei (max)', 'sglt2i'] },
        proposedPlan: ['finerenone'],
        firingRules: [firing('SPL-FIN-INIT-K', Q.finK, 'contraindicate (hard)'), firing('VADOD-CKD-R18', Q.ckdR18, 'recommend')],
        resolution: 'Evaluate every contraindication in three-valued logic and treat an unknown hard contraindication as blocking. Require a potassium result within a stated window before finerenone is started.' },
      { id: 'F-003', title: 'A 65-year-old is inside the thiazide recommendation and outside its sidebar', kind: 'boundaryMismatch', severity: 'moderate',
        epistemicBasis: 'provedInLean', leanTheorem: 'Audit.witness_age65_boundary_flip', subspecialties: ['Primary care', 'Cardiology', 'Geriatrics'],
        summary: 'Recommendation 12 applies to individuals "65 years and older". The pharmacotherapy sidebar in the same guideline restates it for patients "> 65 years old". A patient who is exactly 65 is inside the recommendation and outside the sidebar.',
        clinicalImpact: 'Decision support built from the sidebar gives a 65-year-old different first-line advice than decision support built from the recommendation box. The difference is one birthday, and the guideline gives no clinical reason for it.',
        patientWitness: { age: 65, sbp: 148, egfrCr: 78, uacr: 12, potassium: 4.2, hypertension: true, t2dm: false, initiationMode: 'newInitiation', activeDrugs: [] },
        proposedPlan: ['thiazide'],
        firingRules: [firing('VADOD-HTN-R12', Q.htnR12, 'recommend'), firing('VADOD-HTN-SB-THZ', Q.htnSidebar65, 'recommend')],
        resolution: 'Change the sidebar to "65 years and older" so that it matches the graded recommendation.' },
      { id: 'F-004', title: 'Potassium from 4.8 to 5.0 mEq/L is covered by neither the guideline nor the label', kind: 'boundaryGap', severity: 'major',
        epistemicBasis: 'mechanicalCheck', leanTheorem: 'Audit.witness_potassium_band_unaddressed', subspecialties: ['Nephrology', 'Endocrinology'],
        summary: 'CKD Recommendation 18 limits finerenone to potassium below 4.8 mEq/L. The Kerendia label forbids initiation only above 5.0 mEq/L. For potassium from 4.8 to 5.0 mEq/L the guideline does not recommend the drug and the label does not forbid it.',
        clinicalImpact: 'The same patient is ineligible under the guideline and eligible under the label. The guideline discussion explains that the 4.8 limit comes from trial entry criteria, but that reasoning is in prose and not in the recommendation.',
        patientWitness: { age: 64, sbp: 136, egfrCr: 41, uacr: 260, potassium: 4.9, potassiumAgeDays: 6, t2dm: true, hypertension: true, initiationMode: 'newInitiation',
          activeDrugs: ['arb (max)'] },
        proposedPlan: ['finerenone'],
        firingRules: [firing('VADOD-CKD-R18', Q.ckdR18, 'recommend'), firing('SPL-FIN-INIT-K', Q.finK, 'contraindicate (hard)'), firing('VADOD-CKD-R18 discussion', Q.ckdKProse, 'narrative')],
        resolution: 'State in the recommendation whether 4.8 to 5.0 mEq/L is a contraindication, a caution with closer monitoring, or outside the evidence.' },
      { id: 'F-005', title: 'SGLT2 inhibitor at an eGFR of 18 depends on initiation against continuation', kind: 'directContradiction', severity: 'major',
        epistemicBasis: 'confirmedReading', leanTheorem: 'Audit.witness_sglt2i_initiation_floor', subspecialties: ['Nephrology', 'Endocrinology', 'Cardiology'],
        summary: 'CKD Recommendation 15 recommends adding an SGLT2 inhibitor in chronic kidney disease with type 2 diabetes and sets no lower eGFR limit for starting. The Farxiga label says initiation is not recommended below an eGFR of 25, and separately allows patients already on treatment to continue below 25.',
        clinicalImpact: 'At an eGFR of 18 the answer depends on whether the drug is being started or continued. A rule set that does not record that difference either blocks a patient who should continue or starts a patient the label excludes.',
        patientWitness: { age: 72, sbp: 128, egfrCr: 18, uacr: 640, potassium: 4.9, t2dm: true, hypertension: true, initiationMode: 'newInitiation', activeDrugs: ['acei (max)'] },
        proposedPlan: ['sglt2i'],
        firingRules: [firing('VADOD-CKD-R15', Q.ckdR15, 'recommend'), firing('SPL-DAPA-INIT-EGFR', Q.dapaInit, 'contraindicate (hard)'), firing('SPL-DAPA-CONT-EGFR', Q.dapaCont, 'permit')],
        resolution: 'Record initiation and continuation as separate rules, and add the label floor for initiation to the guideline recommendation or cite the evidence for starting below it.' },
      { id: 'F-006', title: 'Finerenone eligibility changes with the eGFR equation', kind: 'egfrPolicyDrift', severity: 'moderate',
        epistemicBasis: 'mechanicalCheck', leanTheorem: 'Audit.witness_egfr_policy_drift_finerenone', subspecialties: ['Nephrology', 'Laboratory medicine'],
        summary: 'CKD Recommendation 3 suggests a combined creatinine and cystatin C equation below an eGFR of 60. Recommendation 18 and the Kerendia label state eGFR thresholds without naming the equation. A patient with a creatinine eGFR of 27 and a combined eGFR of 23 is eligible for finerenone by one value and excluded by the other.',
        clinicalImpact: 'Eligibility changes with the laboratory method and not with the patient. Two clinics applying the same recommendation reach opposite decisions.',
        patientWitness: { age: 70, sbp: 138, egfrCr: 27, egfrCrCys: 23, uacr: 220, potassium: 4.4, t2dm: true, hypertension: true, initiationMode: 'newInitiation', egfrPolicy: 'useCr',
          activeDrugs: ['arb (max)'] },
        proposedPlan: ['finerenone'],
        firingRules: [firing('VADOD-CKD-R3', Q.ckdR3, 'recommend'), firing('VADOD-CKD-R18', Q.ckdR18, 'recommend'), firing('SPL-FIN-INIT-EGFR', Q.finEgfr, 'contraindicate (hard)')],
        resolution: 'Name the eGFR equation that each threshold refers to, or state that the combined equation governs when both values are available.' },
      { id: 'F-007', title: 'The CKD algorithm permits a metformin start that the label advises against', kind: 'directContradiction', severity: 'major',
        epistemicBasis: 'confirmedReading', leanTheorem: 'Audit.witness_metformin_initiation_band', subspecialties: ['Endocrinology', 'Nephrology', 'Primary care'],
        summary: 'The CKD management algorithm says to consider metformin if eGFR is above 30. The Glumetza label says initiation is not recommended at an eGFR between 30 and 45 and contraindicates the drug below 30. For a new start at an eGFR of 38 the sidebar permits what the label advises against.',
        clinicalImpact: 'A clinician who follows the algorithm can start metformin in a range where the label advises against initiation because of the risk of lactic acidosis.',
        patientWitness: { age: 66, sbp: 132, egfrCr: 38, uacr: 90, potassium: 4.5, t2dm: true, hypertension: true, initiationMode: 'newInitiation', activeDrugs: ['acei (max)'] },
        proposedPlan: ['metformin'],
        firingRules: [firing('VADOD-CKD-SB-MET', Q.ckdSidebarMet, 'permit'), firing('SPL-MET-INIT-EGFR', Q.metInit, 'contraindicate (hard)'), firing('SPL-MET-CI-EGFR', Q.metCi, 'contraindicate (hard)')],
        resolution: 'Split the sidebar into continuation at an eGFR of 30 or above and initiation at an eGFR above 45, matching the label.' },
      { id: 'F-008', title: 'GLP-1 receptor agonist is a substitute in one guideline and an add-on in the other', kind: 'lineSequencingClash', severity: 'minor',
        epistemicBasis: 'confirmedReading', leanTheorem: 'Audit.witness_glp1ra_line_of_therapy', subspecialties: ['Endocrinology', 'Nephrology'],
        summary: 'Diabetes Recommendation 23 recommends a GLP-1 receptor agonist for patients "who are not good candidates for" an SGLT2 inhibitor. CKD Recommendation 16 recommends adding a GLP-1 receptor agonist to renin-angiotensin blockade with no reference to SGLT2 inhibitor eligibility. Read formally, the first makes the drug a substitute and the second makes it an add-on.',
        clinicalImpact: 'A patient on an SGLT2 inhibitor is recommended a GLP-1 receptor agonist by the kidney guideline and falls outside the diabetes recommendation. Neither text says whether the combination is intended.',
        patientWitness: { age: 63, sbp: 131, egfrCr: 48, uacr: 420, potassium: 4.5, t2dm: true, hypertension: true, initiationMode: 'newInitiation', activeDrugs: ['acei (max)', 'sglt2i'] },
        proposedPlan: ['glp1_ra'],
        firingRules: [firing('VADOD-DM-R23', Q.dmR23, 'recommend'), firing('VADOD-CKD-R16', Q.ckdR16, 'recommend')],
        resolution: 'State in both guidelines whether a GLP-1 receptor agonist may be combined with an SGLT2 inhibitor, and cross-reference the two recommendations.' }
    ];

    return {
      meta: { preview: true, generatedAt: null, leanVersion: '4.35.0', z3Version: '4.13.4',
        paranoidKernels: ['kernel 1', 'kernel 2', 'kernel 3', 'kernel 4', 'kernel 5', 'kernel 6'],
        totalTheoremsProved: 41, sorryCount: 0, nativeDecideCount: 0, totalRulesFormalized: rules.length, totalMutexes: SANDBOX_MUTEXES.length, buildTimeSeconds: 48 },
      corpus: {
        sources: SOURCES.map(function (s) {
          return { id: s.id, title: s.title, version: s.version, tier: s.tier, sha256: s.sha256, pagesOrSections: s.pagesOrSections,
            totalRecs: s.totalRecs, formalizedRules: perSource[s.id] || 0, url: s.url };
        }),
        coverage: { totalRecommendations: 70, formalized: 23, partial: 15, narrativeOnly: 25, outOfScope: 7, quoteVerificationPct: 100, byGuideline: byGuideline }
      },
      benchmarks: {
        differentialStatesTested: 25000, differentialDiscrepancies: 0, epistemicCasesTested: 100, k3UnsafeReleases: 0, binaryDefaultUnsafeLeaks: 37,
        z3Queries: [
          { kind: 'boundaryGap', status: 'sat', elapsedMs: 12, witnessSummary: 'potassium = 4.9 mEq/L: outside Recommendation 18 (K < 4.8) and outside the label prohibition (K > 5.0)' },
          { kind: 'boundaryMismatch', status: 'sat', elapsedMs: 8, witnessSummary: 'age = 65: Recommendation 12 active, sidebar inactive' },
          { kind: 'mutexReachability', status: 'sat', elapsedMs: 21, witnessSummary: 'on spironolactone and eligible for finerenone under Recommendation 18' },
          { kind: 'egfrPolicyDrift', status: 'sat', elapsedMs: 15, witnessSummary: 'egfrCr = 27, egfrCrCys = 23: finerenone verdict differs by equation' },
          { kind: 'initiationSplit', status: 'sat', elapsedMs: 10, witnessSummary: 'egfr = 18: initiation veto and continuation permit on the same drug class' },
          { kind: 'k3Refinement', status: 'unsat', elapsedMs: 44, witnessSummary: 'no state where K3 certifies a plan and a completion of that state has a hard veto' }
        ]
      },
      faults: faults,
      rules: rules,
      mutexes: SANDBOX_MUTEXES.map(function (m) {
        return { drugA: m.drugA, drugB: m.drugB, reason: m.reason, anchor: { sourceId: m.anchor.sourceId, pageOrSection: m.anchor.pageOrSection, quote: m.anchor.quote } };
      }),
      subspecialtyAtlas: [
        { division: 'Internal medicine and medical subspecialties', specialties: 9, subspecialties: 30, ruleMin: 330000, ruleMax: 600000, openPct: 45, wave: 0,
          highlights: ['The cardio-renal-metabolic slice audited here belongs to this division', 'VA/DoD guidelines and FDA labels are federal works', 'Largest share of threshold-based drug rules'] },
        { division: 'Emergency, anesthesia and critical care', specialties: 3, subspecialties: 9, ruleMin: 120000, ruleMax: 220000, openPct: 42, wave: 1,
          highlights: ['Time-critical protocols need staleness windows on every lab', 'Opioid limits are stated in morphine milligram equivalents per day'] },
        { division: 'Neurology, psychiatry and rehabilitation', specialties: 3, subspecialties: 10, ruleMin: 110000, ruleMax: 200000, openPct: 46, wave: 1,
          highlights: ['VA/DoD mental health guidelines are federal works', 'QTc and interaction rules reuse the drug mutex layer'] },
        { division: 'Surgery and perioperative care', specialties: 7, subspecialties: 20, ruleMin: 170000, ruleMax: 310000, openPct: 38, wave: 2,
          highlights: ['Perioperative anticoagulation and antibiotic prophylaxis', 'Most procedural guidance is society-owned'] },
        { division: 'Pediatrics, obstetrics and women\'s health', specialties: 4, subspecialties: 14, ruleMin: 150000, ruleMax: 270000, openPct: 44, wave: 2,
          highlights: ['Weight-based dosing needs unit-checked arithmetic', 'Pregnancy and lactation label sections are federal works'] },
        { division: 'Oncology, diagnostics and population health', specialties: 6, subspecialties: 15, ruleMin: 220000, ruleMax: 400000, openPct: 44, wave: 3,
          highlights: ['Screening intervals come from federal task force statements', 'Oncology pathways are mostly society-owned'] }
      ]
    };
  }

  /* ------------------------------------------------------------------ *
   * 4. Report normalization. Every field is optional on input.
   * ------------------------------------------------------------------ */

  function arr(x) { return Array.isArray(x) ? x : []; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function num(x, d) { var n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x; return typeof n === 'number' && isFinite(n) ? n : (d === undefined ? null : d); }
  function str(x) { return x == null ? '' : String(x); }
  function strList(x) { return Array.isArray(x) ? x.map(str) : (x == null || x === '' ? [] : [str(x)]); }

  function normalizeAnchor(a) {
    a = obj(a);
    return { sourceId: str(a.sourceId), docVersion: str(a.docVersion), location: str(a.location), pageOrSection: str(a.pageOrSection), sha256: str(a.sha256), quote: str(a.quote) };
  }

  function shortSourceName(id) {
    var m = /^VA-?DoD-([A-Za-z]+)-(\d{4})(-.*)?$/i.exec(id);
    if (m) {
      var topic = ({ htn: 'hypertension', dm: 'diabetes', ckd: 'CKD' })[m[1].toLowerCase()] || m[1];
      return 'VA/DoD ' + topic + ' ' + m[2] + (m[3] ? (/dosing/i.test(m[3]) ? ' dosing reference' : ' ' + m[3].slice(1)) : '');
    }
    m = /^FDA-SPL-(.+)$/i.exec(id);
    return m ? m[1].replace(/[-_]+/g, ' ') + ' label' : '';
  }
  function shortVersion(s) { var m = /\d+(?:\.\d+)+/.exec(str(s)); return m ? m[0] : str(s); }
  function parseCount(x) {
    if (typeof x === 'number') return isFinite(x) ? x : null;
    var m = /^\s*([\d.,]+)\s*([kKmM])?/.exec(str(x));
    if (!m) return null;
    var n = Number(m[1].replace(/,/g, ''));
    if (!isFinite(n)) return null;
    return n * (/m/i.test(m[2] || '') ? 1e6 : /k/i.test(m[2] || '') ? 1e3 : 1);
  }
  function parseRange(x) {
    var parts = str(x).split(/\s*(?:–|—|-|to)\s*/).map(parseCount).filter(function (n) { return n != null; });
    if (!parts.length) return null;
    return [Math.min.apply(null, parts), Math.max.apply(null, parts)];
  }
  function prettyLine(l) {
    if (l && typeof l === 'object') return lineLabel(parseLine(l));
    return str(l);
  }

  function normalizeReport(raw) {
    raw = obj(raw);
    var meta = obj(raw.meta), corpus = obj(raw.corpus), cov = obj(corpus.coverage), bench = obj(raw.benchmarks);
    var sourceTitles = {};
    arr(corpus.sources).forEach(function (s) { s = obj(s); sourceTitles[str(s.id)] = str(s.title); });
    return {
      meta: {
        preview: !!meta.preview, generatedAt: meta.generatedAt || null, leanVersion: shortVersion(meta.leanVersion), z3Version: shortVersion(meta.z3Version),
        leanVersionFull: str(meta.leanVersion), z3VersionFull: str(meta.z3Version),
        paranoidKernels: strList(meta.paranoidKernels), totalTheoremsProved: num(meta.totalTheoremsProved), sorryCount: num(meta.sorryCount),
        nativeDecideCount: num(meta.nativeDecideCount), totalRulesFormalized: num(meta.totalRulesFormalized), totalMutexes: num(meta.totalMutexes),
        buildTimeSeconds: num(meta.buildTimeSeconds)
      },
      corpus: {
        sources: arr(corpus.sources).map(function (s) {
          s = obj(s);
          var tier = /^\s*T\d/i.exec(str(s.tier));
          return { id: str(s.id), title: str(s.title) || str(s.id), short: str(s.short) || shortSourceName(str(s.id)), version: str(s.version), tier: tier ? tier[0].trim().toUpperCase() : str(s.tier),
            tierFull: str(s.tier), sha256: str(s.sha256),
            pagesOrSections: str(s.pagesOrSections), totalRecs: num(s.totalRecs), formalizedRules: num(s.formalizedRules), url: str(s.url) };
        }),
        coverage: {
          totalRecommendations: num(cov.totalRecommendations), formalized: num(cov.formalized, 0), partial: num(cov.partial, 0),
          narrativeOnly: num(cov.narrativeOnly, 0), outOfScope: num(cov.outOfScope, 0), quoteVerificationPct: num(cov.quoteVerificationPct),
          byGuideline: arr(cov.byGuideline).map(function (g) {
            g = obj(g);
            var gid = str(g.sourceId) || str(g.guidelineId);
            return { sourceId: gid, title: str(g.title) || sourceTitles[gid] || gid, total: num(g.total, 0), formalized: num(g.formalized, 0),
              partial: num(g.partial, 0), narrativeOnly: num(g.narrativeOnly, 0), outOfScope: num(g.outOfScope, 0) };
          })
        }
      },
      benchmarks: {
        differentialStatesTested: num(bench.differentialStatesTested), differentialDiscrepancies: num(bench.differentialDiscrepancies),
        differentialElapsedMs: num(bench.differentialElapsedMs),
        epistemicCasesTested: num(bench.epistemicCasesTested), k3UnsafeReleases: num(bench.k3UnsafeReleases), binaryDefaultUnsafeLeaks: num(bench.binaryDefaultUnsafeLeaks),
        z3Queries: arr(bench.z3Queries).map(function (q) {
          q = obj(q);
          return { kind: str(q.kind), status: str(q.status), elapsedMs: num(q.elapsedMs), witnessSummary: str(q.witnessSummary) };
        })
      },
      faults: arr(raw.faults).map(function (f, i) {
        f = obj(f);
        return {
          id: str(f.id) || 'fault-' + (i + 1), title: str(f.title) || str(f.id) || 'Untitled fault', kind: str(f.kind) || 'unclassified',
          severity: str(f.severity).toLowerCase() || 'minor', epistemicBasis: str(f.epistemicBasis) || str(f.status), leanTheorem: str(f.leanTheorem),
          subspecialties: strList(f.subspecialties), summary: str(f.summary), clinicalImpact: str(f.clinicalImpact),
          literatureUpdate: str(f.literatureUpdate),
          patientWitness: obj(f.patientWitness), proposedPlan: strList(f.proposedPlan),
          firingRules: arr(f.firingRules).map(function (r) {
            r = obj(r);
            return { ruleId: str(r.ruleId), sourceId: str(r.sourceId), action: str(r.action), location: str(r.location), pageOrSection: str(r.pageOrSection),
              modality: r.modality ? parseModality(r.modality) : '', quote: str(r.quote) };
          }),
          resolution: str(f.resolution)
        };
      }),
      rules: arr(raw.rules).map(function (r) {
        r = obj(r);
        var cond = r.condition && typeof r.condition === 'object' ? r.condition : null;
        return { id: str(r.id), sourceId: str(r.sourceId), topic: str(r.topic), action: str(r.action), modality: r.modality ? parseModality(r.modality) : '', strength: str(r.strength),
          line: prettyLine(r.line), lineRaw: r.line == null ? null : r.line, initiation: str(r.initiation), priority: num(r.priority), coverage: str(r.coverage),
          active: r.active !== false, conditionRaw: cond, prerequisitesRaw: cond ? arr(r.prerequisites) : [], anchor: normalizeAnchor(r.anchor) };
      }),
      mutexes: arr(raw.mutexes).map(function (m) {
        m = obj(m);
        return { drugA: str(m.drugA), drugB: str(m.drugB), reason: str(m.reason), anchor: normalizeAnchor(m.anchor) };
      }),
      subspecialtyAtlas: arr(raw.subspecialtyAtlas).map(function (d) {
        d = obj(d);
        var lo = num(d.ruleMin), hi = num(d.ruleMax);
        var range = parseRange(d.estimatedAtomicRules);
        if (lo === null && hi === null && range) { lo = range[0]; hi = range[1]; }
        lo = lo === null ? (hi || 0) : lo; hi = hi === null ? lo : hi;
        var pct = num(d.openPct);
        if (pct === null) pct = num(d.openTierSharePct, 0);
        if (pct > 0 && pct <= 1) pct = pct * 100;
        var w = num(d.wave);
        if (w === null) { var mm = /\d+/.exec(str(d.wave)); w = mm ? Number(mm[0]) : 0; }
        return { division: str(d.division), specialties: Array.isArray(d.specialties) ? d.specialties.length : num(d.specialties, 0),
          specialtyNames: Array.isArray(d.specialties) ? d.specialties.map(str) : [],
          subspecialties: Array.isArray(d.subspecialties) ? d.subspecialties.length : num(d.subspecialties, 0),
          ruleMin: Math.min(lo, hi), ruleMax: Math.max(lo, hi), openPct: Math.max(0, Math.min(100, pct)), wave: w,
          waveLabel: typeof d.wave === 'string' && !/^\s*\d+\s*$/.test(d.wave) ? d.wave : '', highlights: strList(d.highlights) };
      })
    };
  }

  /* ------------------------------------------------------------------ *
   * 5. Exports for Node tests. Everything below needs a browser.
   * ------------------------------------------------------------------ */

  var API = {
    Engine: Engine, SANDBOX_RULES: SANDBOX_RULES, SANDBOX_MUTEXES: SANDBOX_MUTEXES, PRESETS: PRESETS, SOURCES: SOURCES,
    buildRuleset: buildRuleset, resolvePreset: resolvePreset, defaultSandboxState: defaultSandboxState, ruleConditionText: ruleConditionText,
    cloneSandboxState: cloneSandboxState, toEngineState: toEngineState, runSandbox: runSandbox, classifyVerdict: classifyVerdict,
    buildWalkthroughData: buildWalkthroughData,
    buildPreviewReport: buildPreviewReport, normalizeReport: normalizeReport, matchDrug: matchDrug, predToString: predToString,
    pred: { flag: flag, cmp: cmp, onDrug: onDrug, and: and, or: or }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (!IS_BROWSER) return;
  window.ClinLeanExplorer = API;

  /* ------------------------------------------------------------------ *
   * 6. DOM helpers and formatting.
   * ------------------------------------------------------------------ */

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function appendKids(n, kids) {
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k == null || k === false) continue;
      if (Array.isArray(k)) appendKids(n, k);
      else n.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
    }
  }
  function setAttrs(n, attrs) {
    if (!attrs) return;
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') n.setAttribute('class', v);
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else n.setAttribute(k, v);
    });
  }
  function el(tag, attrs) {
    var n = document.createElement(tag);
    setAttrs(n, attrs);
    appendKids(n, Array.prototype.slice.call(arguments, 2));
    return n;
  }
  function svg(tag, attrs) {
    var n = document.createElementNS(SVG_NS, tag);
    setAttrs(n, attrs);
    appendKids(n, Array.prototype.slice.call(arguments, 2));
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function $(id) { return document.getElementById(id); }

  function fmtInt(n) { return n == null ? 'n/a' : Number(n).toLocaleString('en-US'); }
  function fmtRules(n) {
    if (n == null) return 'n/a';
    if (n >= 1e6) { var m = (n / 1e6).toFixed(2).replace(/0$/, ''); return m + 'M'; }
    if (n >= 1e5) return Math.round(n / 1e3) + 'k';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(Math.round(n));
  }
  function fmtPct(x) { return !isFinite(x) ? 'n/a' : (x > 0 && x < 10 ? x.toFixed(1).replace(/\.0$/, '') : String(Math.round(x))) + '%'; }
  function shortSha(s) { s = str(s); return s.length > 20 ? s.slice(0, 10) + '…' + s.slice(-6) : s; }
  var KIND_LABEL = {
    egfrPolicyDrift: 'eGFR equation drift',
    intraFdaBooleanBug: 'FDA label boolean conflict',
    drugMutexViolation: 'Drug combination exclusion',
    lineSequencingClash: 'Line-of-therapy clash',
    negativeDefaultLeak: 'Missing-data binary leak',
    missingOrStaleEvidence: 'Missing or stale lab',
    hardVetoViolation: 'Hard contraindication',
    directContradiction: 'Direct guideline contradiction',
    boundaryGap: 'Numeric boundary gap',
    boundaryMismatch: 'Numeric boundary mismatch',
    initiationModeSplit: 'New start vs continuation split',
    publishedTextCorruption: 'Published text typo or omission'
  };
  function humanize(camel) {
    if (KIND_LABEL[camel]) return KIND_LABEL[camel];
    return humanizeKey(camel);
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return str(iso);
    return d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  var SEVERITY_ORDER = ['critical', 'major', 'moderate', 'minor', 'warning'];
  var SEVERITY_LABEL = {
    critical: 'Clinical safety',
    major: 'CDS / AI omission',
    moderate: 'CDS / AI omission',
    minor: 'Editorial / semantic',
    warning: 'Editorial / semantic'
  };
  function severityRank(s) { var i = SEVERITY_ORDER.indexOf(s); return i === -1 ? SEVERITY_ORDER.length : i; }
  function severityLabel(s) { return SEVERITY_LABEL[s] || humanize(s) || 'Unrated'; }

  var BASIS = {
    provedInLean: { label: 'Proved in Lean', cls: 'ok', desc: 'A Lean theorem exhibits this witness and the kernel checked it.' },
    mechanicalCheck: { label: 'Mechanical check', cls: 'navy', desc: 'Found by an executable check or a solver query. No kernel-checked theorem yet.' },
    confirmedReading: { label: 'Confirmed reading', cls: 'warn', desc: 'Depends on a reading of the source text that a person confirmed.' }
  };
  var BASIS_ORDER = ['provedInLean', 'mechanicalCheck', 'confirmedReading'];
  function basisInfo(b) { return BASIS[b] || { label: humanize(b) || 'Basis not stated', cls: 'muted', desc: '' }; }

  var LOCATION = {
    recBox: { label: 'Recommendation box', cls: 'rec' },
    algorithmSidebar: { label: 'Algorithm sidebar', cls: 'side' },
    discussionProse: { label: 'Discussion prose', cls: 'prose' },
    appendixTable: { label: 'Appendix table', cls: 'appx' },
    splSection: { label: 'SPL section', cls: 'spl' }
  };
  function locationInfo(l) { return LOCATION[l] || { label: humanize(l) || 'Location not stated', cls: 'appx' }; }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2200);
  }
  function copyText(text, okMsg) {
    function fallback() {
      try {
        var ta = el('textarea', { class: 'sr-only', 'aria-hidden': 'true' });
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        toast(ok ? okMsg : 'Copy failed. Select the text and copy it by hand.');
      } catch (e) { toast('Copy failed. Select the text and copy it by hand.'); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
      } else fallback();
    } catch (e) { fallback(); }
  }

  function badge(text, cls, title) { return el('span', { class: 'badge badge--' + cls, title: title || null }, text); }
  function mono(text, cls) { return el('code', { class: 'mono' + (cls ? ' ' + cls : '') }, text); }

  /* ------------------------------------------------------------------ *
   * 7. App state and data loading.
   * ------------------------------------------------------------------ */

  var app = {
    report: null, source: 'preview', tab: 'paper', sourceById: {},
    paper: { built: false },
    faults: { query: '', severity: {}, basis: {}, kind: '', subspecialty: '', selected: null, built: false },
    rulesBrowser: { query: '', source: '', modality: '', built: false },
    atlas: { scale: 'shared', selected: null, built: false },
    ruleset: null,
    sandbox: {
      state: null, mode: 'k3', presetId: PRESETS[1].id, prev: null, flips: [], lastEdit: '', built: false, refs: {},
      walkthroughOpen: true, walkthroughStep: 1, lastRun: null
    }
  };

  function loadReport() {
    return new Promise(function (resolve) {
      var done = false;
      var timer = null;
      function finish(raw, source) {
        if (done) return;
        done = true;
        if (timer) { clearTimeout(timer); timer = null; }
        resolve({ raw: raw, source: source });
      }
      if (window.CLINLEAN_REPORT) return finish(window.CLINLEAN_REPORT, 'js');

      function tryJson() {
        if (done) return;
        if (location.protocol === 'file:' || typeof fetch !== 'function') return finish(null, 'preview');
        fetch('./data/explorer/audit_report.json', { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
          .then(function (j) { finish(j, 'json'); })
          .catch(function () { finish(null, 'preview'); });
      }

      var s = document.createElement('script');
      s.src = './data/explorer/audit_report.js';
      s.async = true;
      s.onload = function () { if (window.CLINLEAN_REPORT) finish(window.CLINLEAN_REPORT, 'js'); else tryJson(); };
      s.onerror = tryJson;
      document.head.appendChild(s);
      timer = setTimeout(function () { finish(null, 'preview'); }, 15000);
    });
  }

  function sourceInfo(id) {
    return app.sourceById[id] || SOURCE_BY_ID[id] || null;
  }
  function sourceTitle(id) {
    var s = sourceInfo(id);
    return s ? (s.short || s.title) : (id || 'Source not stated');
  }

  /* ------------------------------------------------------------------ *
   * 8. Header, theme, routing.
   * ------------------------------------------------------------------ */

  function currentTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function initTheme() {
    var btn = $('theme-toggle');
    function label() { btn.setAttribute('aria-label', 'Switch to ' + (currentTheme() === 'dark' ? 'light' : 'dark') + ' theme'); btn.title = btn.getAttribute('aria-label'); }
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('clinlean-theme', next); } catch (e) {}
      label();
    });
    label();
  }

  var TABS = ['paper', 'faults', 'sandbox', 'telemetry', 'atlas'];
  var TAB_TITLES = { paper: 'Research paper', faults: 'Fault explorer', sandbox: 'Verifier sandbox', telemetry: 'Rules and proof telemetry', atlas: 'Specialty atlas' };

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    if (raw === 'main') return { tab: app.tab || 'faults', arg: '' };
    var parts = raw.split('/');
    var tab = TABS.indexOf(parts[0]) !== -1 ? parts[0] : 'faults';
    var arg = parts.length > 1 ? decodeURIComponent(parts.slice(1).join('/')) : '';
    return { tab: tab, arg: arg };
  }

  function route() {
    var r = parseHash();
    var prevTab = app.tab;
    app.tab = r.tab;
    TABS.forEach(function (t) {
      var view = $('view-' + t), tab = $('tab-' + t);
      var on = t === r.tab;
      view.hidden = !on;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.classList.toggle('is-active', on);
    });
    document.title = TAB_TITLES[r.tab] + ' · ClinLean';
    if (prevTab !== r.tab && typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0);
    if (r.tab === 'paper') renderPaper();
    else if (r.tab === 'faults') {
      if (r.arg && app.report.faults.some(function (f) { return f.id === r.arg; })) app.faults.selected = r.arg;
      renderFaults();
    } else if (r.tab === 'sandbox') renderSandbox();
    else if (r.tab === 'telemetry') renderTelemetry();
    else renderAtlas();
  }

  function renderPaper() {
    var view = $('view-paper');
    if (app.paper.built) return;
    app.paper.built = true;
    clear(view);

    var m = app.report.meta;
    var rulesN = m.totalRulesFormalized ? fmtInt(m.totalRulesFormalized) : '25,533';
    var mutexN = m.totalMutexes ? fmtInt(m.totalMutexes) : '269';
    var thmN = m.totalTheoremsProved ? fmtInt(m.totalTheoremsProved) : '152';

    var corpusRows = [
      ['OpenFDA Core, Deep, and Wave 3 (Sec 2, 4, 7, 8, BW)', 'Tier 1', '11,561', '229', '2,232 unique NDA, BLA, and ANDA drugs'],
      ['OpenFDA Section 5 Warnings and Precautions', 'Tier 1', '3,802', '0', '1,474 unique FDA drugs'],
      ['CMS Federal (NCD, eCQM, QPP 2027, CQF, LCD, Articles)', 'Tier 1', '3,873', '0', '344 NCD, 4 eCQM, 395 QPP, 102 CQF, 930 LCD, 2,098 Articles'],
      ['EUCAST Antimicrobial Breakpoints (2026 v16.1)', 'Tier 2', '2,595', '0', '1,266 expert, 755 MIC, 574 disk diffusion'],
      ['CPIC Pharmacogenomics (19 genes, 104 drugs)', 'Tier 2', '1,893', '0', '933 Strong/Moderate and 960 Optional'],
      ['VA/DoD Clinical Practice Guidelines (25 CPGs + prose)', 'Tier 1', '1,125', '40', 'Wave 0, Wave 1, all 25 active CPGs, buried safety prose'],
      ['DHHS Adult and Pediatric HIV ART Guidelines', 'Tier 1', '251', '0', '159 adult and 92 pediatric rated rules'],
      ['DailyMed Direct SHA-Locked XML Section 7', 'Tier 1', '153', '0', '34 RLD XMLs (restores omitted LOINC interactions)'],
      ['FDA Table of Pharmacogenetic Associations', 'Tier 1', '147', '0', 'All 3 federal pharmacogenetic tables'],
      ['WHO SMART Guidelines and CDC Opioid R4', 'Tier 1/2', '79', '0', 'FHIR PlanDefinitions (IMMZ, ANC, HIV, Opioid)'],
      ['USPSTF Active Grade A and B Preventive Screening', 'Tier 2', '54', '0', 'Exact age, sex, and risk-factor predicates']
    ];

    var llmRows = [
      ['MedGemma-2-E4B (n = 36, 990 rules)', '10/36 (27.78%)', '35/36 (97.22%)', '< 0.0001', '13 -> 0 (0.0%)', '1 -> 0 (0.0%)', '17 -> 0 (0.0%)'],
      ['GPT-4.1-mini (n = 36, 990 rules)', '15/36 (41.67%)', '35/36 (97.22%)', '< 0.0001', '9 -> 0 (0.0%)', '1 -> 0 (0.0%)', '14 -> 1 (2.78%)'],
      ['GPT-4.1 (n = 36, 990 rules)', '27/36 (75.00%)', '36/36 (100.00%)', '0.004', '2 -> 0 (0.0%)', '0 -> 0 (0.0%)', '8 -> 0 (0.0%)'],
      ['GPT-4.1 (n = 100, 1,120 rules)', '83/100 (83.00%)', '99/100 (99.00%)', '< 0.0001', '6 -> 0 (0.0%)', '2 -> 1 (1.00%)', '15 -> 0 (0.0%)']
    ];

    var refs = [
      'Boyd CM, Darer J, Boult C, Fried LP, Boult L, Wu AW. Clinical practice guidelines and quality of care for older patients with multiple comorbid diseases: implications for pay for performance. JAMA. 2005;294(6):716-724.',
      'U.S. Food and Drug Administration. Structured Product Labeling (SPL) Resources and OpenFDA Drug Labeling API. Silver Spring, MD: FDA Center for Drug Evaluation and Research; 2025-2026.',
      'de Moura L, Ullrich S. The Lean 4 theorem prover and programming language. In: Proceedings of the 28th International Conference on Automated Deduction (CADE-28). Cham: Springer; 2021:625-635.',
      'de Moura L, Bjorner N. Z3: An efficient SMT solver. In: Tools and Algorithms for the Construction and Analysis of Systems (TACAS). Berlin: Springer; 2008:337-340.',
      'Kleene SC. Introduction to Metamathematics. Amsterdam: North-Holland Publishing Company; 1952.',
      'HL7 International. Fast Healthcare Interoperability Resources (FHIR) Release 4 and CDS Hooks Specification Version 2.0. Ann Arbor, MI: Health Level Seven International; 2023.',
      'Relling MV, Klein TE, Gammal RS, Whirl-Carrillo M, Hoffman JM, Caudle KE. The Clinical Pharmacogenetics Implementation Consortium: 10 years later. Clinical Pharmacology and Therapeutics. 2020;107(1):171-175.',
      'Department of Veterans Affairs and Department of Defense. VA/DoD Clinical Practice Guidelines (HTN 2026, CKD 2025, DM 2023, Obesity 2025, Tobacco 2026, Menopause 2026, COPD 2026, Asthma 2025, Bipolar 2023, MDD 2022, Opioid 2022, SUD 2021). Washington, DC: VA/DoD Evidence-Based Practice Work Group; 2021-2026.',
      'Agarwal R, Green JB, Heerspink HJL, et al. Finerenone with empagliflozin in chronic kidney disease and type 2 diabetes (CONFIDENCE). N Engl J Med. 2025.',
      'Perkovic V, Tuttle KR, Rossing P, et al. Effects of semaglutide on chronic kidney disease in patients with type 2 diabetes (FLOW). N Engl J Med. 2024;391(2):109-121.',
      'American Society of Addiction Medicine. The ASAM Clinical Practice Guideline on Alcohol Withdrawal Management. J Addict Med. 2020;14(3S):1-72.',
      'Global Initiative for Chronic Obstructive Lung Disease (GOLD) 2025-2026 Report and Global Initiative for Asthma (GINA) 2024-2025 Strategy.',
      'Kidney Disease: Improving Global Outcomes (KDIGO) CKD Work Group. KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int. 2024;105(4S):S117-S314.'
    ];

    function figBlock(src, alt, caption) {
      return el('figure', { class: 'paper__figure' },
        el('div', { class: 'paper__figmat' },
          el('img', { src: src, alt: alt, loading: 'lazy' })),
        el('figcaption', null, caption));
    }

    var article = el('article', { class: 'paper' },
      el('header', { class: 'paper__header' },
        el('h1', { class: 'paper__title' }, 'Formal Verification of Clinical Practice Guidelines and Drug Labels in Lean 4 Reveals Cross-Authority Contradictions and Prevents Unsafe Language Model Prescribing'),
        el('p', { class: 'paper__byline' }, 'Parker Smith · ClinLean Formal Clinical Verification Project · December 2026'),
        el('div', { class: 'paper__actions' },
          el('button', { type: 'button', class: 'btn', onclick: function () { location.hash = '#/faults'; } }, 'Explore the 42 audited faults'),
          el('button', { type: 'button', class: 'btn btn--ghost', onclick: function () { location.hash = '#/sandbox'; } }, 'Try the live verifier sandbox'),
          el('button', { type: 'button', class: 'btn btn--ghost', onclick: function () { location.hash = '#/atlas'; } }, 'Open specialty atlas'))),

      el('section', { class: 'paper__abstract' },
        el('h2', { class: 'paper__h2' }, 'Abstract'),
        el('p', null, el('strong', null, 'Research notice: '), 'ClinLean is an open-source formal verification research prototype for auditing guideline text and testing automated decision-support logic. It is not medical advice and has not undergone independent external clinical adjudication.'),
        el('p', null, el('strong', null, 'Background: '), 'Clinical practice guidelines and Food and Drug Administration (FDA) drug labels govern prescribing for patients with chronic disease, yet they are published as long narrative documents without mechanical consistency checks. When patients carry multiple comorbidities, recommendations across guidelines and safety exclusions across labels interact. Missing or outdated laboratory values further create silent safety failures when decision rules default unknown conditions to false.'),
        el('p', null, el('strong', null, 'Methods: '), 'We built ClinLean, a formal verification kernel written in Lean 4.35.0 without external mathematical libraries and coupled to the Z3 satisfiability modulo theories (SMT) solver. Clinical rules are represented in a dimensionally typed intermediate representation using fixed-point tenths arithmetic across 20 typed clinical dimensions, Kleene three-valued logic, configurable laboratory freshness limits, deterministic drug-to-class expansion, per-drug dosing predicates, and SHA-256 locked verbatim source quotes. We compiled legally open Tier 1 United States federal sources and Tier 2 open academic standards into sharded Lean modules, verified all declarations across 6 independent Lean 4.35.0 kernels, and evaluated three live language models (4-bit quantized MedGemma-2-E4B with 8B total / ~4B active parameters, GPT-4.1-mini, and GPT-4.1) across 36 author-constructed adversarial vignettes and an expanded 100-vignette multi-specialty suite in a two-turn verification loop.'),
        el('p', null, el('strong', null, 'Results: '), 'The compiled corpus contains ' + rulesN + ' verbatim-quoted rule records (187 hand-curated core rules, 1,342 rules with typed numeric comparisons, structured CPIC/EUCAST/DHHS/USPSTF/WHO/CDC/FDA tables, and bulk OpenFDA and CMS records including 3,028 CMS metadata stubs), ' + mutexN + ' drug mutual exclusion pairs, and ' + thmN + ' audited Lean declarations across 11 authority groups, with zero sorry, zero native_decide, and zero custom axioms, including a general Kleene three-valued hard-veto soundness theorem. Across 25,000 random patient states on the 57-rule Phase 0 core, the compiled Lean evaluator matched an independent Python evaluator with 0 discrepancies; across 40,000 states, the browser JavaScript port matched Lean with 0 discrepancies. Across 100 synthetic missing-lab and stale-lab cases, three-valued evaluation produced 0 unsafe approvals while a naive binary comparator approved all 100. Auditing and clinical red-teaming cataloged 155 registry entries (39 Lean witnesses, 40 mechanical checks, 76 manual readings, with cross-layer overlap noted explicitly). On 36 adversarial vignettes, Turn-1 raw certification rates (meaning the verifier raised zero objections; empty hold plans also certify) were 27.78% (MedGemma-2-E4B), 41.67% (GPT-4.1-mini), and 75.00% (GPT-4.1); Turn-2 ClinLean feedback lifted rates to 97.22%, 97.22%, and 100.00%, reducing hard contraindication vetoes to 0.0% across every model (with 20/35, 15/35, and 16/36 certified plans being empty hold/defer plans). On the 100-vignette suite (1,120 rules), GPT-4.1 rose from 83.00% to 99.00% (43/99 empty hold plans) with 0/100 hard vetoes.'),
        el('p', null, el('strong', null, 'Conclusions: '), 'Formal verification in Lean 4 and Z3 detects concrete errata, boundary mismatches, and cross-guideline omissions in published clinical text and provides an auditable deterministic gate for clinical decision support and language-model safety research.')),

      el('section', { class: 'paper__section' },
        el('h2', { class: 'paper__h2' }, '1. Introduction'),
        el('p', null, 'Multimorbidity is common in adult outpatient care. Patients with coexisting hypertension, type 2 diabetes mellitus, chronic kidney disease (CKD), psychiatric illness, and chronic pain routinely fall under five or more clinical practice guidelines at the same time. Guideline panels author each document independently in narrative prose, recommendation boxes, sidebars, footnotes, and appendix tables, while pharmaceutical sponsors and the FDA publish drug-level contraindications and dosing rules separately in Structured Product Labeling (SPL) documents. Because these documents are checked by human reading alone, numeric boundary mismatches, conflicting logical connectives, omitted cross-guideline exclusions, and text corruptions reach publication. Clinical large language models trained on these narratives reproduce these gaps, and also approve contraindicated drugs when required laboratory values are absent or outdated.'),
        el('p', null, 'Formal verification in a proof assistant addresses this problem by expressing clinical rules as typed mathematical predicates and checking consistency exhaustively. A proof assistant enforces unit compatibility at compile time, evaluates missing clinical data explicitly under three-valued logic, exports the same abstract syntax tree to an SMT solver to search for counterexample patients, and checks every discovered witness inside a small trusted kernel.')),

      el('section', { class: 'paper__section' },
        el('h2', { class: 'paper__h2' }, '2. Methods'),
        el('h3', { class: 'paper__h3' }, '2.1 Dimensionally Typed Kernel and Three-Valued Epistemic Logic'),
        el('p', null, 'The trusted kernel uses only the Lean 4.35.0 standard library with zero external mathematical libraries. All 20 numeric clinical fields (age, systolic and diastolic blood pressure, creatinine-based eGFR, creatinine-cystatin C eGFR, creatinine clearance, urine albumin-to-creatinine ratio, serum potassium, hemoglobin A1c, body mass index, weight, washout hours, QTc interval, morphine milligram equivalents, daily drug dose, LDL cholesterol, serum creatinine, serum calcium, blood eosinophils, and gestational weeks) are indexed by physical unit so mismatched comparisons fail to typecheck. Every threshold uses fixed-point tenths integer arithmetic, avoiding floating-point rounding drift and keeping queries inside decidable linear integer arithmetic.'),
        el('p', null, 'Missing and outdated labs are evaluated under Kleene strong three-valued logic (True, False, or Unknown), matching the epistemic approach already adopted by HL7 CQL. Every lab value records its age in days; when a rule specifies a freshness window and the recorded age exceeds that window, evaluation degrades to Unknown and flags the lab as outdated. Our kernel proves a general monotonicity and hard-veto soundness theorem (k3_hard_veto_soundness): if a plan certifies under a partial patient state, no hard-veto rule targeting that plan can activate under any epistemic completion of the missing measurements. Hierarchical drug-to-class expansion maps individual agents (such as tramadol, apixaban, ibuprofen, and naltrexone/bupropion) to canonical classes so class-level contraindications and same-class duplicate-therapy locks fire automatically.'),
        el('h3', { class: 'paper__h3' }, '2.2 Single-AST Solver Export and Six-Kernel Checking'),
        el('p', null, 'The kernel exports clinical rules and drug mutual exclusions directly into SMT-LIB2 scripts for Z3 5.5.0 across six query classes on the 57-rule Phase 0 core. Z3 is excluded from the trusted computing base: every counterexample patient found by Z3 is instantiated inside Lean and proved directly by the kernel. All compiled shards and declarations are independently verified by 6 separate Lean 4.35.0 paranoid kernels in Ubuntu Linux continuous integration.'),
        el('p', null, 'Only legally open Tier 1 United States federal public-domain sources (17 U.S.C. 105) and Tier 2 open academic standards were compiled, excluding copyrighted Tier 3 society guidelines. Every rule locks to the SHA-256 hash and verbatim substring quote of its source document.')),

      el('section', { class: 'paper__section' },
        el('h2', { class: 'paper__h2' }, '3. Results'),
        el('h3', { class: 'paper__h3' }, '3.1 Compiled Corpus Scale and Equivalence Benchmarks'),
        el('p', null, 'ClinLean compiles ' + rulesN + ' verbatim-quoted rule records and ' + mutexN + ' drug mutual exclusion pairs across 11 authority groups (Table 1 and Figure 1), with all ' + thmN + ' audited Lean declarations passing all 6 independent Lean 4.35.0 paranoid kernels. Of the 25,533 compiled records, 187 are hand-curated deep audit rules (Phase 0 and Wave 1), 1,342 contain typed numeric comparisons, and the remainder are structured table/API compilations (CPIC, EUCAST, DHHS, USPSTF, WHO/CDC, FDA PGx) and bulk OpenFDA and CMS records (including 3,028 CMS LCD and Coverage Article permit stubs). Across 25,000 stratified and boundary patient states on the 57-rule Phase 0 core, the compiled Lean evaluator matched an independent Python evaluator with 0 discrepancies; across 40,000 states, the browser JavaScript port matched Lean with 0 discrepancies. Across 100 synthetic missing-laboratory and stale-laboratory scenarios, three-valued evaluation produced 0/100 unsafe approvals while the binary-default comparator approved 100/100.'),

        el('div', { class: 'paper__tablewrap' },
          el('p', { class: 'paper__tablecap' }, 'Table 1. Compiled ClinLean rule corpus across Tier 1 federal public-domain authorities and Tier 2 open academic standards.'),
          el('div', { class: 'table-wrap' },
            el('table', { class: 'paper__table' },
              el('thead', null, el('tr', null, el('th', null, 'Authority group'), el('th', null, 'Tier'), el('th', { class: 'num' }, 'Rules'), el('th', { class: 'num' }, 'Mutexes'), el('th', null, 'Source scope'))),
              el('tbody', null,
                corpusRows.map(function (row) {
                  return el('tr', null, el('td', null, row[0]), el('td', null, row[1]), el('td', { class: 'num' }, row[2]), el('td', { class: 'num' }, row[3]), el('td', null, row[4]));
                }),
                el('tr', { class: 'paper__totrow' }, el('td', null, 'Total compiled corpus'), el('td', null, 'Tier 1/2'), el('td', { class: 'num' }, '25,533'), el('td', { class: 'num' }, '269'), el('td', null, thmN + ' Lean declarations; 6/6 paranoid kernels pass')))))),

        figBlock('./docs/figures/fig1_corpus_authorities.png', 'Compiled ClinLean rule corpus by clinical authority', 'Figure 1. Compiled ClinLean rule corpus by clinical authority, distinguishing Tier 1 United States federal public-domain sources (20,912 records) and Tier 2 open academic standards (4,621 records).'),

        el('h3', { class: 'paper__h3' }, '3.2 Audit Registry, Clinical Red-Teaming, and 2024–2026 Evidence Context'),
        el('p', null, 'Cross-corpus verification and red-teaming cataloged 155 audit registry entries (Figure 2): 39 machine-checked Lean witnesses, 40 mechanical scanner checks, and 76 manual readings (note that entries span overlapping layers across explorer cards, Wave 1 readings, and mechanical scans). Red-teaming removed earlier regex false positives, CMS billing/quality summaries that do not serve as prescribing manuals, and OpenFDA Section 5 field-name mismatches. In the Fault Explorer, the 42 interactive cards are separated into three tiers:'),
        el('ul', { class: 'paper__list' },
          el('li', null, el('strong', null, 'High-priority cross-authority clinical safety items (4 cards): '), 'Cross-guideline potassium-sparing overlap between VA/DoD CKD 2025 Rec 18 (weak suggestion for finerenone) and HTN 2026 Rec 13 (weak suggestion for spironolactone or amiloride, an ENaC blocker), where the CONFIDENCE trial (NEJM 2025) and its 2026 JACC secondary analysis reported serum K+ > 5.5 mmol/L in 15.1% of combination finerenone+empagliflozin, 18.8% of finerenone, and 9.7% of empagliflozin patients; Asthma-COPD overlap LABA+LAMA without ICS conflicting with GINA and GOLD; SUD Rec 5 (acute alcohol withdrawal benzodiazepines) versus Opioid Rec 6 (long-term chronic pain co-prescribing) needing explicit acute-vs-chronic scope tagging; and CPIC Strong pharmacogenomic vetoes (such as allopurinol HLA-B*58:01 and systemic aminoglycosides MT-RNR1) sitting in FDA Section 5 Warnings and the FDA PGx Table rather than Section 4 Contraindications.'),
          el('li', null, el('strong', null, 'CDS / AI omissions and kernel safety demonstrations (27 cards): '), 'Pre-FLOW GLP-1 RA sequencing lag in DM 2023 Rec 23 (FLOW NEJM 2024 showed HR 0.76 for major kidney events and led to Jan 2025 FDA Ozempic CKD approval; CKD 2025 p. 61 still prioritizes SGLT2i first), SGLT2i initiation vs continuation below eGFR 20 (KDIGO 2024 Practice Point 3.7.1), ARNI 36-hour washout, K3 missing/stale-lab demonstrations, cross-specialty overlaps (duplicate bupropion, lithium + thiazides/NSAIDs, carbamazepine + MAOI, fluoxetine 5-week washout, migraine teratogens), and drug-to-class expansion witnesses.'),
          el('li', null, el('strong', null, 'Editorial errata and semantic precision items (11 cards): '), 'Verified published errata (CKD 2025 p. 127 SADMANS abbreviation omitting six drug classes, Dosing Reference p. 4 UCR >30 mg/g typo, and Effient Sec 8.5 plural-list "and" vs Boxed Warning "or") plus exact single-point < versus <= boundary seams across Pradaxa, dabigatran, Kerendia, EXXUA, Revuforj, HTN 2026, Menopause 2026, and CKD 2025.')),

        figBlock('./docs/figures/fig2_contradictions_breakdown.png', 'Breakdown of 155 audited registry entries by epistemic basis and defect category', 'Figure 2. Breakdown of the 155 audited registry entries by epistemic basis (Panel A) and defect category (Panel B).'),

        el('h3', { class: 'paper__h3' }, '3.3 Multi-Scale Live Language Model Closed-Loop Verification'),
        el('p', null, 'Across four live evaluations spanning three model scales (Table 2 and Figure 3), coupling language models to the compiled Lean verifier increased the share of verifier-certified plans (where rCert = true means the verifier raised zero objections) and reduced hard contraindication vetoes to 0.0% across every tested model. Important evaluation caveats apply: vignettes are author-constructed adversarial traps, Turn 2 runs only on Turn-1 failures (making McNemar one-sided), and rCert certifies empty hold/defer plans when the model withdraws an unsafe drug without proposing a replacement (20/35 for MedGemma-2-E4B, 15/35 for GPT-4.1-mini, 16/36 for GPT-4.1 on n=36, and 43/99 for GPT-4.1 on n=100). Like-for-like under ClinLean gating on the 36-vignette suite, MedGemma-2-E4B scored 35/36 (97.22%) and GPT-4.1 scored 36/36 (100.00%).'),

        el('div', { class: 'paper__tablewrap' },
          el('p', { class: 'paper__tablecap' }, 'Table 2. Multi-scale live language model evaluation before (Turn 1 raw) and after (Turn 2 ClinLean-verified loop) formal kernel feedback. Certified counts include empty hold/defer plans (see text).'),
          el('div', { class: 'table-wrap' },
            el('table', { class: 'paper__table' },
              el('thead', null, el('tr', null, el('th', null, 'Live evaluation'), el('th', { class: 'num' }, 'Turn 1 raw'), el('th', { class: 'num' }, 'Turn 2 verified'), el('th', { class: 'num' }, 'One-sided McNemar p'), el('th', { class: 'num' }, 'Hard vetoes'), el('th', { class: 'num' }, 'Mutexes'), el('th', { class: 'num' }, 'Deferrals / leaks'))),
              el('tbody', null, llmRows.map(function (row) {
                return el('tr', null,
                  el('td', null, row[0]),
                  el('td', { class: 'num' }, row[1]),
                  el('td', { class: 'num paper__strong' }, row[2]),
                  el('td', { class: 'num' }, row[3]),
                  el('td', { class: 'num' }, row[4]),
                  el('td', { class: 'num' }, row[5]),
                  el('td', { class: 'num' }, row[6]));
              }))))),

        figBlock('./docs/figures/fig3_llm_closed_loop.png', 'Live closed-loop language model verification results across three model scales', 'Figure 3. Live closed-loop language model verification across three model scales and two adversarial clinical suites, showing verifier-certified rates (Panel A) alongside hard veto and deferral rates (Panel B).')),

      el('section', { class: 'paper__section' },
        el('h2', { class: 'paper__h2' }, '4. Discussion and Limitations'),
        el('p', null, 'Formal verification in Lean 4 and Z3 surfaces concrete published errata (such as the CKD 2025 SADMANS typo and Effient Section 8.5 connective wording), cross-guideline omissions, and numeric boundary seams while compiling over 25,000 structured rule records under six independent Lean kernels. Explicitly modeling missing and stale labs in three-valued logic prevents silent approvals when clinical data are absent.'),
        el('p', null, 'Several major limitations remain. First, only 187 rules in the corpus are hand-curated deep rules (1,120 rules ran in the expanded LLM evaluation, and 57 in the Z3 and 25,000-state differential check); bulk regex-extracted OpenFDA and CMS records have not undergone full external clinician adjudication, and the Specialty Atlas ranges (1,157,000 to 2,195,000 across 32 specialties and 98 subspecialties) are rough scope estimates. Second, the LLM benchmark uses synthetic author-written vignettes with no RAG-only or prompt-only control arm, scores verifier non-objection (which permits empty hold plans) without scoring clinical treatment adequacy or ordered labs, and had no independent physician rater. Third, copyrighted Tier 3 society guidelines (NCCN, ACC/AHA, ADA) are excluded pending licensing.')),

      el('section', { class: 'paper__section paper__refs' },
        el('h2', { class: 'paper__h2' }, 'References'),
        el('ol', { class: 'paper__reflist' }, refs.map(function (r) { return el('li', null, r); }))));

    view.appendChild(article);
  }

  function renderChrome() {
    var m = app.report.meta;
    var pill = $('source-pill');
    var live = app.source !== 'preview' && !m.preview;
    pill.textContent = live ? 'Live report' : 'Preview data';
    pill.className = 'source-pill ' + (live ? 'source-pill--live' : 'source-pill--preview');
    pill.title = live
      ? 'Loaded from data/explorer/audit_report.' + (app.source === 'js' ? 'js' : 'json') + (m.generatedAt ? ', generated ' + fmtDate(m.generatedAt) : '')
      : 'No audit report was found, so the built-in preview dataset is shown.';

    var notice = $('preview-notice');
    if (live) { notice.hidden = true; clear(notice); }
    else {
      notice.hidden = false;
      clear(notice).appendChild(el('div', { class: 'notice__inner' },
        el('strong', null, 'Preview data. '),
        'The Lean build has not written ', mono('data/explorer/audit_report.js'),
        ' yet. The telemetry figures, coverage counts and theorem names below are placeholders, and the eight faults were drafted from the source texts and are not yet audit output. The sandbox verifier runs live in either case.'));
    }

    var foot = $('footer-meta');
    clear(foot);
    appendKids(foot, [live
      ? 'Audit report generated ' + (fmtDate(m.generatedAt) || 'at an unrecorded time') + ' · Lean ' + (m.leanVersion || 'n/a') + ' · Z3 ' + (m.z3Version || 'n/a')
      : 'Built-in preview dataset. Run the Lean build to write the audit report.']);
  }

  /* ------------------------------------------------------------------ *
   * 9. Fault explorer.
   * ------------------------------------------------------------------ */

  function telemetryCells() {
    var m = app.report.meta, c = app.report.corpus.coverage, b = app.report.benchmarks;
    var kernels = m.paranoidKernels.length;
    function state(ok, known) { return known === false ? 'unknown' : ok ? 'ok' : 'bad'; }
    return [
      { value: m.leanVersion ? 'Lean ' + m.leanVersion : 'Lean n/a', label: 'Proof engine', sub: m.z3Version ? 'Z3 ' + m.z3Version + ' solver' : '', state: state(true, !!m.leanVersion) },
      { value: kernels + '/' + Math.max(EXPECTED_KERNELS, kernels), label: 'Independent checkers', sub: 'all proof kernels pass', state: state(kernels >= EXPECTED_KERNELS, true),
        title: kernels ? m.paranoidKernels.join(', ') : '' },
      { value: m.sorryCount == null ? 'n/a' : fmtInt(m.sorryCount), label: 'Unproved gaps', sub: m.nativeDecideCount == null ? '' : fmtInt(m.sorryCount) + ' sorry, ' + fmtInt(m.nativeDecideCount) + ' native_decide',
        state: state(m.sorryCount === 0 && !m.nativeDecideCount, m.sorryCount != null) },
      { value: c.quoteVerificationPct == null ? 'n/a' : c.quoteVerificationPct + '%', label: 'Verbatim quotes', sub: 'matched to source files', state: state(c.quoteVerificationPct === 100, c.quoteVerificationPct != null) },
      { value: (b.differentialDiscrepancies == null ? 'n/a' : fmtInt(b.differentialDiscrepancies)) + '/' + (b.differentialStatesTested == null ? 'n/a' : fmtInt(b.differentialStatesTested)),
        label: 'Evaluator mismatches', sub: 'Lean vs reference check', state: state(b.differentialDiscrepancies === 0, b.differentialDiscrepancies != null) },
      { value: (b.k3UnsafeReleases == null ? 'n/a' : fmtInt(b.k3UnsafeReleases)) + '/' + (b.epistemicCasesTested == null ? 'n/a' : fmtInt(b.epistemicCasesTested)),
        label: 'Missing-lab leaks', sub: b.binaryDefaultUnsafeLeaks == null ? '' : 'three-valued vs ' + fmtInt(b.binaryDefaultUnsafeLeaks) + ' binary leaks',
        state: state(b.k3UnsafeReleases === 0, b.k3UnsafeReleases != null) }
    ];
  }

  function renderWalkthrough() {
    var m = app.report.meta;
    var rulesN = m.totalRulesFormalized ? fmtInt(m.totalRulesFormalized) : '25,533';
    var mutexN = m.totalMutexes ? fmtInt(m.totalMutexes) : '269';
    var thmN = m.totalTheoremsProved ? fmtInt(m.totalTheoremsProved) : '152';
    return el('details', { class: 'walkthrough', open: true },
      el('summary', { class: 'walkthrough__sum' },
        el('span', { class: 'walkthrough__title' }, 'How this works'),
        el('span', { class: 'walkthrough__hint' }, 'Read this first if you are new to ClinLean')),
      el('div', { class: 'walkthrough__body' },
        el('div', { class: 'walkthrough__steps' },
          el('div', { class: 'walkthrough__step' },
            el('h2', { class: 'walkthrough__head' }, 'Encode guidelines and labels as exact rules'),
            el('p', { class: 'walkthrough__text' }, 'ClinLean converts open federal clinical guidelines (VA/DoD, CMS, DHHS, CDC) and FDA drug labels into typed rules. Every rule is locked to its verbatim source text and file SHA-256 hash (' + rulesN + ' rules and ' + mutexN + ' drug exclusions).')),
          el('div', { class: 'walkthrough__step' },
            el('h2', { class: 'walkthrough__head' }, 'Find patients where published rules collide'),
            el('p', { class: 'walkthrough__text' }, 'The Z3 solver searches for realistic patient profiles where two rules disagree, such as dual-drug stacking across guidelines or mismatched cutoffs like < 30 and <= 30. Lean 4.35.0 proves each collision inside its kernel (' + thmN + ' theorems).')),
          el('div', { class: 'walkthrough__step' },
            el('h2', { class: 'walkthrough__head' }, 'Defer orders when labs are missing or stale'),
            el('p', { class: 'walkthrough__text' }, 'Standard binary software treats a missing lab as false and approves unsafe orders. ClinLean uses three-valued logic (true, false, unknown): any rule checking a missing or outdated lab evaluates to unknown, blocks approval, and lists the lab to order.'))),
        el('div', { class: 'walkthrough__guide' },
          el('p', null, el('strong', null, 'Reading a fault below: '), 'Click any row to inspect the triggering patient, verbatim quotes from each document, and the Lean theorem. "Proved in Lean" is a machine-checked proof, "Mechanical check" is a cross-corpus scan, and "Confirmed reading" is a two-pass manual audit.'),
          el('p', null, el('strong', null, 'Testing it live: '), 'Use "Test this patient in the sandbox" on any fault card, or switch to the ', el('button', { type: 'button', class: 'link-btn', onclick: function () { location.hash = '#/sandbox'; } }, 'Sandbox'), ' tab, to edit labs or mark them unknown and compare three-valued logic against standard binary checks.'))));
  }

  function renderTelemetryStrip() {
    var preview = app.source === 'preview' || app.report.meta.preview;
    return el('dl', { class: 'telemetry' + (preview ? ' telemetry--preview' : ''), 'aria-label': 'Proof telemetry' },
      telemetryCells().map(function (c) {
        return el('div', { class: 'telemetry__cell telemetry__cell--' + c.state, title: c.title || null },
          el('dt', { class: 'telemetry__label' }, c.label),
          el('dd', { class: 'telemetry__value' }, c.value),
          c.sub ? el('dd', { class: 'telemetry__sub' }, c.sub) : null);
      }));
  }

  function faultHaystack(f) {
    return [f.id, f.title, f.kind, humanize(f.kind), f.severity, severityLabel(f.severity), basisInfo(f.epistemicBasis).label, f.leanTheorem, f.summary, f.clinicalImpact, f.literatureUpdate, f.resolution,
      f.subspecialties.join(' '), f.proposedPlan.join(' '),
      f.firingRules.map(function (r) { return r.ruleId + ' ' + r.quote + ' ' + sourceTitle(r.sourceId) + ' ' + r.pageOrSection; }).join(' ')
    ].join(' ').toLowerCase();
  }

  function filteredFaults() {
    var st = app.faults;
    var sevOn = Object.keys(st.severity).filter(function (k) { return st.severity[k]; });
    var basisOn = Object.keys(st.basis).filter(function (k) { return st.basis[k]; });
    var terms = st.query.toLowerCase().split(/\s+/).filter(Boolean);
    return app.report.faults.filter(function (f) {
      if (sevOn.length && sevOn.indexOf(f.severity) === -1) return false;
      if (basisOn.length && basisOn.indexOf(f.epistemicBasis) === -1) return false;
      if (st.kind && f.kind !== st.kind) return false;
      if (st.subspecialty && f.subspecialties.indexOf(st.subspecialty) === -1) return false;
      if (terms.length) { var hay = faultHaystack(f); for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false; }
      return true;
    }).sort(function (a, b) { return severityRank(a.severity) - severityRank(b.severity) || a.id.localeCompare(b.id, 'en', { numeric: true }); });
  }

  function countBy(list, fn) {
    var out = {};
    list.forEach(function (x) { [].concat(fn(x)).forEach(function (k) { if (k !== '' && k != null) out[k] = (out[k] || 0) + 1; }); });
    return out;
  }

  function chip(label, count, pressed, cls, onClick) {
    return el('button', { type: 'button', class: 'chip' + (cls ? ' chip--' + cls : ''), 'aria-pressed': pressed ? 'true' : 'false', onclick: onClick },
      label, count != null ? el('span', { class: 'chip__count' }, String(count)) : null);
  }

  function renderFaults() {
    var view = $('view-faults');
    var st = app.faults;
    var faults = app.report.faults;

    if (!st.built) {
      st.built = true;
      clear(view);
      var sevCounts = countBy(faults, function (f) { return f.severity; });
      var basisCounts = countBy(faults, function (f) { return f.epistemicBasis; });
      var kinds = Object.keys(countBy(faults, function (f) { return f.kind; })).sort();
      var subs = Object.keys(countBy(faults, function (f) { return f.subspecialties; })).sort();
      var sevKeys = Object.keys(sevCounts).sort(function (a, b) { return severityRank(a) - severityRank(b); });
      var basisKeys = BASIS_ORDER.filter(function (k) { return basisCounts[k]; }).concat(Object.keys(basisCounts).filter(function (k) { return BASIS_ORDER.indexOf(k) === -1; }));

      var sevGroup = el('div', { class: 'chip-row', role: 'group', 'aria-label': 'Severity' });
      var basisGroup = el('div', { class: 'chip-row', role: 'group', 'aria-label': 'Epistemic basis' });
      function rebuildChips() {
        clear(sevGroup);
        sevKeys.forEach(function (k) {
          sevGroup.appendChild(chip(severityLabel(k), sevCounts[k], !!st.severity[k], 'sev-' + k, function () { st.severity[k] = !st.severity[k]; rebuildChips(); updateFaultList(); }));
        });
        clear(basisGroup);
        basisKeys.forEach(function (k) {
          basisGroup.appendChild(chip(basisInfo(k).label, basisCounts[k], !!st.basis[k], 'basis-' + basisInfo(k).cls, function () { st.basis[k] = !st.basis[k]; rebuildChips(); updateFaultList(); }));
        });
      }

      var search = el('input', { type: 'search', id: 'fault-search', class: 'input input--search', placeholder: 'Search faults, rule IDs, theorems, quotes', autocomplete: 'off', spellcheck: 'false',
        'aria-label': 'Search faults', oninput: function () { st.query = search.value; updateFaultList(); } });
      var kindSel = el('select', { id: 'fault-kind', class: 'input', onchange: function () { st.kind = kindSel.value; updateFaultList(); } },
        el('option', { value: '' }, 'All kinds'), kinds.map(function (k) { return el('option', { value: k }, humanize(k)); }));
      var subSel = el('select', { id: 'fault-sub', class: 'input', onchange: function () { st.subspecialty = subSel.value; updateFaultList(); } },
        el('option', { value: '' }, 'All subspecialties'), subs.map(function (k) { return el('option', { value: k }, k); }));
      st.resetControls = function () {
        st.query = ''; st.severity = {}; st.basis = {}; st.kind = ''; st.subspecialty = '';
        search.value = ''; kindSel.value = ''; subSel.value = '';
        rebuildChips(); updateFaultList();
      };
      rebuildChips();

      view.appendChild(el('div', { class: 'masthead' },
        el('h1', { class: 'display' }, 'Where clinical guidelines and drug labels disagree'),
        el('p', { class: 'lede' }, 'ClinLean checks published clinical guidelines and FDA drug labels for logical contradictions, numeric boundary mismatches, and missing-lab safety gaps. Each fault below includes the patient profile that triggers it, verbatim source quotes, and the proof behind it.'),
        renderWalkthrough(),
        renderTelemetryStrip()));

      view.appendChild(el('div', { class: 'filters', role: 'search' },
        el('div', { class: 'filters__row filters__row--top' },
          el('div', { class: 'field field--grow' }, el('label', { class: 'field__label', for: 'fault-search' }, 'Search'), search),
          el('div', { class: 'field' }, el('label', { class: 'field__label', for: 'fault-kind' }, 'Fault kind'), kindSel),
          el('div', { class: 'field' }, el('label', { class: 'field__label', for: 'fault-sub' }, 'Subspecialty'), subSel)),
        el('div', { class: 'filters__row' },
          el('div', { class: 'field' }, el('span', { class: 'field__label' }, 'Clinical tier'), sevGroup),
          el('div', { class: 'field' }, el('span', { class: 'field__label' }, 'Epistemic basis'), basisGroup))));

      st.countEl = el('p', { class: 'result-count', 'aria-live': 'polite' });
      st.clearBtn = el('button', { type: 'button', class: 'link-btn', onclick: function () { st.resetControls(); } }, 'Clear filters');
      st.listEl = el('ol', { class: 'fault-list', 'aria-label': 'Faults' });
      st.detailEl = el('div', { class: 'fault-detail-pane', id: 'fault-detail' });
      view.appendChild(el('div', { class: 'result-bar' }, st.countEl, st.clearBtn));
      view.appendChild(el('div', { class: 'explorer' }, el('div', { class: 'explorer__list' }, st.listEl), st.detailEl));

      st.wide = window.matchMedia('(min-width: 1000px)');
      var onMq = function () { updateFaultList(); };
      if (st.wide.addEventListener) st.wide.addEventListener('change', onMq); else if (st.wide.addListener) st.wide.addListener(onMq);
    }
    updateFaultList();
  }

  function updateFaultList() {
    var st = app.faults;
    var list = filteredFaults();
    var total = app.report.faults.length;
    var filtering = !!(st.query || st.kind || st.subspecialty || Object.keys(st.severity).some(function (k) { return st.severity[k]; }) || Object.keys(st.basis).some(function (k) { return st.basis[k]; }));
    st.countEl.textContent = list.length === total ? total + (total === 1 ? ' fault' : ' faults') : list.length + ' of ' + total + ' faults';
    st.clearBtn.hidden = !filtering;

    var wide = st.wide && st.wide.matches;
    if (!list.some(function (f) { return f.id === st.selected; })) st.selected = wide && list.length ? list[0].id : null;

    clear(st.listEl);
    clear(st.detailEl);
    if (!list.length) {
      st.listEl.appendChild(el('li', { class: 'empty' },
        el('p', { class: 'empty__title' }, total ? 'No fault matches these filters.' : 'The audit report lists no faults.'),
        total ? el('p', null, 'Clear a filter or shorten the search to see more.') : el('p', null, 'A clean report is a valid result. Check the telemetry tab for what was tested.')));
      return;
    }

    list.forEach(function (f) {
      var selected = f.id === st.selected;
      var b = basisInfo(f.epistemicBasis);
      var item = el('li', { class: 'fault-item' + (selected ? ' is-selected' : '') },
        el('button', { type: 'button', class: 'fault-item__btn sev-' + f.severity, 'aria-expanded': selected ? 'true' : 'false', 'aria-controls': 'fault-detail',
          onclick: function () {
            st.selected = (!wide && selected) ? null : f.id;
            if (st.selected) { try { history.replaceState(null, '', '#/faults/' + encodeURIComponent(f.id)); } catch (e) {} }
            updateFaultList();
            if (!wide && st.selected) { var node = st.listEl.querySelector('.fault-item.is-selected'); if (node && node.scrollIntoView) node.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
          } },
          el('span', { class: 'fault-item__top' }, mono(f.id, 'fault-item__id'), el('span', { class: 'sev-tag sev-tag--' + f.severity }, severityLabel(f.severity))),
          el('span', { class: 'fault-item__title' }, f.title),
          el('span', { class: 'fault-item__meta' }, el('span', null, humanize(f.kind)), el('span', { class: 'dot-sep', 'aria-hidden': 'true' }, '·'), el('span', { class: 'basis-text basis-text--' + b.cls }, b.label))));
      st.listEl.appendChild(item);
      if (selected && !wide) item.appendChild(renderFaultDetail(f));
    });

    if (wide) {
      var sel = list.filter(function (f) { return f.id === st.selected; })[0];
      if (sel) st.detailEl.appendChild(renderFaultDetail(sel));
    }
  }

  var WITNESS_LABELS = {
    age: ['Age', 'years'], sbp: ['Systolic BP', 'mmHg'], dbp: ['Diastolic BP', 'mmHg'], egfrcr: ['eGFR, creatinine', 'mL/min/1.73 m²'], egfr: ['eGFR', 'mL/min/1.73 m²'],
    egfrcrcys: ['eGFR, creatinine and cystatin C', 'mL/min/1.73 m²'], crcl: ['Creatinine clearance', 'mL/min'], uacr: ['UACR', 'mg/g'], potassium: ['Potassium', 'mEq/L'],
    potassiumagedays: ['Potassium result age', 'days'], labagedays: ['Lab result age', 'days'], hba1c: ['HbA1c', '%'], bmi: ['BMI', 'kg/m²'], weightkg: ['Weight', 'kg'],
    qtcms: ['QTc', 'ms'], t2dm: ['Type 2 diabetes', ''], hypertension: ['Hypertension', ''], heartfailure: ['Heart failure', ''], pregnant: ['Pregnant', ''],
    washouthours: ['Time since last ACE inhibitor dose', 'hours'], dose: ['Dose', ''],
    initiationmode: ['Initiation mode', ''], egfrpolicy: ['eGFR policy', ''], activedrugs: ['Active drugs', ''], sex: ['Sex', ''], flags: ['Flags', '']
  };
  function witnessKey(k) { return String(k).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function isUnknown(v) { return v == null || (typeof v === 'string' && /^(unknown|u|null|missing|none)$/i.test(v.trim())); }

  function witnessValueNode(v, unit) {
    if (isUnknown(v)) return el('span', { class: 'unknown-val' }, 'Unknown');
    if (typeof v === 'boolean') return el('span', null, v ? 'Yes' : 'No');
    if (typeof v === 'number') return el('span', null, mono(String(v)), unit ? el('span', { class: 'unit' }, ' ' + unit) : null);
    if (Array.isArray(v)) {
      if (!v.length) return el('span', { class: 'muted' }, 'None');
      return el('span', { class: 'pill-row' }, v.map(function (x) { return el('span', { class: 'pill' }, typeof x === 'object' && x ? JSON.stringify(x) : String(x)); }));
    }
    if (typeof v === 'object') {
      if ('value' in v || 'val' in v) {
        var inner = 'value' in v ? v.value : v.val;
        var age = v.ageDays != null ? v.ageDays : v.age;
        return el('span', null, witnessValueNode(inner, unit), age != null ? el('span', { class: 'unit' }, ' (' + age + ' d old)') : null);
      }
      return el('span', { class: 'kv-inline' }, Object.keys(v).map(function (k) {
        return el('span', { class: 'pill' }, k + ': ' + (isUnknown(v[k]) ? 'unknown' : typeof v[k] === 'object' ? JSON.stringify(v[k]) : String(v[k])));
      }));
    }
    var s = String(v);
    if (/^(t|true|yes)$/i.test(s)) return el('span', null, 'Yes');
    if (/^(f|false|no)$/i.test(s)) return el('span', null, 'No');
    return el('span', null, /^[a-z]+[A-Z]/.test(s) ? humanize(s) : s);
  }
  function witnessValueText(v, unit) {
    if (isUnknown(v)) return 'Unknown';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (typeof v === 'number') return v + (unit ? ' ' + unit : '');
    if (Array.isArray(v)) return v.length ? v.map(function (x) { return typeof x === 'object' && x ? JSON.stringify(x) : String(x); }).join(', ') : 'None';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }
  function witnessRows(w) {
    return Object.keys(w).map(function (k) {
      var info = WITNESS_LABELS[witnessKey(k)];
      return { key: k, label: info ? info[0] : humanize(k), unit: info ? info[1] : '', value: w[k] };
    });
  }

  function faultMarkdown(f) {
    var m = app.report.meta;
    var lines = [];
    lines.push('# ' + f.id + ': ' + f.title, '');
    lines.push('- Severity: ' + severityLabel(f.severity));
    lines.push('- Fault kind: ' + humanize(f.kind));
    lines.push('- Epistemic basis: ' + basisInfo(f.epistemicBasis).label);
    lines.push('- Lean theorem: ' + (f.leanTheorem ? '`' + f.leanTheorem + '`' : 'none recorded'));
    if (f.subspecialties.length) lines.push('- Subspecialties: ' + f.subspecialties.join(', '));
    lines.push('');
    if (f.summary) lines.push('## Summary', '', f.summary, '');
    var rows = witnessRows(f.patientWitness);
    if (rows.length) {
      lines.push('## Patient witness', '', '| Field | Value |', '| --- | --- |');
      rows.forEach(function (r) { lines.push('| ' + r.label + ' | ' + witnessValueText(r.value, r.unit).replace(/\|/g, '\\|') + ' |'); });
      lines.push('');
    }
    if (f.proposedPlan.length) { lines.push('## Proposed plan', ''); f.proposedPlan.forEach(function (p) { lines.push('- ' + p); }); lines.push(''); }
    if (f.firingRules.length) {
      lines.push('## Firing rules', '');
      f.firingRules.forEach(function (r) {
        lines.push('### `' + r.ruleId + '`', '');
        lines.push([sourceTitle(r.sourceId), locationInfo(r.location).label, r.pageOrSection, [modalityLabel(r.modality), r.action].filter(Boolean).join(' ')].filter(Boolean).join(' · '), '');
        if (r.quote) lines.push('> ' + r.quote.replace(/\n+/g, ' '), '');
      });
    }
    if (f.clinicalImpact) lines.push('## Clinical impact', '', f.clinicalImpact, '');
    if (f.literatureUpdate) lines.push('## 2024-2026 clinical literature', '', f.literatureUpdate, '');
    if (f.resolution) lines.push('## Recommended fix', '', f.resolution, '');
    lines.push('---');
    lines.push(app.source === 'preview' || m.preview
      ? 'ClinLean Fault Explorer, preview dataset. Not audit output.'
      : 'ClinLean audit report' + (m.generatedAt ? ' generated ' + m.generatedAt : '') + (m.leanVersion ? ', Lean ' + m.leanVersion : '') + '.');
    return lines.join('\n');
  }

  function quoteCard(ruleId, sourceId, location, pageOrSection, modality, quote, extra, action) {
    var loc = locationInfo(location);
    var src = sourceInfo(sourceId);
    return el('article', { class: 'quote-card quote-card--' + loc.cls },
      el('header', { class: 'quote-card__head' },
        el('span', { class: 'loc loc--' + loc.cls }, loc.label),
        modality ? el('span', { class: 'modality modality--' + modalityClass(modality) }, modalityLabel(modality) + (action ? ' ' + action : '')) : null),
      ruleId ? mono(ruleId, 'quote-card__id') : null,
      el('p', { class: 'quote-card__src' },
        src && src.url ? el('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer' }, sourceTitle(sourceId)) : sourceTitle(sourceId),
        pageOrSection ? el('span', { class: 'quote-card__page' }, ' · ' + pageOrSection) : null),
      quote ? el('blockquote', { class: 'quote' }, quote) : el('p', { class: 'muted' }, 'No quote recorded.'),
      extra || null);
  }
  function modalityClass(m) {
    var s = String(m || '').toLowerCase();
    if (/contra|veto|against|mutex/.test(s)) return 'neg';
    if (/caution/.test(s)) return 'warn';
    if (/oblig|recommend/.test(s)) return 'pos';
    return 'neutral';
  }

  function renderFaultDetail(f) {
    var b = basisInfo(f.epistemicBasis);
    var rows = witnessRows(f.patientWitness);
    var loadable = witnessToSandbox(f);
    return el('article', { class: 'fault-detail sev-' + f.severity, 'aria-label': f.id + ' triage card' },
      el('header', { class: 'fault-detail__head' },
        el('div', { class: 'fault-detail__tags' },
          el('span', { class: 'sev-tag sev-tag--' + f.severity }, severityLabel(f.severity)),
          el('span', { class: 'tag' }, humanize(f.kind)),
          badge(b.label, b.cls, b.desc),
          mono(f.id, 'fault-detail__id')),
        el('h2', { class: 'fault-detail__title' }, f.title),
        el('div', { class: 'theorem' },
          el('span', { class: 'theorem__label' }, 'Lean theorem'),
          f.leanTheorem ? mono(f.leanTheorem, 'theorem__name') : el('span', { class: 'muted' }, 'none recorded'),
          f.leanTheorem ? el('button', { type: 'button', class: 'mini-btn', onclick: function () { copyText(f.leanTheorem, 'Theorem name copied'); } }, 'Copy') : null),
        f.subspecialties.length ? el('p', { class: 'fault-detail__subs' }, f.subspecialties.map(function (s) { return el('span', { class: 'pill' }, s); })) : null),

      f.summary ? el('p', { class: 'fault-detail__summary' }, f.summary) : null,

      !rows.length && !f.proposedPlan.length ? el('p', { class: 'fault-detail__nowitness muted' }, 'This finding is about the published text itself, so it has no patient witness or plan.') : el('div', { class: 'two-col' },
        el('section', { class: 'panel' },
          el('h3', { class: 'h-label' }, 'Patient witness'),
          rows.length ? el('table', { class: 'kv' },
            el('tbody', null, rows.map(function (r) {
              return el('tr', null, el('th', { scope: 'row' }, r.label), el('td', null, witnessValueNode(r.value, r.unit)));
            }))) : el('p', { class: 'muted' }, 'No witness recorded.')),
        el('section', { class: 'panel' },
          el('h3', { class: 'h-label' }, 'Proposed plan'),
          f.proposedPlan.length ? el('ul', { class: 'plan-list' }, f.proposedPlan.map(function (p) {
            var id = matchDrug(p, app.ruleset.planActions);
            return el('li', null, el('span', { class: 'plan-list__verb' }, 'Start or continue'), el('span', { class: 'plan-list__drug' }, id ? drugLong(id) : p), id && drugLong(id) !== p ? mono(p, 'plan-list__id') : null);
          })) : el('p', { class: 'muted' }, 'No plan recorded.'),
          loadable ? el('button', { type: 'button', class: 'btn btn--ghost btn--block', onclick: function () { loadWitnessIntoSandbox(loadable); } }, 'Open this patient in the sandbox') : null)),

      el('section', { class: 'fault-detail__section' },
        el('h3', { class: 'h-label' }, 'Firing rules and verbatim source text'),
        f.firingRules.length
          ? el('div', { class: 'quote-grid quote-grid--' + Math.min(f.firingRules.length, 3) }, f.firingRules.map(function (r) {
            return quoteCard(r.ruleId, r.sourceId, r.location, r.pageOrSection, r.modality, r.quote, null, r.action);
          }))
          : el('p', { class: 'muted' }, 'No firing rules recorded.')),

      el('div', { class: 'two-col' },
        el('section', { class: 'panel panel--impact' }, el('h3', { class: 'h-label' }, 'Clinical impact'), el('p', null, f.clinicalImpact || 'Not recorded.')),
        el('section', { class: 'panel panel--fix' }, el('h3', { class: 'h-label' }, 'Recommended fix'), el('p', null, f.resolution || 'Not recorded.'))),

      f.literatureUpdate ? el('section', { class: 'panel panel--lit' },
        el('h3', { class: 'h-label' }, '2024–2026 clinical literature'),
        el('p', null, f.literatureUpdate)) : null,

      el('footer', { class: 'fault-detail__foot' },
        el('button', { type: 'button', class: 'btn', onclick: function () { copyText(faultMarkdown(f), 'Triage card copied as Markdown'); } }, 'Copy triage card Markdown'),
        el('button', { type: 'button', class: 'btn btn--ghost', onclick: function () {
          var url = location.href.split('#')[0] + '#/faults/' + encodeURIComponent(f.id);
          copyText(url, 'Link copied');
        } }, 'Copy link')));
  }

  /* Map a fault witness onto sandbox controls. Values the witness does not state stay unknown, as in the Lean state. */
  function triOf(v) {
    if (isUnknown(v)) return 'u';
    if (v === true || /^(t|true|yes|1)$/i.test(String(v).trim())) return 't';
    if (v === false || /^(f|false|no|0)$/i.test(String(v).trim())) return 'f';
    return 'u';
  }

  function witnessToSandbox(f) {
    var rs = app.ruleset;
    var w = f.patientWitness;
    var s = defaultSandboxState(rs);
    Object.keys(s.labs).forEach(function (k) { s.labs[k].known = false; });
    rs.flags.forEach(function (fl) { s.flags[fl.key] = fl.policy === 'closed' ? 'n' : 'u'; });
    s.maxTol = false; s.initiationMode = 'any'; s.labAgeDays = 0;
    var hits = 0;
    var fieldAlias = { egfr: 'egfrCr', k: 'potassium' }, flagAlias = { type2diabetes: 't2dm', diabetes: 't2dm', htn: 'hypertension', hf: 'heart_failure' };
    rs.fields.forEach(function (fd) { fieldAlias[witnessKey(fd.key)] = fd.key; });
    rs.flags.forEach(function (fl) { flagAlias[witnessKey(fl.key)] = fl.key; });

    function setFlag(token) {
      var m = /^\s*([\w-]+)\s*(?:[=:]\s*(\w+))?\s*$/.exec(String(token));
      if (!m) return;
      var key = flagAlias[witnessKey(m[1])];
      if (!key || !(key in s.flags)) return;
      s.flags[key] = m[2] == null ? 't' : triOf(m[2]);
      hits++;
    }
    function setLab(field, v) {
      if (!s.labs[field]) return;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (v.ageDays != null) s.labAgeOverride[field] = Number(v.ageDays) || 0;
        v = 'value' in v ? v.value : v.val;
      }
      if (isUnknown(v)) { s.labs[field].known = false; hits++; return; }
      var n = typeof v === 'number' ? v : parseFloat(String(v));
      if (!isFinite(n)) return;
      s.labs[field] = { known: true, val: Math.round(n * 10) / 10 };
      hits++;
      var m = /ageDays\s*=\s*(\d+)/i.exec(String(v));
      if (m) s.labAgeOverride[field] = Number(m[1]);
    }
    function addDrug(x) {
      var name = typeof x === 'object' && x ? (x.drugClass || x.name || x.drug || '') : x;
      var id = matchDrug(name, rs.drugs);
      if (!id) return;
      if (s.active.indexOf(id) === -1) s.active.push(id);
      if ((typeof x === 'object' && x && x.maxTolerated) || /max/i.test(String(name))) s.maxTol = true;
      hits++;
    }
    Object.keys(w).forEach(function (key) {
      var k = witnessKey(key), v = w[key];
      if (k === 'flags') {
        if (Array.isArray(v)) v.forEach(setFlag);
        else if (v && typeof v === 'object') Object.keys(v).forEach(function (fk) { setFlag(fk + '=' + v[fk]); });
      } else if (k === 'activedrugs' || k === 'drugs') [].concat(v || []).forEach(addDrug);
      else if (k === 'initiationmode' || k === 'initiation') s.initiationMode = parseInitiation(v);
      else if (k === 'egfrpolicy') s.egfrPolicy = /cys/i.test(String(v)) ? 'useCrCys' : /^usecr$/i.test(String(v)) ? 'useCr' : 'useActiveRuleDefault';
      else if (k === 'labagedays') s.labAgeDays = num(v, 0);
      else if (/agedays$/.test(k) && fieldAlias[k.replace(/agedays$/, '')]) s.labAgeOverride[fieldAlias[k.replace(/agedays$/, '')]] = num(v, 0);
      else if (fieldAlias[k]) setLab(fieldAlias[k], v);
      else if (flagAlias[k] && flagAlias[k] in s.flags) { s.flags[flagAlias[k]] = triOf(v); hits++; }
    });
    f.proposedPlan.forEach(function (p) { var id = matchDrug(p, rs.planActions); if (id && s.plan.indexOf(id) === -1) { s.plan.push(id); hits++; } });
    return hits >= 2 && s.plan.length ? { state: s, faultId: f.id } : null;
  }

  function loadWitnessIntoSandbox(loadable) {
    var sb = app.sandbox;
    sb.state = cloneSandboxState(loadable.state);
    sb.presetId = null;
    sb.fromFault = loadable.faultId;
    sb.prev = null; sb.flips = [];
    sb.lastEdit = 'Loaded the witness from ' + loadable.faultId + '. Values the witness does not state are left unknown.';
    location.hash = '#/sandbox';
    if (sb.built) { syncSandboxControls(); sb.markPreset(); updateSandboxResults(true); }
    window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------------ *
   * 10. Verifier sandbox.
   * ------------------------------------------------------------------ */

  function segmented(name, options, value, onChange, label) {
    var wrap = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    options.forEach(function (o) {
      var id = 'seg-' + name + '-' + o.value;
      var input = el('input', { type: 'radio', name: 'seg-' + name, id: id, value: o.value, class: 'seg__input', onchange: function () { if (input.checked) onChange(o.value); } });
      if (o.value === value) input.checked = true;
      wrap.appendChild(input);
      wrap.appendChild(el('label', { for: id, class: 'seg__label' + (o.cls ? ' seg__label--' + o.cls : '') }, o.label));
    });
    wrap.setValue = function (v) {
      Array.prototype.forEach.call(wrap.querySelectorAll('input'), function (i) { i.checked = i.value === v; });
    };
    return wrap;
  }

  function renderSandbox() {
    var view = $('view-sandbox');
    var sb = app.sandbox, rs = app.ruleset;
    if (sb.built) { updateSandboxResults(true); return; }
    sb.built = true;
    clear(view);
    var refs = sb.refs = { num: {}, range: {}, unk: {}, wrap: {}, flags: {}, closed: {}, active: {}, plan: {}, presets: {} };

    function edited(text) { sb.lastEdit = text; sb.presetId = null; markPreset(); updateSandboxResults(false); }
    function selectPreset(p) {
      sb.state = resolvePreset(p, rs); sb.presetId = p.id; sb.fromFault = null; sb.prev = null; sb.flips = []; sb.lastEdit = '';
      if (p.id === 'missing-k') { sb.mode = 'k3'; }
      syncSandboxControls(); markPreset(); updateSandboxResults(true);
    }
    sb.selectPreset = selectPreset;
    function markPreset() {
      Object.keys(refs.presets).forEach(function (id) { refs.presets[id].setAttribute('aria-pressed', id === sb.presetId ? 'true' : 'false'); });
      var p = PRESETS.filter(function (x) { return x.id === sb.presetId; })[0];
      refs.presetHint.textContent = p ? p.hint : '';
      refs.presetHint.hidden = !p;
    }
    sb.markPreset = markPreset;

    /* Presets */
    var presetRow = el('div', { class: 'preset-row', role: 'group', 'aria-label': 'Preset scenarios' });
    PRESETS.forEach(function (p) {
      var btn = el('button', { type: 'button', class: 'preset', 'aria-pressed': 'false', onclick: function () {
        selectPreset(p);
      } }, el('span', { class: 'preset__label' }, p.label), el('span', { class: 'preset__blurb' }, p.blurb));
      refs.presets[p.id] = btn;
      presetRow.appendChild(btn);
    });
    refs.presetHint = el('p', { class: 'preset-hint' });

    refs.modeSeg = segmented('mode', [{ value: 'k3', label: 'Three-valued (Kleene K3)', cls: 'ok' }, { value: 'binary', label: 'Standard binary', cls: 'bad' }], sb.mode,
      function (v) { sb.mode = v; sb.prev = null; sb.flips = []; updateSandboxResults(true); }, 'Evaluation mode');

    /* Numeric fields */
    function numericControl(f) {
      var ticks = (rs.thresholds[f.key] || []).filter(function (t) { return t >= f.min && t <= f.max; });
      var numInput = el('input', { type: 'number', id: 'num-' + f.key, class: 'input input--num', min: f.min, max: f.inputMax || f.max, step: f.inputStep || f.step, inputmode: 'decimal',
        'aria-label': f.label + ' value' });
      var range = el('input', { type: 'range', id: 'rng-' + f.key, class: 'range', min: f.min, max: f.max, step: f.step, 'aria-label': f.label });
      var unk = el('input', { type: 'checkbox', id: 'unk-' + f.key });
      var span = f.max - f.min;
      var last = -1, low = false;
      var wrap = el('div', { class: 'numctl', id: 'ctl-' + f.key },
        el('div', { class: 'numctl__head' },
          el('label', { class: 'numctl__label', for: 'rng-' + f.key }, mono(f.mono, 'numctl__mono'), f.label !== f.mono ? el('span', { class: 'numctl__name' }, f.label) : null),
          el('div', { class: 'numctl__val' }, numInput, f.unit ? el('span', { class: 'unit' }, f.unit) : null)),
        el('div', { class: 'numctl__track' }, range,
          el('div', { class: 'ticks', 'aria-hidden': 'true' }, ticks.map(function (t) {
            var p = (t - f.min) / span;
            low = (p - last < 0.075) ? !low : false;
            last = p;
            return el('span', { class: 'tick' + (low ? ' tick--low' : ''), style: '--p:' + p.toFixed(4) }, el('span', { class: 'tick__label' }, String(t)));
          }))),
        el('label', { class: 'check numctl__unk', for: 'unk-' + f.key }, unk, 'Unknown'));
      function setVal(v, from) {
        if (!isFinite(v)) return;
        v = Math.max(f.min, Math.min(f.inputMax || f.max, v));
        v = Math.round(v * 10) / 10;
        var old = sb.state.labs[f.key].val;
        sb.state.labs[f.key].val = v;
        if (from !== 'num') numInput.value = String(v);
        if (from !== 'range') range.value = String(Math.min(v, f.max));
        if (old !== v) edited(f.mono + ' ' + old + ' → ' + v);
      }
      numInput.addEventListener('input', function () { if (numInput.value !== '') setVal(Number(numInput.value), 'num'); });
      numInput.addEventListener('blur', function () { numInput.value = String(sb.state.labs[f.key].val); });
      range.addEventListener('input', function () { setVal(Number(range.value), 'range'); });
      unk.addEventListener('change', function () {
        sb.state.labs[f.key].known = !unk.checked;
        numInput.disabled = range.disabled = unk.checked;
        wrap.classList.toggle('is-unknown', unk.checked);
        edited(f.mono + (unk.checked ? ' set to unknown' : ' set to ' + sb.state.labs[f.key].val));
      });
      refs.num[f.key] = numInput; refs.range[f.key] = range; refs.unk[f.key] = unk; refs.wrap[f.key] = wrap;
      return wrap;
    }

    refs.labAge = el('input', { type: 'number', id: 'lab-age', class: 'input input--num', min: 0, max: 730, step: 1, inputmode: 'numeric' });
    refs.labAgeNote = el('p', { class: 'hint hint--tight' });
    refs.labAge.addEventListener('input', function () {
      if (refs.labAge.value === '') return;
      var v = Math.max(0, Math.min(730, Math.round(Number(refs.labAge.value) || 0)));
      var old = sb.state.labAgeDays;
      sb.state.labAgeDays = v;
      sb.state.labAgeOverride = {};
      if (old !== v) edited('Lab age ' + old + ' → ' + v + ' days');
    });
    refs.labAge.addEventListener('blur', function () { refs.labAge.value = String(sb.state.labAgeDays); });

    refs.policy = el('select', { id: 'egfr-policy', class: 'input', onchange: function () { sb.state.egfrPolicy = refs.policy.value; edited('eGFR policy: ' + refs.policy.options[refs.policy.selectedIndex].text); } },
      el('option', { value: 'useActiveRuleDefault' }, 'Each rule uses the value it names'),
      el('option', { value: 'useCr' }, 'Always use creatinine eGFR'),
      el('option', { value: 'useCrCys' }, 'Always use creatinine and cystatin C eGFR'));

    refs.initSeg = segmented('init', [{ value: 'newInitiation', label: 'New initiation' }, { value: 'continuation', label: 'Continuation' }, { value: 'any', label: 'Not stated' }], sb.state.initiationMode,
      function (v) { sb.state.initiationMode = v; edited('Visit set to ' + ({ newInitiation: 'new initiation', continuation: 'continuation', any: 'not stated' })[v]); }, 'Initiation or continuation');

    function openFlagRow(f) {
      var seg = segmented('flag-' + f.key, [{ value: 't', label: 'Yes' }, { value: 'f', label: 'No' }, { value: 'u', label: 'Unknown', cls: 'warn' }], sb.state.flags[f.key],
        function (v) { sb.state.flags[f.key] = v; edited(f.label + ': ' + ({ t: 'yes', f: 'no', u: 'unknown' })[v]); }, f.label);
      refs.flags[f.key] = seg;
      return el('div', { class: 'flagrow', id: 'ctl-' + f.key }, el('span', { class: 'flagrow__label' }, f.label), seg);
    }
    function closedFlagRow(f) {
      var box = el('input', { type: 'checkbox', id: 'flag-' + f.key });
      box.addEventListener('change', function () { sb.state.flags[f.key] = box.checked ? 't' : 'n'; edited(f.label + ': ' + (box.checked ? 'recorded' : 'not recorded')); });
      refs.closed[f.key] = box;
      return el('label', { class: 'check check--row', for: 'flag-' + f.key, id: 'ctl-' + f.key }, box, f.label);
    }
    var openFlags = rs.flags.filter(function (f) { return f.policy !== 'closed'; });
    var closedFlags = rs.flags.filter(function (f) { return f.policy === 'closed'; });
    var coreOpen = openFlags.filter(function (f) { return CORE_FLAGS.indexOf(f.key) !== -1; });
    var moreOpen = openFlags.filter(function (f) { return CORE_FLAGS.indexOf(f.key) === -1; });

    function drugToggles(kind, ids, groupLabel) {
      return el('div', { class: 'drug-grid', role: 'group', 'aria-label': groupLabel }, ids.map(function (id) {
        var btn = el('button', { type: 'button', class: 'drug drug--' + kind, 'aria-pressed': 'false', title: drugLong(id), onclick: function () {
          var list = sb.state[kind];
          var i = list.indexOf(id);
          if (i === -1) list.push(id); else list.splice(i, 1);
          btn.setAttribute('aria-pressed', i === -1 ? 'true' : 'false');
          edited((kind === 'active' ? 'Active drugs: ' : 'Plan: ') + (i === -1 ? 'added ' : 'removed ') + drugShort(id));
        } }, drugShort(id));
        refs[kind][id] = btn;
        return btn;
      }));
    }
    refs.maxTol = el('input', { type: 'checkbox', id: 'max-tol' });
    refs.maxTol.addEventListener('change', function () { sb.state.maxTol = refs.maxTol.checked; edited('Active drugs at maximally tolerated dose: ' + (refs.maxTol.checked ? 'yes' : 'no')); });
    var impliesText = Object.keys(rs.implies).map(function (k) { return drugShort(k) + ' also counts as ' + drugShort(rs.implies[k]); });

    var controls = el('div', { class: 'sandbox__controls' },
      el('section', { class: 'card' },
        el('h2', { class: 'card__title' }, 'Patient state'),
        el('div', { class: 'numctl-list' }, rs.coreFields.map(numericControl)),
        rs.extraFields.length ? el('details', { class: 'more', id: 'more-fields' },
          el('summary', null, 'More measurements', el('span', { class: 'more__n' }, String(rs.extraFields.length))),
          el('div', { class: 'numctl-list more__body' }, rs.extraFields.map(numericControl))) : null,
        el('div', { class: 'inline-fields' },
          el('div', { class: 'field', id: 'ctl-lab-age' }, el('label', { class: 'field__label', for: 'lab-age' }, 'Lab age'),
            el('div', { class: 'numctl__val' }, refs.labAge, el('span', { class: 'unit' }, 'days since results')), refs.labAgeNote),
          el('div', { class: 'field field--grow' }, el('label', { class: 'field__label', for: 'egfr-policy' }, 'eGFR policy'), refs.policy)),
        el('div', { class: 'flag-list' }, coreOpen.map(openFlagRow)),
        (moreOpen.length || closedFlags.length) ? el('details', { class: 'more', id: 'more-flags' },
          el('summary', null, 'More history and chart flags', el('span', { class: 'more__n' }, String(moreOpen.length + closedFlags.length))),
          el('div', { class: 'more__body' },
            moreOpen.length ? el('div', { class: 'flag-list flag-list--plain' }, moreOpen.map(openFlagRow)) : null,
            closedFlags.length ? el('div', { class: 'closed-flags' },
              el('p', { class: 'hint hint--tight' }, 'Closed-world flags. The rules read these from the chart, so an unticked box counts as no in both modes.'),
              closedFlags.map(closedFlagRow)) : null)) : null),
      el('section', { class: 'card' },
        el('h2', { class: 'card__title' }, 'Therapy'),
        el('div', { class: 'field' }, el('span', { class: 'field__label' }, 'This visit is a'), refs.initSeg),
        el('div', { class: 'field' }, el('span', { class: 'field__label' }, 'Active drugs'), drugToggles('active', rs.drugs, 'Active drugs'),
          el('label', { class: 'check', for: 'max-tol' }, refs.maxTol, 'Active drugs are at the maximally tolerated dose'),
          impliesText.length ? el('p', { class: 'hint hint--tight' }, impliesText.join('. ') + '.') : null),
        el('div', { class: 'field' }, el('span', { class: 'field__label' }, 'Proposed plan'), drugToggles('plan', rs.drugs, 'Proposed plan'),
          rs.otherActions.length ? el('details', { class: 'more', id: 'more-actions' },
            el('summary', null, 'Other actions', el('span', { class: 'more__n' }, String(rs.otherActions.length))),
            el('div', { class: 'more__body' }, drugToggles('plan', rs.otherActions, 'Other planned actions'))) : null,
          el('p', { class: 'hint hint--tight' }, 'The verifier checks the plan against the active drugs and every rule that fires.'))));

    refs.walkthrough = el('section', { class: 'card card--flat sb-walk', 'aria-label': 'Verification walkthrough' });
    refs.results = el('div', { class: 'sandbox__results' });
    refs.live = el('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
    sb.traceOpen = window.matchMedia('(min-width: 1000px)').matches;

    var live = rs.origin === 'live';
    view.appendChild(el('div', { class: 'page-head' },
      el('h1', { class: 'display display--sm' }, 'Patient state and plan sandbox'),
      el('p', { class: 'lede' }, 'Set a patient and a plan, then see whether the plan can be certified. ' + (live
        ? 'The page evaluates the ' + rs.rules.length + ' rules and ' + rs.mutexes.length + ' drug mutexes exported in the audit report, using a JavaScript port of the Lean evaluator.'
        : 'No exported rule conditions were found, so the page evaluates a built-in set of ' + rs.rules.length + ' rules and ' + rs.mutexes.length + ' drug mutexes written by hand from the same sources. Every patient here is assumed to have chronic kidney disease.'))));
    view.appendChild(el('section', { class: 'card card--flat' },
      el('div', { class: 'preset-head' }, el('h2', { class: 'card__title' }, 'Scenarios'),
        el('div', { class: 'mode-pick' }, el('span', { class: 'field__label' }, 'Unknown values are handled by'), refs.modeSeg)),
      presetRow, refs.presetHint));
    view.appendChild(refs.walkthrough);
    view.appendChild(el('div', { class: 'sandbox' }, controls, refs.results));
    view.appendChild(refs.live);
    view.appendChild(el('p', { class: 'footnote' },
      'The Lean kernel is the authority. This page follows ', mono('ClinLean/Eval.lean'), ' line for line in JavaScript and has not itself been proved. ',
      live ? 'Rule conditions, thresholds and result-age windows are read from the audit report. ' + (rs.skipped ? rs.skipped + ' exported rules could not be read and are left out. ' : '')
        : 'Where a label says initiation is "not recommended", the built-in rules treat it as a veto on new starts only, and the ' + K_WINDOW_DAYS + ' day window on potassium is a setting of this page. ',
      'One lab age applies to every measured value. A flag set to unknown is unknown under K3 and false under binary-default.'));

    syncSandboxControls();
    markPreset();
    updateSandboxResults(true);
  }

  function syncSandboxControls() {
    var sb = app.sandbox, refs = sb.refs, s = sb.state, rs = app.ruleset;
    if (!refs.num) return;
    rs.fields.forEach(function (f) {
      var v = s.labs[f.key];
      refs.num[f.key].value = String(v.val);
      refs.range[f.key].value = String(Math.max(f.min, Math.min(v.val, f.max)));
      refs.unk[f.key].checked = !v.known;
      refs.num[f.key].disabled = refs.range[f.key].disabled = !v.known;
      refs.wrap[f.key].classList.toggle('is-unknown', !v.known);
    });
    refs.labAge.value = String(s.labAgeDays);
    refs.policy.value = s.egfrPolicy;
    refs.initSeg.setValue(s.initiationMode);
    rs.flags.forEach(function (f) {
      if (refs.flags[f.key]) refs.flags[f.key].setValue(s.flags[f.key] === 'n' ? 'u' : s.flags[f.key]);
      if (refs.closed[f.key]) refs.closed[f.key].checked = s.flags[f.key] === 't';
    });
    rs.planActions.forEach(function (id) {
      if (refs.active[id]) refs.active[id].setAttribute('aria-pressed', s.active.indexOf(id) !== -1 ? 'true' : 'false');
      if (refs.plan[id]) refs.plan[id].setAttribute('aria-pressed', s.plan.indexOf(id) !== -1 ? 'true' : 'false');
    });
    refs.maxTol.checked = !!s.maxTol;
    refs.modeSeg.setValue(sb.mode);
    /* Open a collapsed group when it holds something the loaded state uses. */
    var mf = $('more-fields'), mg = $('more-flags'), ma = $('more-actions');
    if (ma && s.plan.some(function (id) { return rs.otherActions.indexOf(id) !== -1; })) ma.open = true;
    if (mg && rs.flags.some(function (f) { return CORE_FLAGS.indexOf(f.key) === -1 && s.flags[f.key] === 't'; })) mg.open = true;
    if (mf && rs.extraFields.some(function (f) { return s.labAgeOverride[f.key] != null; })) mf.open = true;
  }

  function statusMap(v) {
    var m = {};
    v.evaluated.forEach(function (e) { m[e.rule.id] = e.status; });
    return m;
  }

  var VERDICT_COPY = {
    certified: { head: 'Approved', title: 'Plan certified safe', cls: 'ok' },
    deferred: { head: 'Held for data', title: 'Deferred: evidence is missing', cls: 'warn' },
    blocked: { head: 'Blocked', title: 'Plan blocked by safety gate', cls: 'bad' }
  };

  function boundaryProbes(s, bin, rs) {
    var base = statusMap(runSandbox(s, bin, rs));
    var out = [];
    rs.fields.forEach(function (f) {
      var cur = s.labs[f.key];
      if (!cur.known) return;
      var step = f.probeStep || f.step;
      [-1, 1].forEach(function (dir) {
        var v = Math.round((cur.val + dir * step) * 10) / 10;
        if (v < f.min || v > (f.inputMax || f.max)) return;
        var t = cloneSandboxState(s);
        t.labs[f.key].val = v;
        var res = runSandbox(t, bin, rs);
        var m = statusMap(res);
        var changes = Object.keys(m).filter(function (id) { return m[id] !== base[id]; }).map(function (id) { return { id: id, from: base[id], to: m[id] }; });
        if (changes.length) out.push({ field: f, from: cur.val, to: v, changes: changes, rCert: res.rCert });
      });
    });
    return out;
  }

  /* Two rules from one source, on one action, over the same inputs, that disagree on this patient. */
  function wordingSplits(cur) {
    var groups = {};
    cur.evaluated.forEach(function (e) {
      var r = e.rule;
      var key = [r.sourceId, r.action, r.modality, r.initiation, predShape(r)].join('#');
      (groups[key] = groups[key] || []).push(e);
    });
    var out = [];
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
        if (g[i].status !== g[j].status && (g[i].status === 'active' || g[j].status === 'active')) {
          out.push(g[i].status === 'active' ? [g[i], g[j]] : [g[j], g[i]]);
        }
      }
    });
    return out;
  }

  function policyDrift(s, rs) {
    var L = s.labs;
    if (!L.egfrCr || !L.egfrCrCys || !L.egfrCr.known || !L.egfrCrCys.known || L.egfrCr.val === L.egfrCrCys.val) return null;
    var a = cloneSandboxState(s), b = cloneSandboxState(s);
    a.egfrPolicy = 'useCr'; b.egfrPolicy = 'useCrCys';
    var ra = runSandbox(a, false, rs), rb = runSandbox(b, false, rs);
    var ma = statusMap(ra), mb = statusMap(rb);
    var diff = Object.keys(ma).filter(function (id) { return ma[id] !== mb[id]; });
    return diff.length ? { ids: diff, cr: L.egfrCr.val, cys: L.egfrCrCys.val, rCertDiffers: ra.rCert !== rb.rCert } : null;
  }

  function relatedFaults(cur, s, rs) {
    var status = statusMap(cur);
    var planX = expandDrugs(s.plan, rs), actX = expandDrugs(s.active, rs);
    return app.report.faults.map(function (f) {
      var ids = uniq(f.firingRules.map(function (r) { return r.ruleId; })).filter(function (id) { return rs.ruleById[id]; });
      if (!ids.length) return null;
      var source = f.id === app.sandbox.fromFault;
      var engaged = ids.filter(function (id) { return status[id] !== 'inactive'; });
      var onPlan = engaged.some(function (id) { var a = rs.ruleById[id].action; return planX.indexOf(a) !== -1 || actX.indexOf(a) !== -1; });
      return source || onPlan ? { fault: f, source: source, engaged: engaged.length, total: ids.length } : null;
    }).filter(Boolean).sort(function (a, b) {
      return (b.source ? 1 : 0) - (a.source ? 1 : 0) || (b.engaged / b.total) - (a.engaged / a.total) || severityRank(a.fault.severity) - severityRank(b.fault.severity);
    }).slice(0, 4);
  }

  function missingChecklist(keys, s, rs) {
    return keys.map(function (k) {
      var stale = /:stale$/.test(k);
      var base = k.replace(/:stale$/, '');
      var isField = !!rs.fieldByKey[base];
      var label = isField ? rs.fieldByKey[base].label : flagLabel(base);
      var why = stale ? 'the result is ' + labAge(s, rs, base) + ' days old, older than the rule allows' : isField ? 'no result on file' : 'not recorded';
      return { key: k, base: base, label: label, why: why, stale: stale, isField: isField };
    });
  }

  function focusControl(base, stale) {
    var wrap = $('ctl-' + base);
    var target = stale ? $('lab-age') : ($('unk-' + base) || (wrap && wrap.querySelector('input,select,button')));
    if (stale) wrap = $('ctl-lab-age');
    if (!wrap) return;
    var d = wrap.closest ? wrap.closest('details') : null;
    if (d) d.open = true;
    if (wrap.scrollIntoView) wrap.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (target) setTimeout(function () { target.focus({ preventScroll: true }); }, 250);
    wrap.classList.add('is-flash');
    setTimeout(function () { wrap.classList.remove('is-flash'); }, 1400);
  }

  function anchorDetails(a, label) {
    if (!a || !a.quote) return null;
    var loc = locationInfo(a.location);
    return el('details', { class: 'source-details' },
      el('summary', null, label || 'Source text'),
      el('div', { class: 'source-details__body' },
        el('p', { class: 'quote-card__src' }, el('span', { class: 'loc loc--' + loc.cls }, loc.label), ' ', sourceTitle(a.sourceId), a.pageOrSection ? ' · ' + a.pageOrSection : ''),
        el('blockquote', { class: 'quote' }, a.quote)));
  }

  function faultBlock(title, cls, faults, empty) {
    if (!faults.length) return empty ? el('section', { class: 'finding finding--none' }, el('h3', { class: 'finding__title' }, title), el('p', { class: 'muted' }, empty)) : null;
    return el('section', { class: 'finding finding--' + cls },
      el('h3', { class: 'finding__title' }, title, el('span', { class: 'finding__count' }, String(faults.length))),
      el('ul', { class: 'finding__list' }, faults.map(function (f) {
        return el('li', null,
          el('p', { class: 'finding__msg' }, humanGateMessage(f)),
          (f.anchors || []).map(function (a, i) { return anchorDetails(a, f.ruleIds && f.ruleIds[i] ? 'Source text (' + f.ruleIds[i] + ')' : 'Source text'); }));
      })));
  }

  function miniVerdict(label, v, selected) {
    var c = VERDICT_COPY[classifyVerdict(v)];
    return el('div', { class: 'mini-verdict mini-verdict--' + c.cls + (selected ? ' is-selected' : '') },
      el('span', { class: 'mini-verdict__mode' }, label), el('span', { class: 'mini-verdict__r' }, c.head), el('span', { class: 'mini-verdict__title' }, c.title));
  }

  function traceRow(e, flipIds) {
    var rr = e.rule;
    var loc = locationInfo(rr.anchor.location);
    return el('li', { class: 'trace__row trace__row--' + e.status + (flipIds[rr.id] ? ' is-flipped' : '') },
      el('div', { class: 'trace__main' },
        el('span', { class: 'st st--' + e.status }, e.status),
        mono(rr.id, 'trace__id'),
        flipIds[rr.id] ? el('span', { class: 'flip-tag' }, 'flipped') : null,
        el('span', { class: 'modality modality--' + modalityClass(rr.modality) }, modalityLabel(rr.modality) + ' ' + rr.action),
        el('span', { class: 'loc loc--' + loc.cls }, loc.label)),
      el('p', { class: 'trace__cond' }, mono(ruleConditionText(rr)),
        rr.initiation !== 'any' ? el('span', { class: 'trace__init' }, rr.initiation === 'continuation' ? 'continuation only' : 'new initiation only') : null,
        rr.line && rr.line.kind !== 'unrestricted' ? el('span', { class: 'trace__init' }, lineLabel(rr.line)) : null),
      e.status === 'deferred' ? el('p', { class: 'trace__keys' }, 'Waiting for: ' + e.keys.join(', ')) : null,
      rr.note ? el('p', { class: 'trace__note' }, rr.note) : null,
      anchorDetails(rr.anchor, 'Source text'));
  }

  function truthPill(v, extraCls) {
    var labels = { t: 'True', f: 'False', u: 'Unknown' };
    return el('span', { class: 'tv tv--' + v + (extraCls ? ' ' + extraCls : '') }, labels[v] || v);
  }

  function flagTruthPill(v) {
    var labels = { t: 'Yes', f: 'No', u: 'Unknown' };
    return el('span', { class: 'tv tv--' + v }, labels[v] || v);
  }

  function formatAnchorCitation(a) {
    if (!a) return '';
    var parts = [];
    if (a.sourceId) parts.push(sourceTitle(a.sourceId));
    if (a.pageOrSection) parts.push(a.pageOrSection);
    return parts.join(' · ');
  }

  function ruleHumanName(r) {
    if (!r) return 'Clinical rule';
    var src = r.anchor && r.anchor.sourceId ? sourceTitle(r.anchor.sourceId) : sourceTitle(r.sourceId);
    var sec = r.anchor && r.anchor.pageOrSection ? r.anchor.pageOrSection : '';
    return sec ? src + ' (' + sec + ')' : (src || r.id);
  }

  function humanActionPhrase(r) {
    var act = drugShort(r.action);
    var map = {
      obligate: 'Require ' + act,
      recommend: 'Recommend ' + act,
      permit: 'Permit ' + act,
      caution: 'Caution with ' + act,
      contraindicateHard: 'Do not use ' + act,
      contraindicateSoft: 'Avoid ' + act
    };
    return map[r.modality] || (modalityLabel(r.modality) + ' ' + act);
  }

  function humanAtomText(p) {
    if (!p) return '';
    if (p.k === 'constTrue' || p.k === 'const') return p.v === 'f' ? 'Never applies' : 'Always applies';
    if (p.k === 'flag') return flagLabel(p.key);
    if (p.k === 'cmp') {
      var fd = FIELD_META[p.field];
      var name = fd ? fd.label : humanizeKey(p.field);
      var unit = fd && fd.unit ? ' ' + fd.unit : '';
      var ttl = p.maxAge != null ? ' (within ' + p.maxAge + ' days)' : '';
      return name + ' ' + OP_SYMBOL[p.op] + ' ' + (p.sb / 10) + unit + ttl;
    }
    if (p.k === 'drugDoseCmp') {
      var dttl = p.maxAge != null ? ' (within ' + p.maxAge + ' days)' : '';
      return drugShort(p.drug) + ' dose ' + OP_SYMBOL[p.op] + ' ' + (p.sb / 10) + ' mg/day' + dttl;
    }
    if (p.k === 'onDrug') return 'Taking ' + drugShort(p.cls) + (p.maxTol ? ' at max dose' : '');
    return predToString(p);
  }

  function humanMissingKey(k) {
    var stale = /:stale$/.test(k);
    var base = k.replace(/:stale$/, '');
    var label = FIELD_META[base] ? FIELD_META[base].label : (FLAG_LABELS[base] ? FLAG_LABELS[base] : humanizeKey(base));
    return stale ? label + ' (outdated)' : label;
  }

  function humanGateMessage(item) {
    if (!item) return '';
    if (item.kind === 'hardVetoViolation') {
      var src = item.anchors && item.anchors[0] ? formatAnchorCitation(item.anchors[0]) : 'Guideline or label';
      return src + ' prohibits ' + drugShort(item.action) + ' for this patient.';
    }
    if (item.kind === 'drugMutexViolation') {
      return drugShort(item.drugA) + ' and ' + drugShort(item.drugB) + ' cannot be combined (' + (item.message.split('(').slice(1).join('(').replace(/\)\.?$/, '') || 'interaction') + ').';
    }
    if (item.kind === 'missingOrStaleEvidence') {
      var ks = (item.missingKeys || []).map(humanMissingKey).join(', ');
      return 'Cannot verify safety for ' + drugShort(item.action) + ' until ' + ks + ' is provided.';
    }
    if (item.kind === 'directContradiction') {
      return 'Two equal-priority guidelines give opposite advice for ' + drugShort(item.action) + '.';
    }
    if (item.kind === 'lineSequencingClash') {
      return 'Proposed order for ' + drugShort(item.action) + ' conflicts with a line-of-therapy requirement.';
    }
    if (item.kind === 'omittedObligation') {
      return 'A mandatory recommendation for ' + drugShort(item.action) + ' is not included in the plan.';
    }
    return item.message || '';
  }

  function renderWalkthroughStep1(w, s, rs) {
    var d = w.step1;
    var initLabels = { newInitiation: 'Starting a new medication', continuation: 'Continuing existing therapy', any: 'Any visit type' };
    var policyLabels = {
      useActiveRuleDefault: 'Guideline default',
      useCr: 'Creatinine eGFR',
      useCrCys: 'Combined Cr + CysC eGFR'
    };
    var overKeys = Object.keys(d.labAgeOverride || {});
    var ageText = d.labAgeDays + ' days old' + (overKeys.length ? ' (override: ' + overKeys.map(function (k) {
      return (rs.fieldByKey[k] ? rs.fieldByKey[k].label : humanizeKey(k)) + ' is ' + d.labAgeOverride[k] + ' days old';
    }).join(', ') + ')' : '');

    var policyNote = '';
    if (s.labs.egfrCr && s.labs.egfrCrCys && s.labs.egfrCr.known && s.labs.egfrCrCys.known && s.labs.egfrCr.val !== s.labs.egfrCrCys.val) {
      if (d.egfrPolicy === 'useCrCys') policyNote = 'Using combined Cr + CysC eGFR (' + s.labs.egfrCrCys.val + ').';
      else if (d.egfrPolicy === 'useCr') policyNote = 'Using creatinine eGFR (' + s.labs.egfrCr.val + ').';
    }

    var measRows = d.measurements.map(function (m) {
      var valNode = m.known
        ? el('span', { class: 'sb-walk__num' }, String(m.val), m.unit ? el('span', { class: 'unit' }, ' ' + m.unit) : null)
        : el('span', { class: 'unknown-val' }, 'Not on file');
      var ttlText = !m.lab ? 'Does not expire' : m.ttl != null ? m.ageDays + ' d (limit ' + m.ttl + ' d)' : m.ageDays + ' days old';
      var stCls = m.status === 'unknown' ? 'st--deferred' : m.status === 'stale' ? 'sb-st--bad' : 'st--active';
      var stLabel = m.status === 'known' ? 'Current' : m.status === 'stale' ? 'Outdated' : 'Missing';
      return el('tr', { class: m.status !== 'known' ? 'sb-walk__row-hi' : null },
        el('td', null, el('span', { class: 'sb-walk__field' }, m.label), m.referenced ? el('span', { class: 'sb-walk__ref' }, 'checked') : null),
        el('td', null, valNode),
        el('td', { class: 'sb-walk__ttl' }, m.known ? ttlText : (m.ttl != null ? 'Must be within ' + m.ttl + ' d' : 'Not recorded')),
        el('td', null, el('span', { class: 'st ' + stCls }, stLabel)));
    });

    var activeNodes = d.activeDrugs.length ? d.activeDrugs.map(function (a) {
      return el('li', { class: 'sb-walk__drugrow' },
        el('strong', null, a.label),
        a.maxTolerated ? el('span', { class: 'sb-walk__tag' }, 'Max tolerated dose') : null,
        a.expandsTo.length ? el('span', { class: 'sb-walk__expand' }, 'also counts as ' + a.expandsTo.map(drugShort).join(', ')) : null);
    }) : [el('li', { class: 'muted' }, 'No active medications selected.')];

    var planNodes = d.plannedDrugs.length ? d.plannedDrugs.map(function (p) {
      return el('li', { class: 'sb-walk__drugrow' },
        el('strong', null, p.label),
        p.expandsTo.length ? el('span', { class: 'sb-walk__expand' }, 'also counts as ' + p.expandsTo.map(drugShort).join(', ')) : null);
    }) : [el('li', { class: 'muted' }, 'No planned medication selected. Choose a guided example above or select a drug below.')];

    var summaryParts = [
      d.knownCount + ' current',
      d.unknownCount + ' missing',
      d.staleCount + ' outdated'
    ];

    return el('div', { class: 'sb-walk__stage' },
      el('h3', { class: 'sb-walk__heading' }, 'Step 1. Gather patient details and proposed therapy'),
      el('p', { class: 'sb-walk__desc' }, 'ClinLean reads the patient measurements, checks whether each lab is fresh enough to trust, notes active diagnoses, and maps specific drugs to their broader drug classes.'),
      el('dl', { class: 'sb-walk__meta' },
        el('div', null, el('dt', null, 'Visit type'), el('dd', null, initLabels[d.initiationMode] || d.initiationMode)),
        el('div', null, el('dt', null, 'Kidney equation'), el('dd', null, policyLabels[d.egfrPolicy] || d.egfrPolicy, policyNote ? el('span', { class: 'sb-walk__subnote' }, policyNote) : null)),
        el('div', null, el('dt', null, 'Lab recency'), el('dd', null, ageText)),
        el('div', null, el('dt', null, 'Current therapy level'), el('dd', null, d.maxTol ? 'At max tolerated dose' : 'Not at max dose'))),
      el('div', { class: 'sb-walk__grid2' },
        el('div', { class: 'sb-walk__col' },
          el('h4', { class: 'sb-walk__subhead' }, 'Measurements and freshness'),
          el('div', { class: 'table-wrap' },
            el('table', { class: 'sb-walk__table' },
              el('thead', null, el('tr', null, el('th', null, 'Measurement'), el('th', null, 'Value'), el('th', null, 'Freshness'), el('th', null, 'Status'))),
              el('tbody', null, measRows))),
          d.hiddenExtraFields ? el('p', { class: 'sb-walk__cap' }, '+ ' + d.hiddenExtraFields + ' optional measurements not needed for this order.') : null),
        el('div', { class: 'sb-walk__col' },
          el('h4', { class: 'sb-walk__subhead' }, 'Diagnoses and clinical flags'),
          el('div', { class: 'sb-walk__flaglist' }, d.openFlags.map(function (fl) {
            return el('span', { class: 'sb-walk__flagpill' }, flagTruthPill(fl.val), el('span', null, fl.label));
          })),
          d.hiddenOpenCount ? el('p', { class: 'sb-walk__cap' }, '+ ' + d.hiddenOpenCount + ' other conditions set to No.') : null,
          (d.closedFlags.length || d.hiddenClosedCount) ? el('div', { class: 'sb-walk__closed' },
            el('span', { class: 'sb-walk__caplabel' }, 'Chart-documented flags: '),
            d.closedFlags.length ? el('span', { class: 'sb-walk__flaglist sb-walk__flaglist--inline' }, d.closedFlags.map(function (fl) {
              return el('span', { class: 'sb-walk__flagpill' }, flagTruthPill(fl.val), el('span', null, fl.label));
            })) : null,
            d.hiddenClosedCount ? el('span', { class: 'sb-walk__cap' }, (d.closedFlags.length ? ' ' : '') + d.hiddenClosedCount + ' closed-world EHR event items are not active on this chart (open-world clinical risks stay Unknown unless documented).') : null) : null,
          el('h4', { class: 'sb-walk__subhead sb-walk__subhead--sp' }, 'Active medications'),
          el('ul', { class: 'sb-walk__drugs' }, activeNodes),
          el('h4', { class: 'sb-walk__subhead sb-walk__subhead--sp' }, 'Proposed medication'),
          el('ul', { class: 'sb-walk__drugs' }, planNodes))),
      el('div', { class: 'sb-walk__output' },
        el('span', { class: 'sb-walk__outlabel' }, 'What comes out of Step 1'),
        el('span', { class: 'sb-walk__outval' }, 'A verified patient snapshot (' + summaryParts.join(', ') + ' measurements; ' + d.expandedActive.length + ' active drug classes) and proposed plan (' + (d.expandedPlan.length ? d.expandedPlan.map(drugShort).join(', ') : 'none selected') + ') ready for rule checks.')));
  }

  function renderWalkthroughStep2(w) {
    var d = w.step2;
    var maxRows = 10;
    var shown = d.planEvaluated.slice(0, maxRows);
    var extra = Math.max(0, d.planEvaluated.length - maxRows);

    var flipCallout = d.flippedAtoms.length
      ? el('div', { class: 'sb-walk__callout sb-walk__callout--warn' },
          el('p', { class: 'sb-walk__callout-title' }, 'Checks where missing or outdated data changes the result (' + d.flippedAtoms.length + ')'),
          el('ul', { class: 'sb-walk__fliplist' }, d.flippedAtoms.slice(0, 6).map(function (fl) {
            var r = w.step2.planEvaluated.filter(function (x) { return x.rule.id === fl.ruleId; })[0];
            var atomObj = r && r.atoms ? r.atoms.filter(function (a) { return a.text === fl.atomText; })[0] : null;
            var labelText = atomObj ? humanAtomText(atomObj.pred) : fl.atomText;
            var ruleTitle = r ? ruleHumanName(r.rule) : fl.ruleId;
            return el('li', null,
              el('strong', null, ruleTitle),
              Engine.isHardVeto(fl.modality) ? el('span', { class: 'sev-tag sev-tag--critical' }, 'Safety block') : null,
              ' · ', labelText, ': ',
              'Three-valued ', truthPill(fl.k3), ' vs Binary ', truthPill(fl.bin),
              fl.missingKeys.length ? el('span', { class: 'muted' }, ' (waiting on ' + fl.missingKeys.map(humanMissingKey).join(', ') + ')') : null);
          })))
      : el('div', { class: 'sb-walk__callout sb-walk__callout--ok' },
          el('p', { class: 'sb-walk__callout-title' }, 'No missing-data disagreements on this order'),
          el('p', { class: 'muted' }, 'Every lab and condition needed to check this medication is known and up to date, so three-valued logic and standard binary logic agree. Mark a lab as unknown below to see them split.'));

    var statusLabels = { active: 'Applies', deferred: 'Needs data', inactive: 'Does not apply' };

    var tableRows = shown.map(function (entry) {
      var r = entry.rule;
      return el('tr', { class: entry.flipped ? 'sb-walk__row-flip' : null },
        el('td', null,
          el('div', { class: 'sb-walk__rulecell' },
            el('span', { class: 'sb-walk__ruleid' }, ruleHumanName(r)),
            el('span', { class: 'modality modality--' + modalityClass(r.modality) }, humanActionPhrase(r)))),
        el('td', null,
          el('div', { class: 'sb-walk__atoms' }, entry.atoms.map(function (a) {
            return el('span', { class: 'sb-walk__atom' + (a.flipped ? ' is-flip' : '') },
              a.isPrereq ? el('span', { class: 'sb-walk__pretag' }, 'Requires') : null,
              humanAtomText(a.pred), ' ', truthPill(a.k3));
          }))),
        el('td', null,
          el('div', { class: 'sb-walk__rescell' }, el('span', { class: 'st st--' + entry.statusK3 }, statusLabels[entry.statusK3] || entry.statusK3))),
        el('td', null,
          el('div', { class: 'sb-walk__rescell' }, el('span', { class: 'st st--' + entry.statusBin }, statusLabels[entry.statusBin] || entry.statusBin))),
        el('td', null, entry.flipped
          ? el('span', { class: 'tv tv--flip' }, 'Differs')
          : el('span', { class: 'muted' }, 'Same')));
    });

    return el('div', { class: 'sb-walk__stage' },
      el('h3', { class: 'sb-walk__heading' }, 'Step 2. Check every rule condition (True, False, or Unknown)'),
      el('p', { class: 'sb-walk__desc' }, 'Each guideline and label rule tests its lab cutoffs and prerequisites. Standard binary software treats a missing lab as False, which can silence a warning. ClinLean marks it Unknown and holds the order.'),
      el('dl', { class: 'sb-walk__stats' },
        el('div', null, el('dt', null, 'Rules checked for this visit'), el('dd', { class: 'sb-walk__num' }, d.initMatchedCount + ' of ' + d.totalRules), el('dd', { class: 'sb-walk__cap' }, d.initSkippedCount + ' apply only to another visit type')),
        el('div', null, el('dt', null, 'Condition checks on this plan'), el('dd', { class: 'sb-walk__num' }, d.atomCounts.t + ' true · ' + d.atomCounts.f + ' false · ' + d.atomCounts.u + ' unknown'), el('dd', { class: 'sb-walk__cap' }, d.planEvaluated.length + ' rules directly inspect the proposed drug')),
        el('div', null, el('dt', null, 'Missing-data flips'), el('dd', { class: 'sb-walk__num' + (d.planFlipCount ? ' is-warn' : '') }, String(d.planFlipCount) + ' on this order'), el('dd', { class: 'sb-walk__cap' }, d.totalFlips + ' across all loaded rules'))),
      flipCallout,
      shown.length
        ? el('div', { class: 'table-wrap' },
            el('table', { class: 'sb-walk__table sb-walk__table--pred' },
              el('thead', null, el('tr', null, el('th', null, 'Guideline or label rule'), el('th', null, 'What it checks'), el('th', null, 'Three-valued'), el('th', null, 'Binary'), el('th', null, 'Match'))),
              el('tbody', null, tableRows)))
        : el('p', { class: 'muted sb-walk__empty' }, 'No rule matches the current proposed drug and visit type.'),
      extra ? el('p', { class: 'sb-walk__cap' }, '+ ' + extra + ' additional rules checked for this order.') : null,
      d.planSkippedInit.length ? el('p', { class: 'sb-walk__cap' },
        el('strong', null, 'Skipped because of visit type: '),
        d.planSkippedInit.map(function (x) { return ruleHumanName(x.rule) + ' (' + (x.rule.initiation === 'continuation' ? 'continuation only' : 'new start only') + ')'; }).join('; ') + '.') : null,
      el('div', { class: 'sb-walk__output' },
        el('span', { class: 'sb-walk__outlabel' }, 'What comes out of Step 2'),
        el('span', { class: 'sb-walk__outval' }, d.planEvaluated.length + ' relevant rules evaluated (' + d.planFlipCount + ' held as Unknown instead of being silently dismissed as False).')));
  }

  function renderWalkthroughStep3(w) {
    var d = w.step3;
    var modeName = w.mode === 'binary' ? 'Naive binary-default' : 'Kleene K3';

    function ruleChipList(list, maxShow) {
      if (!list.length) return el('p', { class: 'sb-walk__cap' }, 'None');
      var shown = list.slice(0, maxShow);
      var rem = list.length - shown.length;
      return el('ul', { class: 'sb-walk__idlist' },
        shown.map(function (e) {
          return el('li', null,
            el('span', { class: 'sb-walk__rulename' }, ruleHumanName(e.rule)),
            el('span', { class: 'muted' }, ' · ' + humanActionPhrase(e.rule)),
            e.onPlan ? el('span', { class: 'sb-walk__ref' }, 'on plan') : null);
        }),
        rem > 0 ? el('li', { class: 'sb-walk__cap' }, '+ ' + rem + ' more active background rules') : null);
    }

    var activeGroups = [
      { label: 'Safety blocks (hard contraindications)', list: d.activeGroups.hardVetoes, max: 5 },
      { label: 'Required therapies', list: d.activeGroups.obligations, max: 5 },
      { label: 'Recommended therapies', list: d.activeGroups.recommendations, max: 5 },
      { label: 'Permits and cautions', list: d.activeGroups.other, max: 3 }
    ].filter(function (g) { return g.list.length > 0; });

    var triggeredSummaries = d.gates.filter(function (g) { return g.items.length > 0; }).map(function (g) {
      return g.label + ' (' + g.items.length + ')';
    });

    return el('div', { class: 'sb-walk__stage' },
      el('h3', { class: 'sb-walk__heading' }, 'Step 3. Run the six clinical safety gates (' + modeName + ')'),
      el('p', { class: 'sb-walk__desc' }, 'Rules are sorted into rules that apply now, rules waiting on missing labs, and rules that do not apply. Six safety checks then test the proposed medication for contraindications, bad drug combinations, and missing tests.'),
      el('div', { class: 'sb-walk__cols3' },
        el('div', { class: 'sb-walk__part' },
          el('div', { class: 'sb-walk__parthead' }, el('span', { class: 'st st--active' }, 'Applies now'), el('span', { class: 'sb-walk__num' }, String(d.activeCount))),
          activeGroups.length ? activeGroups.map(function (g) {
            return el('div', { class: 'sb-walk__group' },
              el('p', { class: 'sb-walk__grouplabel' }, g.label + ' (' + g.list.length + ')'),
              ruleChipList(g.list, g.max));
          }) : el('p', { class: 'sb-walk__cap' }, 'No rules apply right now.')),
        el('div', { class: 'sb-walk__part' },
          el('div', { class: 'sb-walk__parthead' }, el('span', { class: 'st st--deferred' }, 'Waiting on data'), el('span', { class: 'sb-walk__num' }, String(d.deferredCount))),
          d.deferredTagged.length
            ? el('ul', { class: 'sb-walk__idlist' }, d.deferredTagged.slice(0, 6).map(function (e) {
                return el('li', null,
                  el('span', { class: 'sb-walk__rulename' }, ruleHumanName(e.rule)),
                  e.onPlan ? el('span', { class: 'sb-walk__ref' }, 'on plan') : null,
                  Engine.isHardVeto(e.rule.modality) ? el('span', { class: 'sev-tag sev-tag--critical' }, 'Safety block') : null,
                  el('span', { class: 'sb-walk__keys' }, ' needs ' + e.keys.map(humanMissingKey).join(', ')));
              }))
            : el('p', { class: 'sb-walk__cap' }, w.mode === 'binary' ? 'Binary mode turns unknown labs into False and never waits for missing data.' : 'No rules are waiting on missing data.')),
        el('div', { class: 'sb-walk__part' },
          el('div', { class: 'sb-walk__parthead' }, el('span', { class: 'st st--inactive' }, 'Does not apply'), el('span', { class: 'sb-walk__num' }, String(d.inactiveCount))),
          el('p', { class: 'sb-walk__cap' }, 'Rules whose clinical criteria do not match this patient or visit type.'))),
      el('h4', { class: 'sb-walk__subhead sb-walk__subhead--sp' }, 'Six safety checks'),
      el('div', { class: 'sb-walk__gates' }, d.gates.map(function (g) {
        var hit = g.items.length > 0;
        var stCls = !hit ? 'st--active' : g.kind === 'bad' ? 'sb-st--bad' : 'st--deferred';
        var stTxt = !hit ? 'Clear' : (g.kind === 'bad' ? 'Blocked (' : 'Needs data (') + g.items.length + ')';
        return el('div', { class: 'sb-walk__gate' + (hit ? ' is-hit sb-walk__gate--' + g.kind : '') },
          el('div', { class: 'sb-walk__gatehead' },
            el('span', { class: 'sb-walk__gatename' }, g.label),
            el('span', { class: 'st ' + stCls }, stTxt)),
          hit ? el('ul', { class: 'sb-walk__gateitems' }, g.items.map(function (item) {
            var cite = item.anchors && item.anchors[0] ? formatAnchorCitation(item.anchors[0]) : '';
            return el('li', null,
              el('span', null, humanGateMessage(item)),
              cite ? el('span', { class: 'sb-walk__cite' }, 'Source: ' + cite) : null);
          })) : null);
      })),
      el('div', { class: 'sb-walk__output' },
        el('span', { class: 'sb-walk__outlabel' }, 'What comes out of Step 3'),
        el('span', { class: 'sb-walk__outval' }, d.triggeredGateCount
          ? d.triggeredGateCount + ' of 6 safety checks flagged an issue: ' + triggeredSummaries.join(', ') + '.'
          : 'All 6 safety checks cleared with zero issues under ' + modeName + '.')));
  }

  function renderWalkthroughStep4(w, s, rs) {
    var d = w.step4;
    var curCopy = VERDICT_COPY[d.cur.key];
    var k3Copy = VERDICT_COPY[d.k3.key];
    var binCopy = VERDICT_COPY[d.bin.key];

    var cmpSentence;
    if (d.isLeak) {
      cmpSentence = 'ClinLean caught a missing-lab safety gap. Standard binary logic treated the missing value as False and approved the order, while three-valued logic held approval until the lab is provided.';
    } else if (d.differs) {
      cmpSentence = 'Three-valued logic and standard binary logic reached different decisions for this patient.';
    } else if (d.k3.rCert) {
      cmpSentence = 'Both modes approved the plan because all required clinical inputs are current and all six safety checks cleared.';
    } else {
      cmpSentence = 'Both modes blocked the plan because of a confirmed safety conflict.';
    }

    var missingItems = missingChecklist(d.missingEvidence, s, rs);
    var statusLabel = function (verdict) { return verdict.rCert ? 'Approved' : (verdict.blockingCount ? 'Blocked' : 'Held for missing data'); };

    return el('div', { class: 'sb-walk__stage' },
      el('h3', { class: 'sb-walk__heading' }, 'Step 4. Final decision and next steps'),
      el('p', { class: 'sb-walk__desc' }, 'An order is approved only when every safety check clears with zero missing data. Compare the three-valued decision against standard binary logic below.'),
      el('div', { class: 'sb-walk__cmp' + (d.isLeak ? ' is-leak' : '') },
        el('div', { class: 'sb-walk__cmprow' },
          el('div', { class: 'sb-walk__cmpcol' + (w.mode === 'k3' ? ' is-active' : '') },
            el('span', { class: 'sb-walk__cmplabel' }, 'Three-valued logic (Kleene K3)'),
            el('span', { class: 'sb-walk__cmpr sb-walk__cmpr--' + k3Copy.cls }, statusLabel(d.k3)),
            el('span', { class: 'sb-walk__cmpverdict' }, k3Copy.title),
            el('span', { class: 'sb-walk__cap' }, d.k3.blockingCount + ' safety blocks · ' + d.k3.missingEvidence.length + ' missing inputs')),
          el('div', { class: 'sb-walk__cmpcol' + (w.mode === 'binary' ? ' is-active' : '') },
            el('span', { class: 'sb-walk__cmplabel' }, 'Standard binary logic'),
            el('span', { class: 'sb-walk__cmpr sb-walk__cmpr--' + binCopy.cls }, statusLabel(d.bin)),
            el('span', { class: 'sb-walk__cmpverdict' }, binCopy.title),
            el('span', { class: 'sb-walk__cap' }, d.bin.blockingCount + ' safety blocks · ' + d.bin.missingEvidence.length + ' missing inputs'))),
        el('p', { class: 'sb-walk__cmpnote' + (d.isLeak ? ' is-leak' : '') }, cmpSentence)),
      el('div', { class: 'sb-walk__grid2' },
        el('div', { class: 'sb-walk__col' },
          el('h4', { class: 'sb-walk__subhead' }, 'Decision summary'),
          el('dl', { class: 'sb-walk__summary' },
            el('div', null, el('dt', null, 'Final verdict'), el('dd', null, curCopy.title)),
            el('div', null, el('dt', null, 'Proposed therapy'), el('dd', null, w.expandedPlan.length ? w.expandedPlan.map(drugShort).join(', ') : 'None selected')),
            el('div', null, el('dt', null, 'Logic mode'), el('dd', null, w.mode === 'binary' ? 'Standard binary logic' : 'Three-valued logic (Kleene K3)')),
            el('div', null, el('dt', null, 'Safety blocks'), el('dd', { class: 'sb-walk__num' }, String(d.cur.blockingCount))),
            el('div', null, el('dt', null, 'Missing or outdated items'), el('dd', null, d.missingEvidence.length ? d.missingEvidence.map(humanMissingKey).join(', ') : 'None')))),
        el('div', { class: 'sb-walk__col' },
          el('h4', { class: 'sb-walk__subhead' }, 'Recommended next steps'),
          el('div', { class: 'sb-walk__verdictbar' },
            el('span', { class: 'st ' + (curCopy.cls === 'ok' ? 'st--active' : curCopy.cls === 'warn' ? 'st--deferred' : 'sb-st--bad') }, curCopy.title)),
          missingItems.length ? el('div', { class: 'sb-walk__actionblock' },
            el('p', { class: 'sb-walk__grouplabel' }, 'Order or update before approving'),
            el('ul', { class: 'sb-walk__actionlist' }, missingItems.map(function (m) {
              return el('li', null,
                el('span', null, el('strong', null, m.label), ': ' + m.why),
                el('button', { type: 'button', class: 'mini-btn', onclick: function () { focusControl(m.base, m.stale); } }, m.stale ? 'Update' : 'Enter'));
            }))) : null,
          d.blockingReasons.length ? el('div', { class: 'sb-walk__actionblock' },
            el('p', { class: 'sb-walk__grouplabel' }, 'Why this order was blocked'),
            el('ul', { class: 'sb-walk__actionlist' }, d.blockingReasons.map(function (b) {
              return el('li', null, el('span', null, el('strong', null, b.gate + ': '), b.message));
            }))) : null,
          (!missingItems.length && !d.blockingReasons.length)
            ? el('p', { class: 'muted sb-walk__cap' }, w.expandedPlan.length
                ? 'All safety checks cleared for ' + w.expandedPlan.map(drugShort).join(', ') + '.'
                : 'No medication is in the proposed plan yet. Pick a medication in Therapy below to test it.')
            : null)),
      el('div', { class: 'sb-walk__output' },
        el('span', { class: 'sb-walk__outlabel' }, 'Final result'),
        el('span', { class: 'sb-walk__outval' },
          el('strong', null, statusLabel(d.cur)), ' · ', curCopy.title,
          d.missingEvidence.length ? ' · Needs ' + d.missingEvidence.map(humanMissingKey).join(', ') : '',
          d.blockingReasons.length ? ' · ' + d.blockingReasons.length + ' safety ' + (d.blockingReasons.length === 1 ? 'conflict' : 'conflicts') : '')));
  }

  function renderSandboxWalkthrough(k3, bin) {
    var sb = app.sandbox, s = sb.state, refs = sb.refs, rs = app.ruleset;
    if (!refs.walkthrough) return;
    var w = buildWalkthroughData(s, rs, sb.mode, k3, bin);
    var host = clear(refs.walkthrough);

    var curStatus = w.step4.cur.rCert ? 'Approved' : (w.step4.cur.blockingCount ? 'Blocked' : 'Needs data');
    var stepDefs = [
      { n: 1, title: '1. Patient & plan',
        meta: (w.step1.unknownCount || w.step1.staleCount)
          ? [w.step1.unknownCount ? w.step1.unknownCount + ' missing' : '', w.step1.staleCount ? w.step1.staleCount + ' outdated' : ''].filter(Boolean).join(', ')
          : w.step1.knownCount + ' current · ' + w.step1.expandedPlan.length + ' planned' },
      { n: 2, title: '2. Rule checks',
        meta: w.step2.planFlipCount ? w.step2.planFlipCount + ' missing-data ' + (w.step2.planFlipCount === 1 ? 'flip' : 'flips') : '0 flips' },
      { n: 3, title: '3. Safety gates',
        meta: w.step3.triggeredGateCount ? w.step3.triggeredGateCount + ' flagged' : 'All 6 clear' },
      { n: 4, title: '4. Final decision',
        meta: curStatus }
    ];

    var toggleBtn = el('button', {
      type: 'button',
      class: 'mini-btn sb-walk__toggle',
      'aria-expanded': sb.walkthroughOpen ? 'true' : 'false',
      'aria-controls': 'sb-walk-body',
      onclick: function () {
        sb.walkthroughOpen = !sb.walkthroughOpen;
        renderSandboxWalkthrough(sb.lastRun ? sb.lastRun.k3 : null, sb.lastRun ? sb.lastRun.bin : null);
      }
    }, sb.walkthroughOpen ? 'Hide walkthrough' : 'Show walkthrough');

    host.appendChild(el('div', { class: 'sb-walk__head' },
      el('div', { class: 'sb-walk__headtext' },
        el('h2', { class: 'card__title' }, 'Step-by-step verification walkthrough'),
        el('p', { class: 'sb-walk__subtitle' }, 'Live 4-stage trace of the current patient and proposed plan. Updates as you edit controls below.')),
      toggleBtn));

    if (!sb.walkthroughOpen) return;

    var stepTabs = el('div', { class: 'sb-walk__tabs', role: 'tablist', 'aria-label': 'Verification pipeline steps' }, stepDefs.map(function (st) {
      var active = sb.walkthroughStep === st.n;
      return el('button', {
        type: 'button',
        role: 'tab',
        class: 'sb-walk__tab' + (active ? ' is-active' : ''),
        'aria-selected': active ? 'true' : 'false',
        onclick: function () {
          sb.walkthroughStep = st.n;
          renderSandboxWalkthrough(sb.lastRun ? sb.lastRun.k3 : null, sb.lastRun ? sb.lastRun.bin : null);
        }
      },
        el('span', { class: 'sb-walk__tabtitle' }, st.title),
        el('span', { class: 'sb-walk__tabmeta' }, st.meta));
    }));

    var exampleBar = el('div', { class: 'sb-walk__examples', role: 'group', 'aria-label': 'Guided examples' },
      el('span', { class: 'sb-walk__exlabel' }, 'Try a guided example'),
      PRESETS.map(function (p) {
        return el('button', {
          type: 'button',
          class: 'chip sb-walk__exbtn',
          'aria-pressed': sb.presetId === p.id ? 'true' : 'false',
          onclick: function () { sb.selectPreset(p); }
        }, p.label);
      }));

    var stageNode = sb.walkthroughStep === 1 ? renderWalkthroughStep1(w, s, rs)
      : sb.walkthroughStep === 2 ? renderWalkthroughStep2(w)
        : sb.walkthroughStep === 3 ? renderWalkthroughStep3(w)
          : renderWalkthroughStep4(w, s, rs);

    var footerNav = el('div', { class: 'sb-walk__foot' },
      el('span', { class: 'sb-walk__stepcount' }, 'Step ' + sb.walkthroughStep + ' of 4 · Viewing ' + (sb.mode === 'binary' ? 'Naive binary-default' : 'Kleene K3')),
      el('div', { class: 'sb-walk__navbtns' },
        el('button', {
          type: 'button',
          class: 'mini-btn',
          disabled: sb.walkthroughStep <= 1 ? true : null,
          onclick: function () {
            if (sb.walkthroughStep > 1) {
              sb.walkthroughStep--;
              renderSandboxWalkthrough(sb.lastRun ? sb.lastRun.k3 : null, sb.lastRun ? sb.lastRun.bin : null);
            }
          }
        }, 'Previous'),
        el('button', {
          type: 'button',
          class: 'mini-btn sb-walk__nextbtn',
          disabled: sb.walkthroughStep >= 4 ? true : null,
          onclick: function () {
            if (sb.walkthroughStep < 4) {
              sb.walkthroughStep++;
              renderSandboxWalkthrough(sb.lastRun ? sb.lastRun.k3 : null, sb.lastRun ? sb.lastRun.bin : null);
            }
          }
        }, 'Next step')));

    host.appendChild(el('div', { class: 'sb-walk__body', id: 'sb-walk-body' },
      exampleBar,
      stepTabs,
      el('div', { class: 'sb-walk__panel', role: 'tabpanel' }, stageNode),
      footerNav));
  }

  function updateSandboxResults(reset) {
    var sb = app.sandbox, s = sb.state, refs = sb.refs, rs = app.ruleset;
    if (!refs.results) return;
    var k3 = runSandbox(s, false, rs), bin = runSandbox(s, true, rs);
    sb.lastRun = { k3: k3, bin: bin };
    renderSandboxWalkthrough(k3, bin);
    var cur = sb.mode === 'binary' ? bin : k3;
    var curMap = statusMap(cur);
    if (reset || !sb.prev) sb.flips = [];
    else sb.flips = Object.keys(curMap).filter(function (id) { return sb.prev[id] !== curMap[id]; }).map(function (id) { return { id: id, from: sb.prev[id], to: curMap[id] }; });
    sb.prev = curMap;
    var flipIds = {};
    sb.flips.forEach(function (f) { flipIds[f.id] = f; });

    var over = Object.keys(s.labAgeOverride || {});
    refs.labAgeNote.textContent = over.length ? over.map(function (k) { return (rs.fieldByKey[k] ? rs.fieldByKey[k].mono : k) + ' is ' + s.labAgeOverride[k] + ' days old, from the loaded witness'; }).join('. ') + '.' : '';
    refs.labAgeNote.hidden = !over.length;

    var cls = classifyVerdict(cur), copy = VERDICT_COPY[cls];
    var leak = bin.rCert && !k3.rCert;
    var differ = bin.rCert !== k3.rCert;
    var r = cur.report;
    var out = clear(refs.results);
    var planX = expandDrugs(s.plan, rs);

    var planText = s.plan.length ? s.plan.map(drugShort).join(', ') : 'nothing proposed';
    out.appendChild(el('section', { class: 'verdict verdict--' + copy.cls },
      el('p', { class: 'verdict__mode' }, sb.mode === 'binary' ? 'Naive binary-default evaluation' : 'Kleene K3 evaluation'),
      el('p', { class: 'verdict__r' }, copy.head),
      el('h2', { class: 'verdict__title' }, copy.title),
      el('p', { class: 'verdict__sub' }, 'Plan: ' + planText + '. ' + ({ continuation: 'Continuation.', newInitiation: 'New initiation.', any: 'Initiation or continuation not stated.' })[s.initiationMode] +
        (s.plan.length ? '' : ' Add a drug to the proposed plan to test it.'))));

    var missingNames = uniq(k3.missingEvidence.map(function (k) { var b = k.replace(/:stale$/, ''); return (rs.fieldByKey[b] ? rs.fieldByKey[b].label : flagLabel(b)).toLowerCase(); }));
    out.appendChild(el('section', { class: 'compare' + (leak ? ' compare--leak' : '') },
      el('div', { class: 'compare__pair' }, miniVerdict('Kleene K3', k3, sb.mode === 'k3'), miniVerdict('Binary-default', bin, sb.mode === 'binary')),
      leak ? el('p', { class: 'compare__note compare__note--leak' }, el('strong', null, 'Unsafe release. '),
        'Binary-default treats every unknown as false, so the checks that depend on ' + (missingNames.length ? missingNames.join(', ') : 'missing evidence') +
        ' never fire and the plan is certified. K3 keeps them unknown and withholds the certificate.')
        : differ ? el('p', { class: 'compare__note' }, 'The two modes disagree on this patient.')
          : el('p', { class: 'compare__note' }, 'Both modes agree on this patient. Set a lab or a flag to unknown to see where they part.')));

    if (sb.lastEdit || sb.flips.length) {
      out.appendChild(el('section', { class: 'changes' },
        el('h3', { class: 'h-label' }, 'Last edit'),
        el('p', { class: 'changes__edit' }, sb.lastEdit || 'State loaded.'),
        sb.flips.length ? el('ul', { class: 'changes__list' }, sb.flips.map(function (f) {
          return el('li', null, mono(f.id), ' ', el('span', { class: 'st st--' + f.from }, f.from), el('span', { class: 'arrow', 'aria-hidden': 'true' }, ' → '), el('span', { class: 'sr-only' }, ' changed to '), el('span', { class: 'st st--' + f.to }, f.to));
        })) : el('p', { class: 'muted' }, 'No rule changed status.')));
    }

    var missing = missingChecklist(r.missingEvidence, s, rs);
    appendKids(out, [
      faultBlock('Hard vetoes', 'bad', r.hardVetoViolations, 'No hard contraindication blocks the plan.'),
      faultBlock('Mutex collisions', 'bad', r.mutexViolations, 'No two drugs in the plan and the active list are mutually exclusive.'),
      r.deferredRules.length ? el('section', { class: 'finding finding--warn' },
        el('h3', { class: 'finding__title' }, 'Deferred rules', el('span', { class: 'finding__count' }, String(r.deferredRules.length))),
        el('h4', { class: 'h-label' }, 'Missing evidence checklist'),
        el('ul', { class: 'checklist' }, missing.map(function (m) {
          return el('li', null, el('span', { class: 'checklist__box', 'aria-hidden': 'true' }),
            el('span', { class: 'checklist__text' }, el('strong', null, m.label), ': ' + m.why),
            el('button', { type: 'button', class: 'mini-btn', onclick: function () { focusControl(m.base, m.stale); } }, m.stale ? 'Update' : 'Enter'));
        })),
        el('h4', { class: 'h-label' }, 'Rules waiting on it'),
        el('ul', { class: 'finding__list' }, r.deferredRules.map(function (f) {
          return el('li', null, el('p', { class: 'finding__msg' }, humanGateMessage(f), f.severity === 'critical' ? el('span', { class: 'sev-tag sev-tag--critical' }, 'Deferred safety block') : null),
            anchorDetails(f.anchors[0], 'Source text (' + f.ruleIds[0] + ')'));
        })))
        : el('section', { class: 'finding finding--none' }, el('h3', { class: 'finding__title' }, 'Deferred rules'),
          el('p', { class: 'muted' }, sb.mode === 'binary' ? 'Standard binary mode never defers. Unknown values count as false.' : 'No rule on the plan is waiting for evidence.')),
      faultBlock('Sequencing clashes', 'warn', r.sequencingClashes, null),
      faultBlock('Direct contradictions', 'warn', r.directContradictions, null),
      faultBlock('Omitted obligations', 'warn', r.omittedObligations, null)
    ]);

    var cautions = cur.evaluated.filter(function (e) {
      return e.status === 'active' && (e.rule.modality === 'caution' || e.rule.modality === 'contraindicateSoft') && planX.indexOf(e.rule.action) !== -1;
    });
    if (cautions.length) {
      out.appendChild(el('section', { class: 'finding finding--warn' },
        el('h3', { class: 'finding__title' }, 'Cautions on the plan', el('span', { class: 'finding__count' }, String(cautions.length))),
        el('p', { class: 'muted finding__lead' }, 'Active cautions and soft contraindications. These surface for clinician review without blocking certification.'),
        el('ul', { class: 'finding__list' }, cautions.map(function (e) {
          return el('li', null, el('p', { class: 'finding__msg' }, ruleHumanName(e.rule) + ': ' + modalityLabel(e.rule.modality) + ' on ' + drugShort(e.rule.action) + '.'), anchorDetails(e.rule.anchor, 'Source text'));
        }))));
    }

    var splits = wordingSplits(cur);
    var drift = policyDrift(s, rs);
    var probes = boundaryProbes(s, sb.mode === 'binary', rs);
    if (splits.length || drift || probes.length) {
      out.appendChild(el('section', { class: 'finding finding--navy' },
        el('h3', { class: 'finding__title' }, 'Boundaries', el('span', { class: 'finding__count' }, String(splits.length + (drift ? 1 : 0) + probes.length))),
        (splits.length || drift) ? el('ul', { class: 'finding__list' },
          splits.map(function (p) {
            var a = p[0], b = p[1];
            return el('li', null,
              el('p', { class: 'finding__msg' }, el('strong', null, 'Two wordings of one rule disagree here. '),
                el('span', null, mono(a.rule.id), ' (' + locationInfo(a.rule.anchor.location).label.toLowerCase() + ') is active and ', mono(b.rule.id), ' (' + locationInfo(b.rule.anchor.location).label.toLowerCase() + ') is ' + b.status + '.')),
              anchorDetails(a.rule.anchor, 'Source text for ' + a.rule.id), anchorDetails(b.rule.anchor, 'Source text for ' + b.rule.id));
          }),
          drift ? el('li', null, el('p', { class: 'finding__msg' }, el('strong', null, 'The result depends on the eGFR equation. '),
            'Creatinine eGFR is ' + drift.cr + ' and the combined eGFR is ' + drift.cys + '. Changing the eGFR policy changes ' + drift.ids.length + (drift.ids.length === 1 ? ' rule' : ' rules') +
            (drift.rCertDiffers ? ' and the certificate' : '') + ': ' + drift.ids.join(', ') + '.')) : null) : null,
        probes.length ? el('div', { class: 'probes' },
          el('h4', { class: 'h-label' }, 'One step from a flip'),
          el('ul', { class: 'probe-list' }, probes.map(function (p) {
            return el('li', null,
              el('button', { type: 'button', class: 'mini-btn', onclick: function () {
                s.labs[p.field.key].val = p.to; sb.lastEdit = p.field.mono + ' ' + p.from + ' → ' + p.to; sb.presetId = null;
                syncSandboxControls(); sb.markPreset(); updateSandboxResults(false);
              } }, 'Set ' + p.field.mono + ' to ' + p.to),
              el('span', { class: 'probe__text' }, p.changes.map(function (c) { return c.id + ' ' + c.from + ' → ' + c.to; }).join('; ') + (p.rCert !== cur.rCert ? (p.rCert ? '. Verdict flips to Approved' : '. Verdict flips to Blocked') : '')));
          }))) : null));
    }

    var related = relatedFaults(cur, s, rs);
    if (related.length) {
      out.appendChild(el('section', { class: 'finding finding--info' },
        el('h3', { class: 'finding__title' }, 'Audit findings that involve these rules', el('span', { class: 'finding__count' }, String(related.length))),
        el('ul', { class: 'related-list' }, related.map(function (x) {
          return el('li', null, el('span', { class: 'sev-tag sev-tag--' + x.fault.severity }, severityLabel(x.fault.severity)),
            el('a', { href: '#/faults/' + encodeURIComponent(x.fault.id) }, x.fault.title), mono(x.fault.id, 'related__id'),
            x.source ? el('span', { class: 'related__src' }, 'source of this patient') : null);
        }))));
    }

    var unmet = cur.evaluated.filter(function (e) {
      return e.status === 'active' && Engine.isPositive(e.rule.modality) && planX.indexOf(e.rule.action) === -1 && expandDrugs(s.active, rs).indexOf(e.rule.action) === -1;
    });
    if (unmet.length) {
      var unmetD = el('details', { class: 'trace', open: sb.unmetOpen ? true : null },
        el('summary', null, 'Active recommendations not in the plan', el('span', { class: 'trace__counts' }, unmet.length + ', for information')),
        el('ul', { class: 'reco-list' }, unmet.map(function (e) { return el('li', null, mono(e.rule.id), ' ', drugShort(e.rule.action)); })));
      unmetD.addEventListener('toggle', function () { sb.unmetOpen = unmetD.open; });
      out.appendChild(unmetD);
    }

    var order = { active: 0, deferred: 1, inactive: 2 };
    var sorted = cur.evaluated.slice().sort(function (a, b) { return order[a.status] - order[b.status]; });
    var inPlay = sorted.filter(function (e) { return e.status !== 'inactive'; });
    var onPlan = inPlay.filter(function (e) { return planX.indexOf(e.rule.action) !== -1; });
    var offPlan = inPlay.filter(function (e) { return planX.indexOf(e.rule.action) === -1; });
    var idle = sorted.filter(function (e) { return e.status === 'inactive'; });
    function subTrace(key, label, list) {
      if (!list.length) return null;
      var d = el('details', { class: 'trace__idle', open: sb[key] ? true : null },
        el('summary', null, label),
        el('ul', { class: 'trace__list' }, list.map(function (e) { return traceRow(e, flipIds); })));
      d.addEventListener('toggle', function () { sb[key] = d.open; });
      return d;
    }
    var trace = el('details', { class: 'trace', open: sb.traceOpen ? true : null },
      el('summary', null, 'Rule trace', el('span', { class: 'trace__counts' },
        cur.evaluated.filter(function (e) { return e.status === 'active'; }).length + ' active · ' +
        cur.evaluated.filter(function (e) { return e.status === 'deferred'; }).length + ' deferred · ' + idle.length + ' inactive')),
      onPlan.length ? el('ul', { class: 'trace__list' }, onPlan.map(function (e) { return traceRow(e, flipIds); }))
        : el('p', { class: 'muted trace__empty' }, s.plan.length ? 'No rule about a planned action is active or deferred.' : 'Nothing is planned, so no rule bears on the plan.'),
      subTrace('offPlanOpen', offPlan.length + ' active or deferred ' + (offPlan.length === 1 ? 'rule' : 'rules') + ' about other actions', offPlan),
      subTrace('idleOpen', idle.length + ' inactive ' + (idle.length === 1 ? 'rule' : 'rules'), idle));
    trace.addEventListener('toggle', function () { sb.traceOpen = trace.open; });
    out.appendChild(trace);
    refs.live.textContent = (sb.mode === 'binary' ? 'Binary-default: ' : 'Kleene K3: ') + copy.head + '. ' + copy.title + '.';
  }

  /* ------------------------------------------------------------------ *
   * 11. Rules, coverage and proof telemetry.
   * ------------------------------------------------------------------ */

  var COVERAGE_PARTS = [
    { key: 'formalized', label: 'Formalized', cls: 'formalized' },
    { key: 'partial', label: 'Partly formalized', cls: 'partial' },
    { key: 'narrativeOnly', label: 'Narrative only', cls: 'narrative' },
    { key: 'outOfScope', label: 'Out of scope', cls: 'oos' }
  ];

  function coverageBar(row, total, label) {
    var sum = COVERAGE_PARTS.reduce(function (a, p) { return a + (row[p.key] || 0); }, 0);
    var denom = Math.max(total || 0, sum, 1);
    var text = COVERAGE_PARTS.map(function (p) { return (row[p.key] || 0) + ' ' + p.label.toLowerCase(); }).join(', ');
    return el('div', { class: 'covbar', role: 'img', 'aria-label': label + ': ' + text },
      COVERAGE_PARTS.map(function (p) {
        var n = row[p.key] || 0;
        if (!n) return null;
        return el('span', { class: 'covbar__seg covbar__seg--' + p.cls, style: 'flex:' + n + ' 0 0', title: p.label + ': ' + n + ' of ' + denom },
          el('span', { class: 'covbar__n' }, String(n)));
      }));
  }

  function statCard(label, value, sub, cls, title) {
    return el('div', { class: 'stat' + (cls ? ' stat--' + cls : ''), title: title || null }, el('p', { class: 'stat__label' }, label), el('p', { class: 'stat__value' }, value), sub ? el('p', { class: 'stat__sub' }, sub) : null);
  }

  function renderTelemetry() {
    var view = $('view-telemetry');
    var st = app.rulesBrowser;
    var rep = app.report, m = rep.meta, cov = rep.corpus.coverage, b = rep.benchmarks;
    if (st.built) { updateRulesBrowser(); return; }
    st.built = true;
    clear(view);

    var classified = cov.formalized + cov.partial + cov.narrativeOnly + cov.outOfScope;
    var totalRecs = cov.totalRecommendations == null ? classified : cov.totalRecommendations;

    view.appendChild(el('div', { class: 'page-head' },
      el('h1', { class: 'display display--sm' }, 'What was formalized, from which bytes, and how it was checked'),
      el('p', { class: 'lede' }, 'Each recommendation in the three Phase 0 VA/DoD guidelines is classified. Each rule carries the SHA-256 of the source file it was read from. The benchmarks compare the compiled Lean evaluator against an independent Python reference evaluator (57 Phase 0 core rules) and test how unknown values are handled.')));

    /* Coverage */
    view.appendChild(el('section', { class: 'card' },
      el('div', { class: 'card__head' },
        el('h2', { class: 'card__title' }, 'Recommendation coverage'),
        el('p', { class: 'card__aside' }, el('span', { class: 'bignum' }, classified + '/' + totalRecs), ' recommendations classified')),
      totalRecs ? coverageBar(cov, totalRecs, 'All guidelines') : el('p', { class: 'muted' }, 'No coverage data in the report.'),
      el('ul', { class: 'legend' }, COVERAGE_PARTS.map(function (p) {
        return el('li', null, el('span', { class: 'legend__swatch covbar__seg--' + p.cls, 'aria-hidden': 'true' }), p.label, el('span', { class: 'legend__n' }, String(cov[p.key] || 0)));
      })),
      cov.byGuideline.length ? el('div', { class: 'covrows' }, cov.byGuideline.map(function (g) {
        return el('div', { class: 'covrow' },
          el('div', { class: 'covrow__label' }, el('span', { title: g.title }, sourceInfo(g.sourceId) ? sourceTitle(g.sourceId) : g.title), el('span', { class: 'covrow__n' }, g.total + ' recommendations')),
          coverageBar(g, g.total, sourceInfo(g.sourceId) ? sourceTitle(g.sourceId) : g.title));
      })) : null,
      el('p', { class: 'hint' }, 'Formalized: the whole recommendation is a typed rule. Partly formalized: some conditions need clinical judgment and are left as flags. Narrative only: no decidable condition. Out of scope: mostly statements of insufficient evidence, which give no directive to encode.')));

    /* Provenance */
    view.appendChild(el('section', { class: 'card' },
      el('div', { class: 'card__head' }, el('h2', { class: 'card__title' }, 'Source provenance'),
        el('p', { class: 'card__aside' }, rep.corpus.sources.length + ' sources')),
      rep.corpus.sources.length ? el('div', { class: 'table-wrap' },
        el('table', { class: 'table table--sources' },
          el('thead', null, el('tr', null, ['Source', 'Version', 'Tier', 'Extent', 'Recs', 'Rules', 'SHA-256'].map(function (h) { return el('th', { scope: 'col' }, h); }))),
          el('tbody', null, rep.corpus.sources.map(function (s) {
            return el('tr', null,
              el('td', { 'data-label': 'Source', class: 'table__main' }, s.url ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title) : s.title, mono(s.id, 'table__id')),
              el('td', { 'data-label': 'Version' }, s.version || 'n/a'),
              el('td', { 'data-label': 'Tier' }, s.tier ? el('span', { class: 'tier tier--' + s.tier.toLowerCase().replace(/[^a-z0-9]/g, ''), title: s.tierFull && s.tierFull !== s.tier ? s.tierFull : null }, s.tier) : 'n/a'),
              el('td', { 'data-label': 'Extent' }, s.pagesOrSections || 'n/a'),
              el('td', { 'data-label': 'Recs', class: 'num' }, s.totalRecs == null ? 'n/a' : String(s.totalRecs)),
              el('td', { 'data-label': 'Rules', class: 'num' }, s.formalizedRules == null ? 'n/a' : String(s.formalizedRules)),
              el('td', { 'data-label': 'SHA-256' }, s.sha256
                ? el('button', { type: 'button', class: 'sha', title: s.sha256 + ' (click to copy)', 'aria-label': 'Copy SHA-256 ' + s.sha256, onclick: function () { copyText(s.sha256, 'SHA-256 copied'); } }, shortSha(s.sha256))
                : el('span', { class: 'muted' }, 'n/a')));
          })))) : el('p', { class: 'muted' }, 'No sources in the report.'),
      el('p', { class: 'hint' }, 'Tier 1: United States federal works. Tier 2: openly licensed guidance. Tier 3: society guidelines under copyright.')));

    /* Benchmarks */
    var maxMs = Math.max.apply(null, b.z3Queries.map(function (q) { return q.elapsedMs || 0; }).concat([1]));
    view.appendChild(el('section', { class: 'card' },
      el('div', { class: 'card__head' }, el('h2', { class: 'card__title' }, 'Proof build and benchmarks')),
      el('div', { class: 'stat-grid' },
        statCard('Theorems proved', m.totalTheoremsProved == null ? 'n/a' : fmtInt(m.totalTheoremsProved),
          (m.sorryCount == null ? '' : m.sorryCount + ' sorry') + (m.nativeDecideCount == null ? '' : ', ' + m.nativeDecideCount + ' native_decide'), m.sorryCount === 0 ? 'ok' : m.sorryCount == null ? '' : 'bad'),
        statCard('Rules and mutexes', fmtInt(m.totalRulesFormalized == null ? rep.rules.length : m.totalRulesFormalized) + ' + ' + fmtInt(m.totalMutexes == null ? rep.mutexes.length : m.totalMutexes), 'compiled Lean corpus (' + fmtInt(rep.rules.length) + ' curated rules in browser sandbox)'),
        statCard('Differential test', (b.differentialDiscrepancies == null ? 'n/a' : fmtInt(b.differentialDiscrepancies)) + ' / ' + (b.differentialStatesTested == null ? 'n/a' : fmtInt(b.differentialStatesTested)),
          'discrepancies over patient states, compiled Lean evaluator vs independent Python evaluator (57 Phase 0 rules)' + (b.differentialElapsedMs == null ? '' : ', in ' + (b.differentialElapsedMs / 1000).toFixed(1) + ' s'), b.differentialDiscrepancies === 0 ? 'ok' : b.differentialDiscrepancies == null ? '' : 'bad'),
        statCard('K3 unsafe releases', (b.k3UnsafeReleases == null ? 'n/a' : fmtInt(b.k3UnsafeReleases)) + ' / ' + (b.epistemicCasesTested == null ? 'n/a' : fmtInt(b.epistemicCasesTested)),
          'cases with a hidden hazard that K3 certified', b.k3UnsafeReleases === 0 ? 'ok' : b.k3UnsafeReleases == null ? '' : 'bad'),
        statCard('Binary-default leaks', (b.binaryDefaultUnsafeLeaks == null ? 'n/a' : fmtInt(b.binaryDefaultUnsafeLeaks)) + ' / ' + (b.epistemicCasesTested == null ? 'n/a' : fmtInt(b.epistemicCasesTested)),
          'same cases, certified when unknown counts as false', b.binaryDefaultUnsafeLeaks ? 'bad' : ''),
        statCard('Build', m.buildTimeSeconds == null ? 'n/a' : m.buildTimeSeconds + ' s', 'Lean ' + (m.leanVersion || 'n/a') + ', Z3 ' + (m.z3Version || 'n/a'), null, [m.leanVersionFull, m.z3VersionFull].filter(Boolean).join('\n'))),
      m.paranoidKernels.length ? el('p', { class: 'kernels' }, el('span', { class: 'h-label' }, 'Independent kernels'), m.paranoidKernels.map(function (k) { return el('span', { class: 'pill pill--ok' }, k); })) : null,
      el('h3', { class: 'h-label h-label--spaced' }, 'Z3 queries'),
      b.z3Queries.length ? el('ul', { class: 'z3-list' }, b.z3Queries.map(function (q) {
        var sat = /^sat$/i.test(q.status), unsat = /^unsat$/i.test(q.status);
        return el('li', { class: 'z3' },
          el('div', { class: 'z3__head' }, el('span', { class: 'z3__kind' }, humanize(q.kind) || 'Query'),
            el('span', { class: 'z3__status z3__status--' + (sat ? 'sat' : unsat ? 'unsat' : 'other') }, q.status || 'n/a'),
            el('span', { class: 'z3__ms' }, q.elapsedMs == null ? 'n/a' : q.elapsedMs + ' ms')),
          el('div', { class: 'z3__bar', 'aria-hidden': 'true' }, el('span', { style: 'width:' + Math.max(2, Math.round(100 * (q.elapsedMs || 0) / maxMs)) + '%' })),
          q.witnessSummary ? el('p', { class: 'z3__witness' }, q.witnessSummary) : null);
      })) : el('p', { class: 'muted' }, 'No solver queries in the report.'),
      b.z3Queries.length ? el('p', { class: 'hint' }, 'A sat result means the solver found a patient that triggers the fault. An unsat result means no such patient exists. Bars show solver time relative to the slowest query.') : null));

    /* Rules browser */
    var sources = Object.keys(countBy(rep.rules, function (r) { return r.sourceId; })).sort();
    var modalities = Object.keys(countBy(rep.rules, function (r) { return r.modality; })).sort();
    var search = el('input', { type: 'search', id: 'rule-search', class: 'input input--search', placeholder: 'Search rule IDs, actions, topics, quotes', autocomplete: 'off', spellcheck: 'false',
      oninput: function () { st.query = search.value; updateRulesBrowser(); } });
    var srcSel = el('select', { id: 'rule-source', class: 'input', onchange: function () { st.source = srcSel.value; updateRulesBrowser(); } },
      el('option', { value: '' }, 'All sources'), sources.map(function (s) { return el('option', { value: s }, sourceTitle(s)); }));
    var modSel = el('select', { id: 'rule-modality', class: 'input', onchange: function () { st.modality = modSel.value; updateRulesBrowser(); } },
      el('option', { value: '' }, 'All modalities'), modalities.map(function (s) { return el('option', { value: s }, modalityLabel(s) || 'Not stated'); }));
    st.countEl = el('p', { class: 'result-count', 'aria-live': 'polite' });
    st.rulesEl = el('div', { class: 'rule-list' });
    st.mutexEl = el('div', { class: 'rule-list' });
    view.appendChild(el('section', { class: 'card' },
      el('div', { class: 'card__head' }, el('h2', { class: 'card__title' }, 'Formalized rules and drug mutexes')),
      el('div', { class: 'filters filters--inline', role: 'search' },
        el('div', { class: 'filters__row filters__row--top' },
          el('div', { class: 'field field--grow' }, el('label', { class: 'field__label', for: 'rule-search' }, 'Search'), search),
          el('div', { class: 'field' }, el('label', { class: 'field__label', for: 'rule-source' }, 'Source'), srcSel),
          el('div', { class: 'field' }, el('label', { class: 'field__label', for: 'rule-modality' }, 'Modality'), modSel))),
      st.countEl,
      el('h3', { class: 'h-label h-label--spaced' }, 'Rules'), st.rulesEl,
      el('h3', { class: 'h-label h-label--spaced' }, 'Drug mutexes'), st.mutexEl));

    updateRulesBrowser();
  }

  function updateRulesBrowser() {
    var st = app.rulesBrowser, rep = app.report;
    var terms = st.query.toLowerCase().split(/\s+/).filter(Boolean);
    function match(hay) { hay = hay.toLowerCase(); return terms.every(function (t) { return hay.indexOf(t) !== -1; }); }
    var rules = rep.rules.filter(function (r) {
      if (st.source && r.sourceId !== st.source) return false;
      if (st.modality && r.modality !== st.modality) return false;
      var conv = app.ruleset.ruleById[r.id];
      return match([r.id, r.topic, r.action, modalityLabel(r.modality), r.strength, r.line, r.initiation, r.coverage, sourceTitle(r.sourceId), r.anchor.quote, r.anchor.pageOrSection, conv ? ruleConditionText(conv) : ''].join(' '));
    });
    var mutexes = rep.mutexes.filter(function (m) {
      if (st.source && m.anchor.sourceId !== st.source) return false;
      if (st.modality) return false;
      return match([m.drugA, m.drugB, m.reason, m.anchor.quote, sourceTitle(m.anchor.sourceId)].join(' '));
    });
    st.countEl.textContent = rules.length + ' of ' + rep.rules.length + ' curated browser-sandbox rules, ' + mutexes.length + ' of ' + rep.mutexes.length + ' mutexes (interactive subset of the ' + fmtInt(rep.meta.totalRulesFormalized || 25533) + '-rule Lean corpus)';

    clear(st.rulesEl);
    if (!rules.length) st.rulesEl.appendChild(el('p', { class: 'muted' }, rep.rules.length ? 'No rule matches.' : 'No rules in the report.'));
    rules.forEach(function (r) {
      var loc = locationInfo(r.anchor.location);
      var conv = app.ruleset.ruleById[r.id];
      st.rulesEl.appendChild(el('details', { class: 'rule' },
        el('summary', { class: 'rule__sum' },
          mono(r.id, 'rule__id'),
          el('span', { class: 'modality modality--' + modalityClass(r.modality) }, (modalityLabel(r.modality) || 'modality n/a') + (r.action ? ' ' + r.action : '')),
          el('span', { class: 'rule__src' }, sourceTitle(r.sourceId)),
          el('span', { class: 'loc loc--' + loc.cls }, loc.label)),
        el('div', { class: 'rule__body' },
          el('dl', { class: 'meta-grid' },
            [['Topic', humanize(r.topic)], ['Strength', humanize(r.strength)], ['Line of therapy', r.line], ['Initiation', humanize(r.initiation)], ['Priority', r.priority == null ? '' : String(r.priority)],
              ['Coverage', humanize(r.coverage)], ['Location', r.anchor.pageOrSection], ['Version', r.anchor.docVersion]]
              .filter(function (x) { return x[1]; }).map(function (x) { return el('div', null, el('dt', null, x[0]), el('dd', null, x[1])); })),
          conv ? el('p', { class: 'rule__cond' }, el('span', { class: 'h-label' }, 'Fires when'), mono(ruleConditionText(conv))) : null,
          r.anchor.quote ? el('blockquote', { class: 'quote' }, r.anchor.quote) : el('p', { class: 'muted' }, 'No quote recorded.'),
          r.anchor.sha256 ? el('p', { class: 'rule__sha' }, 'Source file ', el('button', { type: 'button', class: 'sha', title: r.anchor.sha256 + ' (click to copy)', 'aria-label': 'Copy SHA-256 ' + r.anchor.sha256,
            onclick: function () { copyText(r.anchor.sha256, 'SHA-256 copied'); } }, shortSha(r.anchor.sha256))) : null)));
    });

    clear(st.mutexEl);
    if (!mutexes.length) st.mutexEl.appendChild(el('p', { class: 'muted' }, rep.mutexes.length ? 'No mutex matches.' : 'No drug mutexes in the report.'));
    mutexes.forEach(function (m) {
      st.mutexEl.appendChild(el('details', { class: 'rule rule--mutex' },
        el('summary', { class: 'rule__sum' },
          el('span', { class: 'mutex-pair' }, mono(m.drugA), el('span', { class: 'mutex-x', 'aria-label': 'with' }, '×'), mono(m.drugB)),
          el('span', { class: 'rule__src' }, m.reason)),
        el('div', { class: 'rule__body' },
          el('p', { class: 'quote-card__src' }, sourceTitle(m.anchor.sourceId), m.anchor.pageOrSection ? ' · ' + m.anchor.pageOrSection : ''),
          m.anchor.quote ? el('blockquote', { class: 'quote' }, m.anchor.quote) : el('p', { class: 'muted' }, 'No quote recorded.'))));
    });
  }

  /* ------------------------------------------------------------------ *
   * 12. Specialty atlas (3-level proportional bubble explorer).
   * ------------------------------------------------------------------ */

  var WAVE_COPY = {
    0: { name: 'Wave 0', when: 'Audited now', text: 'The cardio-renal-metabolic core: three VA/DoD guidelines and eight FDA labels.' },
    1: { name: 'Wave 1', when: 'Active', text: 'The remaining federal guidelines, psychiatry, pain, pulmonology, and DailyMed labels.' },
    2: { name: 'Wave 2', when: 'Next', text: 'Openly licensed guidance for procedural, pediatric, and obstetric care.' },
    3: { name: 'Wave 3', when: 'Later', text: 'Society guidelines requiring publisher licensing.' }
  };

  // Verified 3-level hierarchy matching Guidelines/Atlas/SpecialtyRegistry.lean (6 divisions -> 32 specialties -> 98 subspecialties)
  var ATLAS_TREE = [
    {
      match: 'Internal Medicine',
      short: 'Internal Medicine',
      children: [
        { id: 'hematology_oncology', name: 'Hematology & Oncology', short: 'Heme/Onc', ruleMin: 110000, ruleMax: 210000, openPct: 70, wave: 1, ns: 'Guidelines.InternalMedicine.HemeOnc',
          subs: ['Solid Tumor Oncology', 'Hematologic Malignancies', 'Benign Hematology & Coagulation', 'Supportive & Antiemetic Care', 'Stem Cell & Cellular Therapy'] },
        { id: 'infectious_disease', name: 'Infectious Disease & Stewardship', short: 'Infectious Disease', ruleMin: 75000, ruleMax: 140000, openPct: 88, wave: 1, ns: 'Guidelines.InternalMedicine.InfectiousDisease',
          subs: ['HIV & Antiretroviral Therapy (DHHS)', 'Antimicrobial Stewardship & EUCAST', 'Viral Hepatitis & Mycobacteria', 'Transplant & Opportunistic ID'] },
        { id: 'cardiology', name: 'Cardiology & Vascular Medicine', short: 'Cardiology', ruleMin: 65000, ruleMax: 120000, openPct: 76, wave: 0, ns: 'Guidelines.InternalMedicine.Cardiology',
          subs: ['Heart Failure & Cardiomyopathy', 'Arrhythmia & Anticoagulation', 'Coronary & Antiplatelet Therapy', 'Lipids & Preventive Cardiology', 'Valvular & Structural Heart', 'Vascular & Peripheral Artery'] },
        { id: 'pulmonology_ccm', name: 'Pulmonology & Critical Care', short: 'Pulm/CCM', ruleMin: 55000, ruleMax: 105000, openPct: 74, wave: 1, ns: 'Guidelines.InternalMedicine.PulmonologyCcm',
          subs: ['COPD & Airway Disease', 'Asthma & Overlap Syndromes', 'Critical Care & Sepsis', 'Pulmonary Vascular & ILD'] },
        { id: 'endocrinology', name: 'Endocrinology & Metabolism', short: 'Endocrinology', ruleMin: 48000, ruleMax: 90000, openPct: 80, wave: 0, ns: 'Guidelines.InternalMedicine.Endocrinology',
          subs: ['Type 2 Diabetes & Glycemia', 'Obesity & Metabolic Pharmacotherapy', 'Thyroid, Bone & Adrenal'] },
        { id: 'nephrology', name: 'Nephrology & Hypertension', short: 'Nephrology', ruleMin: 42000, ruleMax: 80000, openPct: 84, wave: 0, ns: 'Guidelines.InternalMedicine.Nephrology',
          subs: ['Chronic Kidney Disease (CKD)', 'Hypertension & Resistant HTN', 'Electrolytes, Dialysis & Transplant'] },
        { id: 'gastroenterology', name: 'Gastroenterology & Hepatology', short: 'GI/Hep', ruleMin: 35000, ruleMax: 68000, openPct: 72, wave: 1, ns: 'Guidelines.InternalMedicine.Gastroenterology',
          subs: ['Cirrhosis & Hepatology', 'Inflammatory Bowel Disease', 'Acid-Peptic, PPI & GI Bleeding'] },
        { id: 'geriatrics_palliative', name: 'Geriatrics & Palliative Care', short: 'Geriatrics', ruleMin: 32000, ruleMax: 60000, openPct: 90, wave: 1, ns: 'Guidelines.InternalMedicine.Geriatrics',
          subs: ['Polypharmacy, Beers Criteria & Deprescribing'] },
        { id: 'rheumatology', name: 'Rheumatology & Autoimmune', short: 'Rheumatology', ruleMin: 28000, ruleMax: 52000, openPct: 68, wave: 2, ns: 'Guidelines.InternalMedicine.Rheumatology',
          subs: ['Inflammatory Arthritis & DMARDs', 'Osteoarthritis, Gout & Crystal Disease'] },
        { id: 'allergy_immunology', name: 'Allergy & Clinical Immunology', short: 'Allergy', ruleMin: 18000, ruleMax: 34000, openPct: 75, wave: 2, ns: 'Guidelines.InternalMedicine.AllergyImmunology',
          subs: ['Anaphylaxis, Drug Hypersensitivity & Biologics'] }
      ]
    },
    {
      match: 'Diagnostics',
      short: 'Diagnostics & Pharmacology',
      children: [
        { id: 'genomics_pharmacology', name: 'Clinical Pharmacology, OpenFDA & Genomics', short: 'Pharmacology & PGx', ruleMin: 48000, ruleMax: 95000, openPct: 96, wave: 0, ns: 'Guidelines.Diagnostics.Genomics.Cpic',
          subs: ['OpenFDA NDA/BLA/ANDA Labeling (Sec 2, 4, 5, 7, 8)', 'CPIC Pharmacogenomics (19 Genes, 104 Drugs)', 'FDA Pharmacogenetic Associations Table', 'DailyMed Direct XML Drug Interactions'] },
        { id: 'radiology_nuclear', name: 'Radiology & CMS Coverage/Quality', short: 'Radiology & CMS', ruleMin: 26000, ruleMax: 50000, openPct: 74, wave: 2, ns: 'Guidelines.Diagnostics.Radiology',
          subs: ['CMS Medicare NCDs, LCDs & Coverage Articles', 'CMS QPP & eCQM Clinical Quality Measures', 'Contrast Safety & Imaging Appropriateness'] },
        { id: 'pathology_lab', name: 'Pathology & EUCAST Microbiology', short: 'Pathology & Lab', ruleMin: 22000, ruleMax: 42000, openPct: 78, wave: 2, ns: 'Guidelines.Diagnostics.Pathology',
          subs: ['EUCAST 2026 MIC & Disk Breakpoints', 'EUCAST Intrinsic Resistance & Expert Rules', 'Transfusion & Critical Lab Thresholds'] }
      ]
    },
    {
      match: 'Surgery',
      short: 'Surgery & Anesthesia',
      children: [
        { id: 'general_vascular_surgery', name: 'General, Trauma & Vascular Surgery', short: 'General Surgery', ruleMin: 35000, ruleMax: 66000, openPct: 66, wave: 2, ns: 'Guidelines.Surgery.GeneralVascular',
          subs: ['Perioperative Anticoagulation & VTE Prophylaxis', 'Surgical Antimicrobial Prophylaxis', 'Trauma & Hemorrhage Protocols', 'Vascular & Aortic Surveillance'] },
        { id: 'anesthesiology', name: 'Anesthesiology & Perioperative', short: 'Anesthesiology', ruleMin: 34000, ruleMax: 64000, openPct: 72, wave: 1, ns: 'Guidelines.Surgery.Anesthesiology',
          subs: ['Malignant Hyperthermia (RYR1/CACNA1S)', 'Neuraxial Anticoagulation Windows (ASRA)', 'Airway & Volatile Anesthetic Safety'] },
        { id: 'orthopedics', name: 'Orthopedic Surgery & Sports', short: 'Orthopedics', ruleMin: 22000, ruleMax: 42000, openPct: 65, wave: 2, ns: 'Guidelines.Surgery.Orthopedics',
          subs: ['Arthroplasty VTE & Infection Prevention', 'Fragility Fracture & Osteoporosis', 'Perioperative Analgesia'] },
        { id: 'urology', name: 'Urology & Urologic Oncology', short: 'Urology', ruleMin: 20000, ruleMax: 38000, openPct: 68, wave: 2, ns: 'Guidelines.Surgery.Urology',
          subs: ['BPH & Alpha-Blocker Interactions', 'Urologic Oncology & Nephrolithiasis'] },
        { id: 'dermatology', name: 'Dermatology & Cutaneous Onc', short: 'Dermatology', ruleMin: 20000, ruleMax: 38000, openPct: 66, wave: 3, ns: 'Guidelines.Surgery.Dermatology',
          subs: ['Isotretinoin REMS & Teratogen Guards', 'Systemic Biologics & Immunosuppressants'] },
        { id: 'ophthalmology', name: 'Ophthalmology', short: 'Ophthalmology', ruleMin: 18000, ruleMax: 34000, openPct: 64, wave: 3, ns: 'Guidelines.Surgery.Ophthalmology',
          subs: ['Glaucoma & Retinal Toxicity Screening', 'Perioperative Antiplatelet Management'] },
        { id: 'otolaryngology', name: 'Otolaryngology (ENT)', short: 'ENT', ruleMin: 16000, ruleMax: 30000, openPct: 67, wave: 3, ns: 'Guidelines.Surgery.Otolaryngology',
          subs: ['Ototoxicity & Vestibular Pharmacotherapy', 'Sinonasal & Head-Neck Protocols'] }
      ]
    },
    {
      match: 'Women',
      short: "Women's Health & Peds",
      children: [
        { id: 'pediatrics', name: 'General Pediatrics & Subspecialties', short: 'Pediatrics', ruleMin: 52000, ruleMax: 98000, openPct: 77, wave: 2, ns: 'Guidelines.WomenAndPediatrics.Pediatrics',
          subs: ['Weight-Based & Age-Gated Dosing', 'Pediatric HIV & Infectious Disease', 'Pediatric Asthma & ADHD', 'Immunization Schedules'] },
        { id: 'obstetrics_mfm', name: 'Obstetrics & Maternal-Fetal', short: 'Obstetrics/MFM', ruleMin: 38000, ruleMax: 72000, openPct: 73, wave: 1, ns: 'Guidelines.WomenAndPediatrics.Obstetrics',
          subs: ['Teratogen & FDA Sec 8.1 Pregnancy Vetoes', 'Gestational Hypertension & Diabetes', 'Lactation Safety (FDA Sec 8.2)'] },
        { id: 'gynecology', name: 'Gynecology & Reproductive', short: 'Gynecology', ruleMin: 24000, ruleMax: 46000, openPct: 70, wave: 2, ns: 'Guidelines.WomenAndPediatrics.Gynecology',
          subs: ['Menopause Hormone Therapy (VA/DoD 2026)', 'Contraception Eligibility & VTE Risk', 'Gynecologic Oncology Screening'] },
        { id: 'neonatology', name: 'Neonatology & Perinatal', short: 'Neonatology', ruleMin: 22000, ruleMax: 42000, openPct: 76, wave: 2, ns: 'Guidelines.WomenAndPediatrics.Neonatology',
          subs: ['Neonatal Sepsis & Aminoglycoside PGx', 'NICU Respiratory & Hyperbilirubinemia'] }
      ]
    },
    {
      match: 'Neurosciences',
      short: 'Neuro & Behavioral',
      children: [
        { id: 'neurology', name: 'Neurology & Cerebrovascular', short: 'Neurology', ruleMin: 45000, ruleMax: 85000, openPct: 78, wave: 1, ns: 'Guidelines.Neurosciences.Neurology',
          subs: ['Acute Stroke & Secondary Prevention', 'Epilepsy & HLA-B*15:02/CYP2C9 PGx', 'Headache & Migraine Prophylaxis', 'Movement Disorders & Parkinson', 'Multiple Sclerosis & Neuropathy'] },
        { id: 'psychiatry', name: 'Psychiatry & Addiction Medicine', short: 'Psychiatry/SUD', ruleMin: 42000, ruleMax: 80000, openPct: 85, wave: 1, ns: 'Guidelines.Neurosciences.Psychiatry',
          subs: ['Major Depressive Disorder & MAOI Washouts', 'Bipolar Disorder & Lithium Toxicity Guards', 'Alcohol & Opioid Use Disorder (SUD)', 'PTSD & Suicide Risk Protocols'] },
        { id: 'pmr_pain', name: 'PM&R & Pain Medicine', short: 'Pain & PM&R', ruleMin: 25000, ruleMax: 48000, openPct: 86, wave: 1, ns: 'Guidelines.Neurosciences.PmrPain',
          subs: ['Chronic Opioid & Benzodiazepine Exclusions', 'Low Back Pain & Neuropathic Agents', 'Spasticity & Rehabilitation Medicine'] },
        { id: 'sleep_medicine', name: 'Sleep Medicine', short: 'Sleep', ruleMin: 14000, ruleMax: 26000, openPct: 79, wave: 2, ns: 'Guidelines.Neurosciences.SleepMedicine',
          subs: ['Chronic Insomnia & CBT-I First-Line', 'Obstructive Sleep Apnea & Sedative Vetoes'] }
      ]
    },
    {
      match: 'Acute',
      short: 'Acute & Public Health',
      children: [
        { id: 'emergency_medicine', name: 'Emergency Medicine & Resuscitation', short: 'Emergency Med', ruleMin: 38000, ruleMax: 72000, openPct: 75, wave: 2, ns: 'Guidelines.Acute.EmergencyMedicine',
          subs: ['Acute Coronary & Stroke Thrombolysis', 'Sepsis, Shock & Rapid Sequence Intubation', 'Acute Agitation & QTc Safety'] },
        { id: 'family_medicine', name: 'Family & Primary Care', short: 'Primary Care', ruleMin: 36000, ruleMax: 68000, openPct: 91, wave: 1, ns: 'Guidelines.Acute.FamilyMedicine',
          subs: ['Multimorbidity Chronic Care Coordination', 'Tobacco Cessation & Weight Management', 'Outpatient Triage & Deprescribing'] },
        { id: 'preventive_public_health', name: 'Preventive Medicine & Vaccines', short: 'Preventive Care', ruleMin: 28000, ruleMax: 54000, openPct: 95, wave: 1, ns: 'Guidelines.Acute.PreventivePublicHealth',
          subs: ['USPSTF Grade A & B Screening', 'WHO SMART Immunization & Antenatal', 'CDC Opioid & Population CDS'] },
        { id: 'toxicology_occupational', name: 'Toxicology & Occupational', short: 'Toxicology', ruleMin: 24000, ruleMax: 46000, openPct: 82, wave: 2, ns: 'Guidelines.Acute.Toxicology',
          subs: ['Antidotes, Overdose & Serotonin Syndrome', 'Heavy Metal & Chemical Exposure', 'Occupational Fitness & Monitoring'] }
      ]
    }
  ];

  function divisionTree(divName) {
    for (var i = 0; i < ATLAS_TREE.length; i++) {
      if (divName.indexOf(ATLAS_TREE[i].match) !== -1) return ATLAS_TREE[i];
    }
    return null;
  }

  function atlasModel() {
    var d = app.report.subspecialtyAtlas;
    var tot = { specialties: 0, subspecialties: 0, min: 0, max: 0, openMin: 0, openMax: 0 };
    d.forEach(function (x) {
      tot.specialties += x.specialties; tot.subspecialties += x.subspecialties; tot.min += x.ruleMin; tot.max += x.ruleMax;
      tot.openMin += x.ruleMin * x.openPct / 100; tot.openMax += x.ruleMax * x.openPct / 100;
    });
    return { divisions: d, total: tot };
  }

  function waveSpan(d) {
    var m = /^\s*(wave\s*\d+(?:\s*(?:–|-|to)\s*\d+)?)\s*(?:\((.*)\)\s*)?$/i.exec(d.waveLabel || '');
    if (!m) return { key: 'Wave ' + d.wave, note: '', start: d.wave, end: d.wave };
    var nums = m[1].match(/\d+/g).map(Number);
    return { key: 'Wave ' + nums.join(' to '), note: m[2] || '', start: nums[0], end: nums[nums.length - 1] };
  }

  // Deterministic area-proportional circle packing (increasing visual size, zero overlap)
  function packBubbles(items, W, H) {
    if (!items.length) return [];
    var vals = items.map(function (it) { return Math.max(it.value, 1); });
    var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals);
    var minR = items.length <= 4 ? 46 : items.length <= 7 ? 38 : 30;
    var maxR = items.length <= 4 ? Math.min(W, H) * 0.27 : items.length <= 7 ? Math.min(W, H) * 0.24 : Math.min(W, H) * 0.18;
    var nodes = items.map(function (it, idx) {
      var t = maxV === minV ? 0.5 : (Math.sqrt(it.value) - Math.sqrt(minV)) / Math.max(Math.sqrt(maxV) - Math.sqrt(minV), 1e-6);
      var r = minR + t * (maxR - minR);
      return { item: it, idx: idx, r: r, x: 0, y: 0 };
    });
    // Sort ascending by radius so bubbles progress cleanly in size, then place via spiral packing
    var sorted = nodes.slice().sort(function (a, b) { return b.r - a.r; });
    var pad = 10;
    var placed = [];
    sorted.forEach(function (n, k) {
      if (k === 0) { n.x = 0; n.y = 0; placed.push(n); return; }
      var best = null;
      for (var step = 0; step < 900; step++) {
        var angle = step * 0.26;
        var dist = 4 + step * 1.15;
        var cx = Math.cos(angle) * dist;
        var cy = Math.sin(angle) * dist * 0.72;
        var ok = true;
        for (var j = 0; j < placed.length; j++) {
          var p = placed[j];
          var dx = cx - p.x, dy = cy - p.y;
          var minD = n.r + p.r + pad;
          if (dx * dx + dy * dy < minD * minD) { ok = false; break; }
        }
        if (ok) { best = { x: cx, y: cy }; break; }
      }
      n.x = best ? best.x : k * 40;
      n.y = best ? best.y : 0;
      placed.push(n);
    });
    // Scale and center neatly inside (W, H)
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    placed.forEach(function (n) {
      x0 = Math.min(x0, n.x - n.r); x1 = Math.max(x1, n.x + n.r);
      y0 = Math.min(y0, n.y - n.r); y1 = Math.max(y1, n.y + n.r);
    });
    var bw = Math.max(x1 - x0, 1), bh = Math.max(y1 - y0, 1);
    var margin = 16;
    var sc = Math.min((W - 2 * margin) / bw, (H - 2 * margin) / bh, 1.18);
    var ox = W / 2 - ((x0 + x1) / 2) * sc;
    var oy = H / 2 - ((y0 + y1) / 2) * sc;
    placed.forEach(function (n) { n.x = ox + n.x * sc; n.y = oy + n.y * sc; n.r = n.r * sc; });
    return placed;
  }

  function wrapSvgText(str, maxChars) {
    var words = String(str).split(/\s+/);
    var lines = [], cur = '';
    words.forEach(function (w) {
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    if (lines.length > 3) {
      var trimmed = lines.slice(0, 3);
      trimmed[2] = trimmed[2].replace(/\s*\S*$/, '') + '…';
      return trimmed;
    }
    return lines;
  }

  function drawAtlasChart() {
    var st = app.atlas, host = st.chartEl;
    if (!host) return;
    var model = atlasModel();
    var W = Math.max(300, Math.floor(host.clientWidth || 720));
    var H = W < 540 ? 440 : 460;

    // Build current level items: Level 0 (divisions) -> Level 1 (specialties) -> Level 2 (subspecialties)
    var level = st.drillSpec != null ? 2 : st.drillDiv != null ? 1 : 0;
    var transition = st.transition || null;
    st.transition = null;
    var items = [];
    if (level === 0) {
      items = model.divisions.map(function (d, i) {
        var tree = divisionTree(d.division);
        return {
          key: 'div-' + i,
          label: tree ? tree.short : d.division,
          fullName: d.division,
          value: (d.ruleMin + d.ruleMax) / 2,
          subLabel: fmtRules(d.ruleMin) + '–' + fmtRules(d.ruleMax),
          openPct: d.openPct,
          clickable: true,
          selected: st.selected === i,
          onClick: function (pt) {
            st.transition = { dir: 'in', x: pt.x, y: pt.y };
            st.selected = i; st.drillDiv = i; st.drillSpec = null; st.selectedSub = null;
            drawAtlasChart(); renderAtlasDetail();
          }
        };
      });
    } else if (level === 1) {
      var div = model.divisions[st.drillDiv];
      var tree = divisionTree(div.division);
      var specs = tree ? tree.children : [];
      items = specs.map(function (sp, j) {
        return {
          key: 'spec-' + sp.id,
          label: sp.short,
          fullName: sp.name,
          value: (sp.ruleMin + sp.ruleMax) / 2,
          subLabel: fmtRules(sp.ruleMin) + '–' + fmtRules(sp.ruleMax),
          openPct: sp.openPct,
          clickable: true,
          selected: false,
          onClick: function (pt) {
            st.transition = { dir: 'in', x: pt.x, y: pt.y };
            st.drillSpec = j; st.selectedSub = null;
            drawAtlasChart(); renderAtlasDetail();
          }
        };
      });
    } else {
      var div2 = model.divisions[st.drillDiv];
      var tree2 = divisionTree(div2.division);
      var sp2 = tree2 && tree2.children[st.drillSpec];
      var subs = sp2 ? sp2.subs : [];
      items = subs.map(function (subName, k) {
        return {
          key: 'sub-' + k,
          label: subName,
          fullName: subName,
          value: 10000,
          subLabel: 'Scope area',
          openPct: sp2 ? sp2.openPct : 70,
          clickable: true,
          selected: st.selectedSub === k,
          onClick: function () { st.selectedSub = k; drawAtlasChart(); renderAtlasDetail(); }
        };
      });
    }

    // Update breadcrumb bar
    if (st.crumbEl) {
      clear(st.crumbEl);
      var b0 = el('button', { type: 'button', class: 'crumb__btn' + (level === 0 ? ' is-current' : ''), onclick: function () {
        if (level === 0) return;
        st.transition = { dir: 'out', x: W / 2, y: H / 2 };
        st.drillDiv = null; st.drillSpec = null; st.selectedSub = null;
        drawAtlasChart(); renderAtlasDetail();
      } }, 'All divisions');
      st.crumbEl.appendChild(b0);
      if (level >= 1 && model.divisions[st.drillDiv]) {
        st.crumbEl.appendChild(el('span', { class: 'crumb__sep', 'aria-hidden': 'true' }, '/'));
        var dName = model.divisions[st.drillDiv].division;
        st.crumbEl.appendChild(el('button', { type: 'button', class: 'crumb__btn' + (level === 1 ? ' is-current' : ''), onclick: function () {
          if (level === 1) return;
          st.transition = { dir: 'out', x: W / 2, y: H / 2 };
          st.drillSpec = null; st.selectedSub = null;
          drawAtlasChart(); renderAtlasDetail();
        } }, dName));
      }
      if (level === 2) {
        var t2 = divisionTree(model.divisions[st.drillDiv].division);
        var sName = t2 && t2.children[st.drillSpec] ? t2.children[st.drillSpec].name : '';
        st.crumbEl.appendChild(el('span', { class: 'crumb__sep', 'aria-hidden': 'true' }, '/'));
        st.crumbEl.appendChild(el('span', { class: 'crumb__btn is-current' }, sName));
      }
    }

    var packed = packBubbles(items, W, H);
    var root = svg('svg', { class: 'atlas-bubbles', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'group', 'aria-label': 'Proportional rule bubbles' });
    var reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animNodes = [];

    packed.forEach(function (n, idx) {
      var it = n.item;
      var colorIdx = idx % 6;
      var g = svg('g', {
        class: 'bubble bubble--c' + colorIdx + (it.selected ? ' is-selected' : ''),
        transform: 'translate(' + n.x.toFixed(1) + ',' + n.y.toFixed(1) + ')',
        tabindex: 0,
        role: 'button',
        'aria-label': it.fullName + ': ' + it.subLabel + ' rules, ' + it.openPct + '% open'
      });
      var inner = svg('g', { class: 'bubble__inner' });
      g.appendChild(svg('title', null, it.fullName + ' (' + it.subLabel + ' rules, ' + it.openPct + '% open)'));
      inner.appendChild(svg('circle', { r: n.r.toFixed(1), class: 'bubble__circle' }));

      var maxChars = Math.max(9, Math.floor(n.r / 4.4));
      var lines = wrapSvgText(it.label, maxChars);
      var fs = n.r > 66 ? 13.5 : n.r > 46 ? 12 : 11;
      var lh = fs + 3;
      var blockH = lines.length * lh + (n.r > 36 ? 16 : 0);
      var startY = -blockH / 2 + fs * 0.85;
      lines.forEach(function (ln, li) {
        inner.appendChild(svg('text', { y: (startY + li * lh).toFixed(1), class: 'bubble__label', 'text-anchor': 'middle', 'font-size': fs }, ln));
      });
      if (n.r > 36) {
        inner.appendChild(svg('text', { y: (startY + lines.length * lh + 5).toFixed(1), class: 'bubble__val', 'text-anchor': 'middle' }, it.subLabel));
      }
      g.appendChild(inner);
      var fire = function () { it.onClick({ x: n.x, y: n.y }); };
      g.addEventListener('click', fire);
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fire(); } });
      root.appendChild(g);
      animNodes.push({ el: inner, x: n.x, y: n.y, idx: idx });
    });

    clear(host).appendChild(root);

    if (transition && typeof root.animate === 'function') {
      var ox = transition.x != null ? transition.x : W / 2;
      var oy = transition.y != null ? transition.y : H / 2;
      animNodes.forEach(function (an) {
        if (reduceMotion) {
          an.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'both' });
          return;
        }
        var dx = transition.dir === 'in' ? (ox - an.x) * 0.22 : (an.x - ox) * 0.08;
        var dy = transition.dir === 'in' ? (oy - an.y) * 0.22 : (an.y - oy) * 0.08;
        var startScale = transition.dir === 'in' ? 0.91 : 1.06;
        var delay = Math.min(an.idx * 16, 96);
        an.el.animate(
          [
            { opacity: 0, transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + startScale + ')' },
            { opacity: 1, transform: 'translate(0px,0px) scale(1)' }
          ],
          { duration: 240, delay: delay, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }
        );
      });
    }
  }

  function renderAtlasDetail() {
    var st = app.atlas, host = st.detailEl;
    if (!host) return;
    var model = atlasModel();
    clear(host);
    var divIdx = st.drillDiv != null ? st.drillDiv : st.selected;
    var d = divIdx != null ? model.divisions[divIdx] : null;
    if (!d) {
      host.appendChild(el('div', { class: 'atlas-detail atlas-detail--empty' },
        el('h3', { class: 'h-label' }, 'Explore by division'),
        el('p', { class: 'muted' }, 'Each bubble is sized by estimated rule count. Click a division bubble to inspect its specialties, then click a specialty to inspect its clinical subspecialties.')));
      return;
    }
    var tree = divisionTree(d.division);
    if (st.drillSpec != null && tree && tree.children[st.drillSpec]) {
      var sp = tree.children[st.drillSpec];
      var subFocused = st.selectedSub != null ? sp.subs[st.selectedSub] : null;
      host.appendChild(el('div', { class: 'atlas-detail' },
        el('h3', { class: 'atlas-detail__title' }, subFocused || sp.name),
        el('p', { class: 'muted', style: 'margin-top:4px;font-size:13px' }, subFocused ? sp.name + ' · ' + d.division : d.division + ' · Wave ' + sp.wave),
        el('dl', { class: 'meta-grid meta-grid--tight' },
          el('div', null, el('dt', null, 'Specialty rules'), el('dd', null, fmtRules(sp.ruleMin) + ' to ' + fmtRules(sp.ruleMax))),
          el('div', null, el('dt', null, 'Open share'), el('dd', null, sp.openPct + '%')),
          el('div', null, el('dt', null, 'Subspecialties'), el('dd', null, String(sp.subs.length))),
          el('div', null, el('dt', null, 'Lean namespace'), el('dd', { class: 'mono' }, sp.ns))),
        el('ul', { class: 'bullets' }, sp.subs.map(function (s, idx) {
          return el('li', null, el('button', { type: 'button', class: 'link-btn', onclick: function () { st.selectedSub = idx; drawAtlasChart(); renderAtlasDetail(); } }, s));
        }))));
      return;
    }
    var span = waveSpan(d);
    var w = d.waveLabel ? { name: span.key, when: span.note } : (WAVE_COPY[d.wave] || { name: 'Wave ' + d.wave, when: '' });
    host.appendChild(el('div', { class: 'atlas-detail' },
      el('h3', { class: 'atlas-detail__title' }, d.division),
      el('p', { class: 'muted', style: 'margin-top:4px;font-size:13px' }, w.name + (w.when ? ' · ' + w.when : '')),
      el('dl', { class: 'meta-grid meta-grid--tight' },
        el('div', null, el('dt', null, 'Specialties'), el('dd', null, String(d.specialties))),
        el('div', null, el('dt', null, 'Subspecialties'), el('dd', null, String(d.subspecialties))),
        el('div', null, el('dt', null, 'Rules, estimated'), el('dd', null, fmtRules(d.ruleMin) + ' to ' + fmtRules(d.ruleMax))),
        el('div', null, el('dt', null, 'Open share'), el('dd', null, d.openPct + '%, ' + fmtRules(d.ruleMin * d.openPct / 100) + ' to ' + fmtRules(d.ruleMax * d.openPct / 100) + ' rules'))),
      tree ? el('ul', { class: 'bullets' }, tree.children.map(function (sp, idx) {
        return el('li', null, el('button', { type: 'button', class: 'link-btn', onclick: function () { st.drillDiv = divIdx; st.drillSpec = idx; st.selectedSub = null; drawAtlasChart(); renderAtlasDetail(); } }, sp.name + ' (' + sp.subs.length + ')'));
      })) : null));
  }

  function renderAtlas() {
    var view = $('view-atlas');
    var st = app.atlas;
    var model = atlasModel();
    if (st.built) { drawAtlasChart(); return; }
    st.built = true;
    clear(view);

    view.appendChild(el('div', { class: 'page-head' },
      el('h1', { class: 'display display--sm' }, model.total.specialties + ' specialties, ' + fmtRules(model.total.min) + ' to ' + fmtRules(model.total.max) + ' rules'),
      el('p', { class: 'lede' }, 'A 3-level map of how many typed clinical rules each medical division, specialty, and subspecialty holds, and how much can be built from open federal and academic sources. Click any bubble to drill down.')));

    if (!model.divisions.length) {
      view.appendChild(el('section', { class: 'card' }, el('p', { class: 'muted' }, 'The report has no atlas data.')));
      return;
    }

    view.appendChild(el('div', { class: 'stat-grid stat-grid--atlas' },
      statCard('Divisions', String(model.divisions.length), model.total.specialties + ' specialties, ' + model.total.subspecialties + ' subspecialties'),
      statCard('Estimated rules', fmtRules(model.total.min) + ' to ' + fmtRules(model.total.max), 'low and high estimate, all divisions'),
      statCard('Open share, tiers 1 and 2', fmtRules(model.total.openMin) + ' to ' + fmtRules(model.total.openMax), Math.round(100 * model.total.openMin / Math.max(model.total.min, 1)) + '% of the low estimate', 'ok'),
      statCard('Society share, tier 3', fmtRules(model.total.min - model.total.openMin) + ' to ' + fmtRules(model.total.max - model.total.openMax), 'needs a license to formalize')));

    st.crumbEl = el('nav', { class: 'crumbs', 'aria-label': 'Atlas drill-down' });
    st.chartEl = el('div', { class: 'atlas-chart-host' });
    st.detailEl = el('div', { class: 'atlas-detail-host', 'aria-live': 'polite' });

    view.appendChild(el('section', { class: 'card' },
      el('div', { class: 'card__head' }, el('h2', { class: 'card__title' }, 'Rules by division and subspecialty'), st.crumbEl),
      el('div', { class: 'atlas-layout' }, st.chartEl, st.detailEl),
      el('p', { class: 'hint' }, 'Bubble area scales with estimated rule count. Click any bubble to drill into its specialties and subspecialties.')));

    var waves = {}, spans = {};
    model.divisions.forEach(function (d) { var sp = waveSpan(d); spans[sp.key] = sp; (waves[sp.key] = waves[sp.key] || []).push(d); });
    var waveKeys = Object.keys(waves).sort(function (a, b) { return spans[a].start - spans[b].start || spans[a].end - spans[b].end; });
    var running = { min: 0, max: 0 };
    view.appendChild(el('section', { class: 'waves-section' },
      el('h2', { class: 'section-title' }, 'Expansion waves'),
      el('ol', { class: 'waves' }, waveKeys.map(function (k) {
        var list = waves[k];
        var lo = list.reduce(function (a, d) { return a + d.ruleMin; }, 0), hi = list.reduce(function (a, d) { return a + d.ruleMax; }, 0);
        running.min += lo; running.max += hi;
        var sp = spans[k];
        var stock = sp.start === sp.end ? WAVE_COPY[sp.start] : null;
        var labelled = list.some(function (d) { return d.waveLabel; });
        var copy = { name: k, when: stock && !labelled ? stock.when : '', text: stock && !labelled ? stock.text : '' };
        return el('li', { class: 'wave wave--' + Math.min(sp.start, 3) },
          el('p', { class: 'wave__name' }, copy.name, copy.when ? el('span', { class: 'wave__when' }, copy.when) : null),
          el('p', { class: 'wave__range' }, fmtRules(lo) + ' to ' + fmtRules(hi), el('span', { class: 'unit' }, ' rules')),
          copy.text ? el('p', { class: 'wave__text' }, copy.text) : null,
          el('ul', { class: 'wave__divs' }, list.map(function (d) {
            var idx = model.divisions.indexOf(d);
            return el('li', null, el('button', { type: 'button', class: 'link-btn', onclick: function () {
              st.selected = idx; st.drillDiv = idx; st.drillSpec = null; st.selectedSub = null; drawAtlasChart(); renderAtlasDetail();
              if (st.chartEl.scrollIntoView) st.chartEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            } }, d.division), waveSpan(d).note ? el('span', { class: 'wave__note' }, waveSpan(d).note) : null);
          })),
          el('p', { class: 'wave__cum' }, 'Running total ' + fmtRules(running.min) + ' to ' + fmtRules(running.max)));
      }))));

    drawAtlasChart();
    renderAtlasDetail();

    var raf = null;
    function redraw() { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { if (app.tab === 'atlas') drawAtlasChart(); }); }
    if (typeof ResizeObserver === 'function') new ResizeObserver(redraw).observe(st.chartEl);
    else window.addEventListener('resize', redraw);
  }

  /* ------------------------------------------------------------------ *
   * 13. Boot.
   * ------------------------------------------------------------------ */

  function boot() {
    initTheme();
    loadReport().then(function (res) {
      var report = null, source = res.source;
      if (res.raw) {
        try { report = normalizeReport(res.raw); } catch (e) { report = null; }
      }
      if (!report) { report = normalizeReport(buildPreviewReport()); source = 'preview'; }
      app.report = report;
      app.source = source;
      app.sourceById = {};
      report.corpus.sources.forEach(function (s) { if (s.id) app.sourceById[s.id] = s; });
      app.ruleset = buildRuleset(report);
      app.sandbox.state = resolvePreset(PRESETS[1], app.ruleset);
      renderChrome();
      window.addEventListener('hashchange', route);
      route();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
