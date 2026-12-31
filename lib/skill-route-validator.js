'use strict';

const {
  VALID_CHANNELS,
  resolveSkillById
} = require('./skill-registry');

function makeIssue(code, message, details = {}) {
  return { code, message, ...details };
}

function normalizeExplicitRequirements(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean))];
}

function getRuntimeVersion(runtimeEnabledSkills, skillId) {
  if (runtimeEnabledSkills instanceof Map) return runtimeEnabledSkills.get(skillId) || null;
  if (!runtimeEnabledSkills || typeof runtimeEnabledSkills !== 'object') return null;
  return typeof runtimeEnabledSkills[skillId] === 'string' ? runtimeEnabledSkills[skillId] : null;
}

function validateSkillRoute({
  registry,
  channel,
  nodes,
  runtimeEnabledSkills = {},
  allowDraft = true
} = {}) {
  const errors = [];
  const validatedNodes = [];

  if (!registry?.ok) {
    return {
      status: 'BLOCKED',
      channel: channel || null,
      nodes: [],
      errors: [makeIssue('REGISTRY_NOT_VALID', 'Skill routing is blocked because the native registry has not passed validation.')],
      canPrepareDraft: false,
      runtimeExecutable: false
    };
  }

  if (!VALID_CHANNELS.has(channel)) {
    errors.push(makeIssue('CHANNEL_REQUIRED', 'A verified channel is required before a skill route can be validated.'));
  }
  if (!Array.isArray(nodes) || nodes.length === 0) {
    errors.push(makeIssue('ROUTE_NODES_REQUIRED', 'A route must contain at least one ordered skill node.'));
  }
  if (errors.length) {
    return { status: 'BLOCKED', channel: channel || null, nodes: [], errors, canPrepareDraft: false, runtimeExecutable: false };
  }

  const seen = new Set();
  const lifecycleStates = [];
  for (let index = 0; index < nodes.length; index++) {
    const proposed = nodes[index];
    const skillId = typeof proposed === 'string'
      ? proposed
      : proposed && typeof proposed === 'object'
        ? (proposed.skillId || proposed.skill_id)
        : null;

    if (typeof skillId !== 'string' || !skillId.trim()) {
      errors.push(makeIssue('ROUTE_SKILL_ID_INVALID', 'Each route node must identify a skill by skillId.', { sequence: index + 1 }));
      continue;
    }
    if (seen.has(skillId)) {
      errors.push(makeIssue('DUPLICATE_ROUTE_SKILL', 'A skill may appear only once in a route.', { skillId, sequence: index + 1 }));
      continue;
    }
    seen.add(skillId);

    const skill = resolveSkillById(registry, skillId);
    if (!skill) {
      errors.push(makeIssue('SKILL_NOT_REGISTERED', 'Route references a skill that is not in the validated native registry.', {
        skillId, sequence: index + 1
      }));
      continue;
    }

    if (skill.scope !== 'shared' && skill.channel !== channel) {
      errors.push(makeIssue('CHANNEL_SCOPE_VIOLATION', 'A route cannot use a skill from another creator channel.', {
        skillId, routeChannel: channel, skillChannel: skill.channel
      }));
    }

    const requirements = [
      ...(Array.isArray(skill.requires) ? skill.requires : []),
      ...normalizeExplicitRequirements(typeof proposed === 'object' && proposed ? (proposed.requires || proposed.dependencies) : [])
    ];
    for (const dependencyId of [...new Set(requirements)]) {
      if (!seen.has(dependencyId) || dependencyId === skillId) {
        errors.push(makeIssue('DEPENDENCY_ORDER_INVALID', 'Every declared dependency must appear earlier in the route.', {
          skillId, dependencyId, sequence: index + 1
        }));
      }
    }

    let executionMode;
    if (skill.status === 'DRAFT') {
      executionMode = 'DRAFT_REVIEW';
      lifecycleStates.push('DRAFT');
      if (allowDraft !== true) {
        errors.push(makeIssue('DRAFT_SKILL_NOT_ALLOWED', 'This route does not allow draft-only skills.', { skillId }));
      }
    } else if (skill.status === 'TESTED') {
      executionMode = 'TESTED_SUPERVISED';
      lifecycleStates.push('TESTED');
    } else if (skill.status === 'APPROVED') {
      executionMode = 'APPROVED_SUPERVISED';
      lifecycleStates.push('APPROVED');
    } else if (skill.status === 'ENABLED') {
      executionMode = 'ENABLED_RUNTIME';
      lifecycleStates.push('ENABLED');
      const deployedVersion = getRuntimeVersion(runtimeEnabledSkills, skillId);
      if (deployedVersion !== skill.version) {
        errors.push(makeIssue('RUNTIME_VERSION_UNVERIFIED', 'The deployed runtime must confirm the exact enabled skill version.', {
          skillId, registryVersion: skill.version, deployedVersion
        }));
      }
    } else {
      executionMode = 'BLOCKED';
      errors.push(makeIssue('SKILL_LIFECYCLE_BLOCKED', 'Deprecated or unsupported lifecycle states cannot be routed.', {
        skillId, lifecycleStatus: skill.status
      }));
    }

    validatedNodes.push({
      sequence: index + 1,
      skillId: skill.skillId,
      path: skill.path,
      scope: skill.scope,
      channel: skill.channel,
      version: skill.version,
      lifecycleStatus: skill.status,
      requires: [...new Set(requirements)],
      executionMode
    });
  }

  let status = 'BLOCKED';
  if (errors.length === 0) {
    if (lifecycleStates.every(state => state === 'ENABLED')) {
      status = 'ENABLED_ROUTE';
    } else if (lifecycleStates.includes('DRAFT')) {
      status = 'DRAFT_ROUTE';
    } else {
      status = 'READY_FOR_DRAFT';
    }
  }

  return {
    status,
    channel,
    nodes: validatedNodes,
    errors,
    canPrepareDraft: errors.length === 0,
    runtimeExecutable: status === 'ENABLED_ROUTE'
  };
}

module.exports = { validateSkillRoute };
