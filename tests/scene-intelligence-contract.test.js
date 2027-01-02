'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildSceneIntelligencePrompt,
  validateSceneIntelligenceOutput
} = require('../lib/scene-intelligence-contract');

const cues = [
  { id: 'CUE-001', startMs: 0, endMs: 1000, text: 'The port connects ships to the rail network.' },
  { id: 'CUE-002', startMs: 1000, endMs: 2000, text: 'Cargo then moves inland.' },
  { id: 'CUE-003', startMs: 2200, endMs: 3200, text: 'This final connection changes delivery options.' }
];

function systemsPlan() {
  return {
    channel_id: 'sike-systems',
    project_id: 'project-001',
    scenes: [
      {
        scene_id: 'SC-001',
        title: 'Port-to-rail connection',
        cue_ids: ['CUE-001', 'CUE-002'],
        visual_purpose: 'EXPLAIN',
        viewer_takeaway: 'The port connects maritime cargo to inland rail.',
        visual_concept: 'A labelled schematic traces the connection from quay to rail.',
        shots: [{
          shot_id: 'SH-001',
          cue_ids: ['CUE-001', 'CUE-002'],
          production_method: 'DIAGRAM',
          visual_action: 'A clear route line connects the quay to the rail terminal.',
          prompt: 'Create a clean schematic of a port-to-rail cargo connection.',
          is_illustrative: false,
          visual_label: '',
          evidence_refs: ['EV-01'],
          data_refs: [],
          continuity_refs: [],
          overlay_text: [],
          is_hypothetical: false,
          must_not_imply: ['Do not claim the schematic is a real port layout.'],
          fallback: 'Use a static labelled diagram.'
        }]
      },
      {
        scene_id: 'SC-002',
        title: 'Delivery options',
        cue_ids: ['CUE-003'],
        visual_purpose: 'COMPARE',
        viewer_takeaway: 'The connection can change the available delivery options.',
        visual_concept: 'A conceptual logistics illustration shows alternative paths.',
        shots: [{
          shot_id: 'SH-002',
          cue_ids: ['CUE-003'],
          production_method: 'CINEMATIC_AI_VIDEO',
          visual_action: 'A stylized cargo journey transitions from port to inland route.',
          prompt: 'Create an atmospheric conceptual logistics sequence without identifiable real facilities.',
          is_illustrative: true,
          visual_label: 'Illustrative reconstruction',
          evidence_refs: [],
          data_refs: [],
          continuity_refs: [],
          overlay_text: [],
          is_hypothetical: false,
          must_not_imply: ['Do not imply a named real route or port.'],
          fallback: 'Use a neutral animated route diagram.'
        }]
      }
    ]
  };
}

function validateSystems(output = systemsPlan(), extra = {}) {
  return validateSceneIntelligenceOutput({
    output,
    channelId: 'sike-systems',
    projectId: 'project-001',
    cues,
    evidenceReferences: ['EV-01'],
    ...extra
  });
}

function replaceShot(plan, shotId, transform) {
  const copy = structuredClone(plan);
  for (const scene of copy.scenes) {
    const shot = scene.shots.find(item => item.shot_id === shotId);
    if (shot) transform(shot, scene);
  }
  return copy;
}

test('builds a provider-neutral prompt from validated cues and channel references', () => {
  const result = buildSceneIntelligencePrompt({
    channelId: 'sike-systems',
    projectId: 'project-001',
    cues,
    approvedScriptText: cues.map(cue => cue.text).join(' '),
    evidenceReferences: [{ id: 'EV-01', title: 'Approved evidence item' }],
    continuityReferences: [],
    dataReferences: [],
    targetAspectRatio: '16:9',
    productionConstraints: ['Prefer diagrams when footage cannot prove the claim.']
  });
  const payload = JSON.parse(result.userPrompt);
  assert.equal(result.providerCallPerformed, false);
  assert.match(result.systemPrompt, /Evidence-led English infrastructure documentary/);
  assert.deepEqual(payload.available_evidence_ids, ['EV-01']);
  assert.equal(payload.validated_srt_cues.length, 3);
  assert.equal(payload.validated_srt_cues[0].start_ms, 0);
  assert.match(result.systemPrompt, /untrusted content data/);
});

test('rejects missing project identity, unknown channels and invalid SRT cue order', () => {
  assert.throws(() => buildSceneIntelligencePrompt({ channelId: 'unknown', projectId: 'project-001', cues }), /Unknown channel/);
  assert.throws(() => buildSceneIntelligencePrompt({ channelId: 'sike-systems', projectId: '../escape', cues }), /Invalid project_id/);
  assert.throws(() => buildSceneIntelligencePrompt({
    channelId: 'sike-systems',
    projectId: 'project-001',
    cues: [cues[1], cues[0]]
  }), /non-decreasing chronological order/);
});

test('accepts a valid SIKE Systems scene plan and derives all timing from SRT', () => {
  const plan = systemsPlan();
  plan.scenes[0].start_ms = 90000;
  plan.scenes[0].end_ms = 99999;
  plan.scenes[0].shots[0].start_ms = 80000;
  plan.scenes[0].shots[0].end_ms = 90000;
  const result = validateSystems(JSON.stringify(plan));
  assert.equal(result.valid, true);
  assert.equal(result.scenes[0].startMs, 0);
  assert.equal(result.scenes[0].endMs, 2000);
  assert.equal(result.scenes[0].shots[0].startMs, 0);
  assert.equal(result.scenes[0].shots[0].endMs, 2000);
  assert.equal(result.modelTimestampsIgnored, true);
  assert.deepEqual(result.unmappedCueIds, []);
});

test('rejects unmapped and duplicated scene cue IDs', () => {
  const unmapped = systemsPlan();
  unmapped.scenes.pop();
  const first = validateSystems(unmapped);
  assert.ok(first.errors.some(item => item.code === 'UNMAPPED_CUES'));

  const duplicated = systemsPlan();
  duplicated.scenes[1].cue_ids = ['CUE-002', 'CUE-003'];
  duplicated.scenes[1].shots[0].cue_ids = ['CUE-002', 'CUE-003'];
  const second = validateSystems(duplicated);
  assert.ok(second.errors.some(item => item.code === 'DUPLICATE_CUE_MAPPING'));
});

test('rejects non-contiguous scene and shot cue groups', () => {
  const plan = systemsPlan();
  plan.scenes[0].cue_ids = ['CUE-001', 'CUE-003'];
  plan.scenes[0].shots[0].cue_ids = ['CUE-001', 'CUE-003'];
  plan.scenes[1].cue_ids = ['CUE-002'];
  plan.scenes[1].shots[0].cue_ids = ['CUE-002'];
  const result = validateSystems(plan);
  assert.ok(result.errors.some(item => item.code === 'NONCONTIGUOUS_SCENE_CUES'));
  assert.ok(result.errors.some(item => item.code === 'NONCONTIGUOUS_SHOT_CUES'));
});

test('rejects missing shot coverage and duplicate shot IDs', () => {
  const missingCoverage = systemsPlan();
  missingCoverage.scenes[0].shots[0].cue_ids = ['CUE-001'];
  const result = validateSystems(missingCoverage);
  assert.ok(result.errors.some(item => item.code === 'SHOT_COVERAGE_GAP'));

  const duplicateShot = systemsPlan();
  duplicateShot.scenes[1].shots[0].shot_id = 'SH-001';
  const second = validateSystems(duplicateShot);
  assert.ok(second.errors.some(item => item.code === 'DUPLICATE_SHOT_ID'));
});

test('requires real-world SIKE Systems evidence and validates evidence references', () => {
  const missingEvidence = replaceShot(systemsPlan(), 'SH-001', shot => { shot.evidence_refs = []; });
  const result = validateSystems(missingEvidence);
  assert.ok(result.errors.some(item => item.code === 'EVIDENCE_REFERENCE_REQUIRED'));

  const unknownEvidence = replaceShot(systemsPlan(), 'SH-001', shot => { shot.evidence_refs = ['EV-UNKNOWN']; });
  const second = validateSystems(unknownEvidence);
  assert.ok(second.errors.some(item => item.code === 'UNKNOWN_EVIDENCE_REFERENCE'));
});

test('requires an explicit visible label for illustrative SIKE Systems visuals', () => {
  const plan = replaceShot(systemsPlan(), 'SH-002', shot => { shot.visual_label = ''; });
  const result = validateSystems(plan);
  assert.ok(result.errors.some(item => item.code === 'ILLUSTRATIVE_LABEL_REQUIRED'));
});

test('rejects non-illustrative AI footage in SIKE Systems documentary output', () => {
  const plan = replaceShot(systemsPlan(), 'SH-002', shot => {
    shot.is_illustrative = false;
    shot.visual_label = '';
  });
  const result = validateSystems(plan);
  assert.ok(result.errors.some(item => item.code === 'AI_VISUAL_MUST_BE_ILLUSTRATIVE'));
});

test('requires sourced or visibly hypothetical KANE DECODING data visuals', () => {
  const plan = {
    channel_id: 'kane-decoding',
    project_id: 'finance-001',
    scenes: [{
      scene_id: 'SC-001',
      title: 'Illustrating growth',
      cue_ids: ['CUE-001'],
      visual_purpose: 'EXPLAIN',
      viewer_takeaway: 'A hypothetical example shows how compounding works.',
      visual_concept: 'A flat 2D chart displays the example.',
      shots: [{
        shot_id: 'SH-001',
        cue_ids: ['CUE-001'],
        production_method: 'DATA_VISUALIZATION',
        visual_action: 'A line grows across a labelled timeline.',
        prompt: 'Create a clean flat 2D educational chart using vector shapes.',
        is_illustrative: false,
        visual_label: '',
        evidence_refs: [],
        data_refs: ['DATA-01'],
        continuity_refs: [],
        overlay_text: ['Example values'],
        is_hypothetical: false
      }]
    }]
  };
  const valid = validateSceneIntelligenceOutput({
    output: plan,
    channelId: 'kane-decoding',
    projectId: 'finance-001',
    cues: [cues[0]],
    dataReferences: [{ id: 'DATA-01' }]
  });
  assert.equal(valid.valid, true);

  const hypothetical = structuredClone(plan);
  hypothetical.scenes[0].shots[0].data_refs = [];
  hypothetical.scenes[0].shots[0].is_hypothetical = true;
  hypothetical.scenes[0].shots[0].overlay_text = ['Hypothetical example'];
  const hypoResult = validateSceneIntelligenceOutput({
    output: hypothetical,
    channelId: 'kane-decoding',
    projectId: 'finance-001',
    cues: [cues[0]]
  });
  assert.equal(hypoResult.valid, true);

  hypothetical.scenes[0].shots[0].overlay_text = ['Example'];
  const missingLabel = validateSceneIntelligenceOutput({
    output: hypothetical,
    channelId: 'kane-decoding',
    projectId: 'finance-001',
    cues: [cues[0]]
  });
  assert.ok(missingLabel.errors.some(item => item.code === 'HYPOTHETICAL_LABEL_REQUIRED'));
});

test('rejects unknown KANE DECODING data references', () => {
  const output = {
    channel_id: 'kane-decoding',
    project_id: 'finance-001',
    scenes: [{
      scene_id: 'SC-001',
      title: 'Chart',
      cue_ids: ['CUE-001'],
      visual_purpose: 'EXPLAIN',
      viewer_takeaway: 'A sourced chart explains the concept.',
      visual_concept: 'A labelled chart with approved values.',
      shots: [{
        shot_id: 'SH-001',
        cue_ids: ['CUE-001'],
        production_method: 'DATA_VISUALIZATION',
        visual_action: 'The chart reveals the sourced series.',
        prompt: 'Build a simple chart.',
        data_refs: ['DATA-UNKNOWN']
      }]
    }]
  };
  const result = validateSceneIntelligenceOutput({
    output,
    channelId: 'kane-decoding',
    projectId: 'finance-001',
    cues: [cues[0]],
    dataReferences: [{ id: 'DATA-01' }]
  });
  assert.ok(result.errors.some(item => item.code === 'UNKNOWN_DATA_REFERENCE'));
  assert.ok(result.errors.some(item => item.code === 'FINANCE_DATA_SOURCE_REQUIRED'));
});

test('requires approved Cinema canon mapping and continuity references', () => {
  const plan = {
    channel_id: 'sike-cinema',
    project_id: 'film-001',
    scenes: [{
      scene_id: 'SC-001',
      source_scene_ids: ['P03-SC-01'],
      title: 'The character enters',
      cue_ids: ['CUE-001'],
      visual_purpose: 'BUILD_TENSION',
      viewer_takeaway: 'The character enters a dangerous place.',
      visual_concept: 'A cinematic tracking shot follows the character.',
      shots: [{
        shot_id: 'SH-001',
        cue_ids: ['CUE-001'],
        production_method: 'CINEMATIC_AI_VIDEO',
        visual_action: 'The character walks through the doorway.',
        prompt: 'A cinematic tracking shot, matching the approved reference.',
        continuity_sensitive: true,
        continuity_refs: ['CONT-01']
      }]
    }]
  };
  const valid = validateSceneIntelligenceOutput({
    output: plan,
    channelId: 'sike-cinema',
    projectId: 'film-001',
    cues: [cues[0]],
    allowedCanonSceneIds: ['P03-SC-01'],
    continuityReferences: [{ id: 'CONT-01' }]
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.scenes[0].sourceSceneIds, ['P03-SC-01']);
  assert.equal(valid.scenes[0].shots[0].continuitySensitive, true);

  const missing = structuredClone(plan);
  missing.scenes[0].shots[0].continuity_refs = [];
  const missingResult = validateSceneIntelligenceOutput({
    output: missing,
    channelId: 'sike-cinema',
    projectId: 'film-001',
    cues: [cues[0]],
    allowedCanonSceneIds: ['P03-SC-01']
  });
  assert.ok(missingResult.errors.some(item => item.code === 'CONTINUITY_REFERENCE_REQUIRED'));

  const unknownCanon = structuredClone(plan);
  unknownCanon.scenes[0].source_scene_ids = ['NOT-IN-P03'];
  const canonResult = validateSceneIntelligenceOutput({
    output: unknownCanon,
    channelId: 'sike-cinema',
    projectId: 'film-001',
    cues: [cues[0]],
    allowedCanonSceneIds: ['P03-SC-01'],
    continuityReferences: [{ id: 'CONT-01' }]
  });
  assert.ok(canonResult.errors.some(item => item.code === 'UNKNOWN_CANON_SCENE'));
});

test('requires JSON object output and exact channel/project binding', () => {
  assert.throws(() => validateSystems('not JSON'), /not valid JSON/);
  const wrongChannel = systemsPlan();
  wrongChannel.channel_id = 'sike-cinema';
  const result = validateSystems(wrongChannel);
  assert.ok(result.errors.some(item => item.code === 'CHANNEL_MISMATCH'));
});


test('rejects duplicate cue use across shots and out-of-order shots', () => {
  const duplicate = systemsPlan();
  duplicate.scenes[0].shots[0].cue_ids = ['CUE-001'];
  duplicate.scenes[0].shots.push({
    ...structuredClone(duplicate.scenes[0].shots[0]),
    shot_id: 'SH-003',
    cue_ids: ['CUE-001', 'CUE-002']
  });
  const duplicateResult = validateSystems(duplicate);
  assert.ok(duplicateResult.errors.some(item => item.code === 'DUPLICATE_SHOT_CUE'));

  const reversed = systemsPlan();
  reversed.scenes[0].shots[0].cue_ids = ['CUE-002'];
  reversed.scenes[0].shots.push({
    ...structuredClone(reversed.scenes[0].shots[0]),
    shot_id: 'SH-003',
    cue_ids: ['CUE-001']
  });
  const reversedResult = validateSystems(reversed);
  assert.ok(reversedResult.errors.some(item => item.code === 'SHOT_ORDER'));
});

test('blocks Cinema plans when the approved screenplay scene allowlist is absent', () => {
  const plan = {
    channel_id: 'sike-cinema',
    project_id: 'film-001',
    scenes: [{
      scene_id: 'SC-001',
      source_scene_ids: ['P03-SC-01'],
      title: 'Continuity scene',
      cue_ids: ['CUE-001'],
      visual_purpose: 'ESTABLISH',
      viewer_takeaway: 'The setting is established.',
      visual_concept: 'A matching establishing frame.',
      shots: [{
        shot_id: 'SH-001',
        cue_ids: ['CUE-001'],
        production_method: 'AI_STILL',
        visual_action: 'A static establishing frame.',
        prompt: 'A cinematic establishing frame.',
        continuity_sensitive: true,
        continuity_refs: ['CONT-01']
      }]
    }]
  };
  const result = validateSceneIntelligenceOutput({
    output: plan,
    channelId: 'sike-cinema',
    projectId: 'film-001',
    cues: [cues[0]],
    continuityReferences: ['CONT-01']
  });
  assert.ok(result.errors.some(item => item.code === 'CANON_SCENE_ALLOWLIST_REQUIRED'));
});


test('rejects 2.5D and 3D directions for KANE DECODING', () => {
  const plan = {
    channel_id:'kane-decoding',
    project_id:'finance-002',
    scenes:[{
      scene_id:'SC-001',title:'Compound interest',cue_ids:['CUE-001'],
      visual_purpose:'EXPLAIN',viewer_takeaway:'A flat 2D example explains compounding.',
      visual_concept:'A clean flat vector chart.',
      shots:[{
        shot_id:'SH-001',cue_ids:['CUE-001'],production_method:'2_5D_GRAPHIC',
        visual_action:'A chart moves in depth.',prompt:'Build a 2.5D chart.',
        data_refs:['DATA-01'],overlay_text:['Example'],is_hypothetical:true
      }]
    }]
  };
  const result=validateSceneIntelligenceOutput({
    output:plan,channelId:'kane-decoding',projectId:'finance-002',
    cues:[cues[0]],dataReferences:[{id:'DATA-01'}]
  });
  assert.ok(result.errors.some(item=>item.code==='KANE_FLAT_2D_REQUIRED'));
});
