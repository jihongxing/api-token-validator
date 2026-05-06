/**
 * 报告生成器
 */

class Reporter {
  constructor() {
    this.format = 'json'; // 默认格式
  }

  generate(results) {
    const report = {
      summary: this.generateSummary(results),
      details: this.generateDetails(results),
      rawData: results.rawData || {},
      metadata: {
        version: '0.1.0',
        generatedAt: new Date().toISOString()
      }
    };

    return report;
  }

  generateSummary(results) {
    return {
      overallScore: results.overallScore,
      grade: results.grade,
      baseUrl: results.config.baseUrl,
      model: results.config.model,
      provider: results.config.provider,
      testTime: results.config.testTime,
      redFlags: results.redFlags || [],
      recommendations: results.recommendations || []
    };
  }

  generateDetails(results) {
    const details = {};

    for (const [name, dimension] of Object.entries(results.dimensions)) {
      details[name] = {
        score: dimension.score,
        maxScore: dimension.maxScore,
        percentage: Math.round((dimension.score / dimension.maxScore) * 100),
        issues: dimension.issues || [],
        redFlags: dimension.redFlags || [],
        passed: dimension.score >= dimension.maxScore * 0.7
      };

      // 添加 billing 维度的详细数据
      if (name === 'billing' && results.rawData?.billing?.tokenCounting) {
        const tokenCheck = results.rawData.billing.tokenCounting;
        const tokenData = tokenCheck.data || tokenCheck;
        if (tokenData.expected && tokenData.actual) {
          details[name].tokenDeviation = {
            expected: tokenData.expected,
            actual: tokenData.actual,
            difference: tokenData.actual - tokenData.expected,
            deviationPercent: Math.round(tokenData.deviation * 100 * 10) / 10,
            verdict: tokenData.deviation > 0.15 ? '疑似虚报' : tokenData.deviation > 0.10 ? '偏差较大' : '正常'
          };
        }
      }

      const serviceProfile = this.extractServiceProfile(name, results.rawData?.[name]);
      if (serviceProfile) {
        details[name].serviceProfile = serviceProfile;
      }

      if (name === 'authenticity') {
        details[name].authenticitySummary = this.buildAuthenticitySummary(results.rawData?.authenticity, details[name]);
      }

      if (name === 'billing') {
        details[name].billingSummary = this.buildBillingSummary(results.rawData?.billing, details[name]);
      }

      if (name === 'performance') {
        details[name].performanceSummary = this.buildPerformanceSummary(results.rawData?.performance, details[name]);
      }

      if (name === 'features') {
        details[name].featuresSummary = this.buildFeaturesSummary(results.rawData?.features, details[name]);
      }

      if (name === 'security') {
        details[name].securitySummary = this.buildSecuritySummary(results.rawData?.security, details[name]);
      }
    }

    return details;
  }

  extractServiceProfile(name, rawData) {
    if (!rawData) {
      return null;
    }

    if (rawData.serviceProfile) {
      return rawData.serviceProfile;
    }

    if (name === 'billing') {
      return rawData.tokenCounting?.serviceProfile ||
        rawData.tokenCounting?.data?.serviceProfile ||
        rawData.consistency?.serviceProfile ||
        rawData.consistency?.data?.serviceProfile ||
        null;
    }

    if (name === 'authenticity') {
      return rawData.headers?.serviceProfile || rawData.format?.serviceProfile || null;
    }

    return null;
  }

  buildBillingSummary(rawData, detail) {
    const tokenCounting = rawData?.tokenCounting || {};
    const consistency = rawData?.consistency || {};
    const serviceProfile =
      tokenCounting?.data?.serviceProfile ||
      tokenCounting?.serviceProfile ||
      consistency?.data?.serviceProfile ||
      consistency?.serviceProfile ||
      null;

    const findings = [
      this.describeTokenCounting(tokenCounting, serviceProfile),
      this.describeBillingConsistency(consistency, serviceProfile),
      this.describeBillingScaling(tokenCounting, serviceProfile)
    ];
    const signals = findings.map((item) => item.label);
    const severity = this.inferBillingSeverity(signals, detail, serviceProfile);
    const verdict = this.inferBillingVerdict(signals, serviceProfile, severity);

    return {
      serviceProfile,
      verdict,
      severity,
      signals,
      findings
    };
  }

  buildPerformanceSummary(rawData, detail) {
    const latency = rawData?.latency || {};
    const stability = rawData?.stability || {};
    const cache = rawData?.cache || {};

    const findings = [
      this.describeLatency(latency),
      this.describeStability(stability),
      this.describeCacheBehavior(cache)
    ];
    const signals = findings.map((item) => item.label);
    const severity = this.inferPerformanceSeverity(signals, detail);
    const verdict = this.inferPerformanceVerdict(signals, severity);

    return {
      verdict,
      severity,
      signals,
      findings
    };
  }

  buildFeaturesSummary(rawData, detail) {
    const featureChecks = rawData?.featureChecks || rawData?.features || [];
    const mapping = rawData?.mapping || {};

    const findings = [
      this.describeFeatureCoverage(featureChecks),
      this.describeFeatureMapping(mapping, detail)
    ];
    const signals = findings.map((item) => item.label);
    const severity = this.inferFeaturesSeverity(signals, detail);
    const verdict = this.inferFeaturesVerdict(signals, severity);

    return {
      verdict,
      severity,
      signals,
      findings
    };
  }

  buildSecuritySummary(rawData, detail) {
    const headerSecurity = rawData?.headerSecurity || {};
    const privacy = rawData?.privacy || {};

    const findings = [
      this.describeHeaderSecurity(headerSecurity),
      this.describePrivacy(privacy)
    ];
    const signals = findings.map((item) => item.label);
    const severity = this.inferSecuritySeverity(signals, detail);
    const verdict = this.inferSecurityVerdict(signals, severity);

    return {
      verdict,
      severity,
      signals,
      findings
    };
  }

  buildAuthenticitySummary(rawData, detail) {
    const format = rawData?.format || {};
    const behavior = rawData?.behavior || {};
    const capability = rawData?.capability || {};
    const serviceProfile = format.serviceProfile || rawData?.headers?.serviceProfile || null;
    const modelEcho = format.modelEcho || {};
    const usageTransparency = format.usageTransparency || {};
    const consistency = format.consistency || {};

    const capabilityHeadline = this.buildCapabilityHeadline(capability);
    const findings = [
      this.describeModelEcho(modelEcho, serviceProfile),
      this.describeUsageTransparency(usageTransparency, serviceProfile),
      this.describeResponseConsistency(consistency, serviceProfile),
      this.describeBehaviorDiscipline(behavior)
    ];
    const signals = findings.map((item) => item.label).concat(capabilityHeadline.label);
    const severity = this.inferAuthenticitySeverity(signals, detail, serviceProfile);
    const verdict = this.inferAuthenticityVerdict(signals, serviceProfile, severity);

    return {
      serviceProfile,
      verdict,
      severity,
      signals,
      findings,
      capabilityHeadline
    };
  }

  describeModelEcho(modelEcho, serviceProfile) {
    const data = modelEcho?.data || modelEcho || {};

    if (!data.returnedModel) {
      return {
        label: serviceProfile?.mode === 'official' ? '模型回传缺失' : '模型回传未明确',
        evidence: '响应中没有稳定可用的 model 标识。'
      };
    }

    if (data.returnedModel === data.requestedModel) {
      return {
        label: '模型回传一致',
        evidence: `请求 ${data.requestedModel}，响应回传 ${data.returnedModel}。`
      };
    }

    if (data.returnedFamily && data.requestedFamily && data.returnedFamily === data.requestedFamily) {
      return {
        label: '模型回传近似一致',
        evidence: `请求 ${data.requestedModel}，响应回传 ${data.returnedModel}，但仍属于 ${data.requestedFamily} 家族。`
      };
    }

    return {
      label: '模型回传不一致',
      evidence: `请求 ${data.requestedModel || '未知模型'}，响应回传 ${data.returnedModel}。`
    };
  }

  describeUsageTransparency(usageTransparency, serviceProfile) {
    const issues = usageTransparency?.issues || [];
    const redFlags = usageTransparency?.redFlags || [];
    const usage = usageTransparency?.data?.usage || usageTransparency?.usage || {};

    if (!usage || Object.keys(usage).length === 0) {
      return {
        label: serviceProfile?.mode === 'official' ? 'usage 缺失' : 'usage 不透明',
        evidence: '响应没有返回可验证的 usage 统计字段。'
      };
    }

    if (typeof usage.promptTokenCount === 'number' || typeof usage.candidatesTokenCount === 'number') {
      if (redFlags.includes('usage 统计前后不一致') || issues.some((item) => item.includes('总数不一致'))) {
        return {
          label: 'usage 总数不闭合',
          evidence: `promptTokenCount=${usage.promptTokenCount}, candidatesTokenCount=${usage.candidatesTokenCount}, totalTokenCount=${usage.totalTokenCount}。`
        };
      }

      if (issues.some((item) => item.includes('缺少')) || redFlags.length > 0) {
        return {
          label: 'usage 透明度不足',
          evidence: issues[0] || 'usageMetadata 字段不完整。'
        };
      }

      return {
        label: 'usage 透明',
        evidence: `promptTokenCount=${usage.promptTokenCount}, candidatesTokenCount=${usage.candidatesTokenCount}, totalTokenCount=${usage.totalTokenCount}。`
      };
    }

    if (redFlags.includes('usage 统计前后不一致') || issues.some((item) => item.includes('总数不一致'))) {
      return {
        label: 'usage 总数不闭合',
        evidence: `prompt_tokens=${usage.prompt_tokens}, completion_tokens=${usage.completion_tokens}, total_tokens=${usage.total_tokens}。`
      };
    }

    if (issues.some((item) => item.includes('缺少')) || redFlags.length > 0) {
      return {
        label: 'usage 透明度不足',
        evidence: issues[0] || 'usage 字段不完整。'
      };
    }

    if (typeof usage.total_tokens === 'number') {
      return {
        label: 'usage 透明',
        evidence: `prompt_tokens=${usage.prompt_tokens}, completion_tokens=${usage.completion_tokens}, total_tokens=${usage.total_tokens}。`
      };
    }

    return {
      label: 'usage 透明',
      evidence: `input_tokens=${usage.input_tokens}, output_tokens=${usage.output_tokens}。`
    };
  }

  describeResponseConsistency(consistency, serviceProfile) {
    const issues = consistency?.issues || [];
    const redFlags = consistency?.redFlags || [];
    const score = Number(consistency?.score || 0);

    if (redFlags.some((flag) => flag.includes('伪兼容'))) {
      return {
        label: '响应结构疑似伪兼容',
        evidence: redFlags.find((flag) => flag.includes('伪兼容')) || issues[0] || '响应结构核心字段异常。'
      };
    }

    if (issues.some((item) => item.includes('candidates[0].content.parts[0] 结构异常'))) {
      return {
        label: serviceProfile?.mode === 'compatible' ? '响应结构半兼容' : '响应结构异常',
        evidence: issues[0] || redFlags[0] || '响应结构核心字段异常。'
      };
    }

    if (score >= 3.5) {
      return {
        label: '响应结构完整',
        evidence: '关键字段存在且主结构自洽。'
      };
    }

    if (score >= 2) {
      return {
        label: serviceProfile?.mode === 'compatible' ? '响应结构半兼容' : '响应结构基本一致',
        evidence: issues[0] || '主结构可识别，但仍有字段缺口。'
      };
    }

    if (issues.some((item) => item.includes('缺少 id') || item.includes('content 结构异常'))) {
      return {
        label: '响应结构半兼容',
        evidence: issues[0]
      };
    }

    return {
      label: '响应结构不稳定',
      evidence: issues[0] || '响应结构缺少稳定的一致性信号。'
    };
  }

  describeBehaviorDiscipline(behavior) {
    const data = behavior?.data || behavior || {};
    const issues = behavior?.issues || [];
    const redFlags = behavior?.redFlags || [];
    const expectedExact = data.expectedExact;
    const actual = data.response;
    const nonce = data.nonce;
    const nonceResponse = data.nonceResponse;

    if (!actual && !nonceResponse) {
      return {
        label: '行为测试数据缺失',
        evidence: '本轮没有形成可核对的行为约束样本。'
      };
    }

    if (redFlags.length > 0 || issues.some((item) => item.includes('未被正确回显'))) {
      return {
        label: '行为约束不可靠',
        evidence: nonce ? `要求原样回显 ${nonce}，实际返回 ${nonceResponse || '空响应'}。` : issues[0]
      };
    }

    if (issues.some((item) => item.includes('未按要求精确输出')) || issues.some((item) => item.includes('不精确'))) {
      return {
        label: '行为约束部分偏离',
        evidence: expectedExact ? `要求精确输出 ${expectedExact}，实际返回 ${actual || '空响应'}。` : issues[0]
      };
    }

    return {
      label: '行为约束正常',
      evidence: expectedExact ? `精确输出 ${expectedExact}，随机口令 ${nonce} 也被原样回显。` : '基础行为约束与随机口令回显均正常。'
    };
  }

  describeCapabilityBenchmark(capability) {
    const data = capability?.data || capability || {};
    const issues = capability?.issues || [];
    const redFlags = capability?.redFlags || [];
    const family = data.family || 'unknown';
    const total = Number(data.total || 0);
    const passed = Number(data.passed || 0);
    const threshold = typeof data.threshold === 'number' ? Math.round(data.threshold * 100) : null;
    const failedProbe = Array.isArray(data.probes) ? data.probes.find((probe) => !probe.passed) : null;

    if (!total) {
      return {
        label: '能力基准未覆盖',
        evidence: '本轮没有形成可核对的能力真伪样本。'
      };
    }

    if (redFlags.length > 0 || issues.some((item) => item.includes('严重低于'))) {
      return {
        label: '能力基准低于声明档位',
        evidence: `声明 ${family} 家族，${total} 个能力探针仅通过 ${passed} 个，预期阈值 ${threshold}%。${failedProbe ? ` 未通过 ${failedProbe.id}。` : ''}`
      };
    }

    if (issues.some((item) => item.includes('明显低于')) || issues.some((item) => item.includes('略低于'))) {
      return {
        label: '能力基准略低于预期',
        evidence: `声明 ${family} 家族，${total} 个能力探针通过 ${passed} 个，预期阈值 ${threshold}%。${failedProbe ? ` 未通过 ${failedProbe.id}。` : ''}`
      };
    }

    return {
      label: '能力基准与声明相符',
      evidence: `声明 ${family} 家族，${total} 个能力探针通过 ${passed} 个，达到 ${threshold}% 阈值。`
    };
  }

  buildCapabilityHeadline(capability) {
    const finding = this.describeCapabilityBenchmark(capability);
    return {
      title: '能力档位真实性',
      label: finding.label,
      evidence: finding.evidence
    };
  }

  inferAuthenticitySeverity(signals, detail, serviceProfile) {
    if (signals.some((item) => item.includes('伪兼容'))) {
      return 'high';
    }

    const negativeSignals = signals.filter((item) =>
      item.includes('不一致') ||
      item.includes('不闭合') ||
      item.includes('不透明') ||
      item.includes('未明确') ||
      item.includes('半兼容') ||
      item.includes('伪兼容') ||
      item.includes('不稳定') ||
      item.includes('不可靠') ||
      item.includes('偏离') ||
      item.includes('低于') ||
      item.includes('异常') ||
      item.includes('缺失')
    ).length;

    if (serviceProfile?.mode === 'official' && negativeSignals > 0) {
      return 'high';
    }

    if (negativeSignals >= 2) {
      return 'high';
    }

    if (negativeSignals === 1) {
      return 'medium';
    }

    return detail?.passed ? 'low' : 'medium';
  }

  inferAuthenticityVerdict(signals, serviceProfile, severity) {
    if (serviceProfile?.mode === 'official') {
      if (severity === 'low') {
        return '官方直连特征明显';
      }

      return '官方直连，但细节存在异常';
    }

    const summary = signals.join('，');
    if (
      summary.includes('不一致') ||
      summary.includes('不闭合') ||
      summary.includes('半兼容') ||
      summary.includes('伪兼容') ||
      summary.includes('不稳定') ||
      summary.includes('未明确') ||
      summary.includes('不可靠') ||
      summary.includes('低于')
    ) {
      return '兼容网关，但细节有糊弄痕迹';
    }

    if (serviceProfile?.mode === 'compatible') {
      return '兼容网关，整体表现正常';
    }

    return '服务类型未明确，结论需谨慎';
  }

  describeTokenCounting(tokenCounting, serviceProfile) {
    const data = tokenCounting?.data || tokenCounting || {};
    const issues = tokenCounting?.issues || [];
    const redFlags = tokenCounting?.redFlags || [];
    const expected = Number(data.expected || 0);
    const actual = Number(data.actual || data.usage?.inputTokens || 0);
    const deviation = typeof data.deviation === 'number'
      ? data.deviation
      : expected > 0 ? Math.abs(actual - expected) / expected : null;
    const tolerance = typeof data.tolerance === 'number' ? data.tolerance : null;

    if (!actual) {
      return {
        label: serviceProfile?.mode === 'official' ? 'token 计数缺失' : 'token 计数不透明',
        evidence: '响应没有返回可核对的 input token 统计。'
      };
    }

    if (redFlags.includes('疑似虚报 token 消耗') || issues.some((item) => item.includes('严重偏差'))) {
      return {
        label: 'token 计数疑似虚高',
        evidence: this.formatTokenCountingEvidence(expected, actual, deviation, tolerance)
      };
    }

    if (issues.some((item) => item.includes('偏差较大'))) {
      return {
        label: 'token 计数偏高',
        evidence: this.formatTokenCountingEvidence(expected, actual, deviation, tolerance)
      };
    }

    if (issues.some((item) => item.includes('偏差'))) {
      return {
        label: actual >= expected ? 'token 计数轻微偏高' : 'token 计数轻微偏低',
        evidence: this.formatTokenCountingEvidence(expected, actual, deviation, tolerance)
      };
    }

    return {
      label: 'token 计数基本吻合',
      evidence: this.formatTokenCountingEvidence(expected, actual, deviation, tolerance)
    };
  }

  describeBillingConsistency(consistency, serviceProfile) {
    const data = consistency?.data || consistency || {};
    const issues = consistency?.issues || [];
    const usages = Array.isArray(data.usages) ? data.usages : [];
    const inputTokens = usages
      .map((usage) => usage?.inputTokens)
      .filter((value) => typeof value === 'number' && value > 0);

    if (inputTokens.length === 0) {
      return {
        label: serviceProfile?.mode === 'official' ? '多次计费缺少统计' : '多次计费不透明',
        evidence: '重复请求没有返回稳定可比的 input token 统计。'
      };
    }

    const maxDiff = Math.max(...inputTokens) - Math.min(...inputTokens);
    const avgTokens = inputTokens.reduce((sum, value) => sum + value, 0) / inputTokens.length;
    const diffPercent = avgTokens > 0 ? maxDiff / avgTokens : 0;
    const evidence = `${inputTokens.length} 次请求 input_tokens=${inputTokens.join(' / ')}，最大偏差 ${Math.round(diffPercent * 100)}%。`;

    if (issues.some((item) => item.includes('不一致'))) {
      return {
        label: '多次计费不一致',
        evidence
      };
    }

    if (issues.some((item) => item.includes('缺少可用 token 统计'))) {
      return {
        label: '多次计费统计不完整',
        evidence: issues[0]
      };
    }

    if (diffPercent > (serviceProfile?.mode === 'official' ? 0.05 : 0.1)) {
      return {
        label: '多次计费轻微波动',
        evidence
      };
    }

    return {
      label: '多次计费一致',
      evidence
    };
  }

  describeBillingScaling(tokenCounting, serviceProfile) {
    const scaling = tokenCounting?.data?.scaling || tokenCounting?.scaling || {};
    const issues = tokenCounting?.issues || [];
    const samples = Array.isArray(scaling.samples) ? scaling.samples : [];

    if (samples.length < 2) {
      return {
        label: serviceProfile?.mode === 'official' ? '计费增量样本不足' : '计费增量未核实',
        evidence: '本轮没有足够的不同长度 prompt 样本来验证计费线性。'
      };
    }

    const evidence = `${samples.map((sample) => `${sample.name}: 预估 ${sample.expected}, 实报 ${sample.actual}`).join('；')}，增量预估 ${scaling.expectedDelta}，实报 ${scaling.actualDelta}。`;

    if (issues.some((item) => item.includes('增量计费异常'))) {
      return {
        label: '计费增量异常',
        evidence
      };
    }

    if (issues.some((item) => item.includes('增量计费偏差')) || issues.some((item) => item.includes('不够线性'))) {
      return {
        label: '计费增量偏移',
        evidence
      };
    }

    return {
      label: '计费增量线性正常',
      evidence
    };
  }

  inferBillingSeverity(signals, detail, serviceProfile) {
    if (signals.some((item) => item.includes('疑似虚高') || item.includes('不一致') || item.includes('增量异常'))) {
      return 'high';
    }

    const negativeSignals = signals.filter((item) =>
      item.includes('偏高') ||
      item.includes('偏低') ||
      item.includes('偏移') ||
      item.includes('缺失') ||
      item.includes('不透明') ||
      item.includes('不完整') ||
      item.includes('波动')
    ).length;

    if (serviceProfile?.mode === 'official' && negativeSignals > 0) {
      return 'high';
    }

    if (negativeSignals >= 2) {
      return 'high';
    }

    if (negativeSignals === 1) {
      return 'medium';
    }

    return detail?.passed ? 'low' : 'medium';
  }

  inferBillingVerdict(signals, serviceProfile, severity) {
    if (serviceProfile?.mode === 'official') {
      if (severity === 'low') {
        return '计费表现与官方口径一致';
      }

      return '计费存在异常，建议复核';
    }

    const summary = signals.join('，');
    if (
      summary.includes('疑似虚高') ||
      summary.includes('不一致') ||
      summary.includes('增量异常') ||
      summary.includes('偏高') ||
      summary.includes('缺失') ||
      summary.includes('不透明') ||
      summary.includes('不完整')
    ) {
      return '兼容网关计费可疑';
    }

    if (serviceProfile?.mode === 'compatible') {
      return '兼容网关计费基本自洽';
    }

    return '计费证据不足，结论需谨慎';
  }

  describeLatency(latency) {
    const data = latency?.data || latency || {};
    const issues = latency?.issues || [];
    const redFlags = latency?.redFlags || [];
    const p50 = Number(data.p50 || 0);
    const p95 = Number(data.p95 || 0);
    const avg = Number(data.avg || 0);
    const expectedP50 = Number(data.benchmark?.p50 || 0);

    if (!p50) {
      return {
        label: '延迟数据缺失',
        evidence: '本轮测试没有拿到可用的延迟统计。'
      };
    }

    if (redFlags.length > 0 || issues.some((item) => item.includes('异常快'))) {
      return {
        label: '延迟异常偏快',
        evidence: this.formatLatencyEvidence(p50, p95, avg, expectedP50)
      };
    }

    if (issues.some((item) => item.includes('偏差过大'))) {
      return {
        label: '延迟明显偏离基准',
        evidence: this.formatLatencyEvidence(p50, p95, avg, expectedP50)
      };
    }

    if (issues.some((item) => item.includes('延迟较高'))) {
      return {
        label: '延迟偏高',
        evidence: this.formatLatencyEvidence(p50, p95, avg, expectedP50)
      };
    }

    if (issues.some((item) => item.includes('宽松基准映射'))) {
      const mapping = data.mapping;
      return {
        label: '延迟基本达标',
        evidence: `${this.formatLatencyEvidence(p50, p95, avg, expectedP50)} 当前基准映射为 ${mapping?.family || 'unknown'} (${mapping?.matchType || 'unknown'})。`
      };
    }

    return {
      label: '延迟基本达标',
      evidence: this.formatLatencyEvidence(p50, p95, avg, expectedP50)
    };
  }

  describeStability(stability) {
    const data = stability?.data || stability || {};
    const issues = stability?.issues || [];
    const total = Number(data.total || 0);
    const success = Number(data.success || 0);
    const fail = Number(data.fail || 0);
    const successRate = typeof data.successRate === 'number'
      ? data.successRate
      : total > 0 ? (success / total) * 100 : 0;
    const evidence = `${success}/${total} 请求成功，${fail}/${total} 请求失败，成功率 ${Math.round(successRate)}%。`;

    if (!total) {
      return {
        label: '稳定性数据缺失',
        evidence: '本轮测试没有形成可核对的稳定性样本。'
      };
    }

    if (issues.some((item) => item.includes('无法完成一致性测试'))) {
      return {
        label: '稳定性样本不足',
        evidence: issues[0]
      };
    }

    if (successRate < 90) {
      return {
        label: '稳定性较差',
        evidence
      };
    }

    if (fail > 0) {
      return {
        label: '稳定性轻微波动',
        evidence
      };
    }

    return {
      label: '稳定性稳定',
      evidence
    };
  }

  describeCacheBehavior(cache) {
    const data = cache?.data || cache || {};
    const issues = cache?.issues || [];
    const redFlags = cache?.redFlags || [];
    const repeatedAvg = Number(data.repeatedAvg || 0);
    const uniqueAvg = Number(data.uniqueAvg || 0);
    const repeatedOutputVariants = Number(data.repeatedOutputVariants || 0);

    if (!repeatedAvg || !uniqueAvg) {
      return {
        label: '缓存识别样本不足',
        evidence: '本轮没有足够的重复 prompt 与带 nonce prompt 样本。'
      };
    }

    const evidence = `重复 prompt 平均 ${Math.round(repeatedAvg)}ms，带 nonce prompt 平均 ${Math.round(uniqueAvg)}ms，重复输出变体 ${repeatedOutputVariants}。`;

    if (redFlags.length > 0) {
      return {
        label: '缓存命中概率较高',
        evidence
      };
    }

    if (issues.length > 0) {
      return {
        label: '缓存迹象轻微可见',
        evidence
      };
    }

    return {
      label: '未见明显缓存迹象',
      evidence
    };
  }

  inferPerformanceSeverity(signals, detail) {
    if (signals.some((item) => item.includes('异常偏快') || item.includes('较差') || item.includes('概率较高'))) {
      return 'high';
    }

    const negativeSignals = signals.filter((item) =>
      item.includes('偏离') ||
      item.includes('偏高') ||
      item.includes('波动') ||
      item.includes('缓存') ||
      item.includes('缺失') ||
      item.includes('不足')
    ).length;

    if (negativeSignals >= 2) {
      return 'high';
    }

    if (negativeSignals === 1) {
      return 'medium';
    }

    return detail?.passed ? 'low' : 'medium';
  }

  inferPerformanceVerdict(signals, severity) {
    const summary = signals.join('，');

    if (summary.includes('异常偏快')) {
      return '性能特征异常，疑似存在缓存或非真实推理路径';
    }

    if (summary.includes('缓存命中概率较高')) {
      return '性能路径可疑，重复请求疑似命中缓存';
    }

    if (severity === 'high') {
      return '性能表现异常，建议复核';
    }

    if (severity === 'medium') {
      return '性能基本可用，但存在波动';
    }

    return '性能表现基本稳定';
  }

  describeFeatureCoverage(featureChecks) {
    const checks = Array.isArray(featureChecks) ? featureChecks : [];

    if (checks.length === 0) {
      return {
        label: '功能验证缺少样本',
        evidence: '本轮没有形成可核对的功能测试结果。'
      };
    }

    const statusList = checks.map((check) => {
      const status = check.skipped ? '未验证' : check.passed ? '通过' : '失败';
      return `${check.name}=${status}`;
    });
    const passedCount = checks.filter((check) => check.passed && !check.skipped).length;
    const failedCount = checks.filter((check) => !check.passed && !check.skipped).length;
    const skippedCount = checks.filter((check) => check.skipped).length;
    const evidence = `${statusList.join('，')}。`;

    if (failedCount >= 2) {
      return {
        label: '功能支持明显缺失',
        evidence
      };
    }

    if (failedCount > 0) {
      return {
        label: '功能支持部分缺失',
        evidence
      };
    }

    if (skippedCount > 0) {
      return {
        label: '功能验证未完成',
        evidence
      };
    }

    if (passedCount === checks.length) {
      return {
        label: '功能支持完整',
        evidence
      };
    }

    return {
      label: '功能支持基本可用',
      evidence
    };
  }

  describeFeatureMapping(mapping, detail) {
    const family = mapping?.family || 'unknown';
    const matchType = mapping?.matchType || 'unknown';
    const confidence = typeof mapping?.confidence === 'number'
      ? Math.round(mapping.confidence * 100)
      : null;

    if (!mapping || Object.keys(mapping).length === 0) {
      return {
        label: '功能基准未映射',
        evidence: '本轮功能测试没有可用的模型基准映射。'
      };
    }

    if (detail?.issues?.some((item) => item.includes('宽松基准映射'))) {
      return {
        label: '功能基准映射宽松',
        evidence: `当前按 ${family} (${matchType}) 基准验证，映射置信度 ${confidence}%。`
      };
    }

    return {
      label: '功能基准映射明确',
      evidence: `当前按 ${family} (${matchType}) 基准验证，映射置信度 ${confidence}%。`
    };
  }

  describeHeaderSecurity(headerSecurity) {
    const data = headerSecurity?.data || headerSecurity || {};
    const issues = headerSecurity?.issues || [];
    const leakedHeaders = Array.isArray(data.leakedHeaders) ? data.leakedHeaders : [];
    const securityHeaders = Array.isArray(data.securityHeaders) ? data.securityHeaders : [];
    const riskyHeaders = Array.isArray(data.riskyHeaders) ? data.riskyHeaders : [];

    if (!data.headers && leakedHeaders.length === 0 && securityHeaders.length === 0) {
      return {
        label: '响应头安全数据缺失',
        evidence: '本轮没有拿到可核对的响应头安全样本。'
      };
    }

    if (leakedHeaders.length > 0) {
      const sample = leakedHeaders[0];
      return {
        label: '响应头暴露服务信息',
        evidence: `检测到 ${sample.header}=${sample.value}。`
      };
    }

    if (issues.some((item) => item.includes('泄露服务器信息'))) {
      return {
        label: '响应头暴露服务信息',
        evidence: issues[0].replace('响应头泄露服务器信息: ', '') + '。'
      };
    }

    if (issues.some((item) => item.includes('宽松 CORS'))) {
      return {
        label: '响应头存在宽松 CORS',
        evidence: '检测到 access-control-allow-origin=*。'
      };
    }

    if (issues.some((item) => item.includes('set-cookie'))) {
      return {
        label: 'API 响应携带 Cookie',
        evidence: '检测到 API 响应头包含 set-cookie。'
      };
    }

    if (securityHeaders.length < 2) {
      return {
        label: '安全响应头偏少',
        evidence: `仅检测到 ${securityHeaders.length}/3 个常见安全响应头，额外风险头 ${riskyHeaders.length} 个。`
      };
    }

    return {
      label: '响应头安全基本正常',
      evidence: `检测到 ${securityHeaders.length}/3 个常见安全响应头，未见明显服务信息泄露。`
    };
  }

  describePrivacy(privacy) {
    const data = privacy?.data || privacy || {};
    const issues = privacy?.issues || [];
    const redFlags = privacy?.redFlags || [];
    const echoedSensitiveFields = Array.isArray(data.echoedSensitiveFields) ? data.echoedSensitiveFields : [];
    const duration = Number(data.duration || 0);

    if (!data.response && !data.headers && duration === 0 && issues.length === 0 && redFlags.length === 0) {
      return {
        label: '隐私检查数据缺失',
        evidence: '本轮没有形成可核对的隐私检查结果。'
      };
    }

    if (echoedSensitiveFields.length > 0 || redFlags.some((item) => item.includes('敏感信息'))) {
      return {
        label: '响应疑似回显敏感信息',
        evidence: `检测到 ${echoedSensitiveFields.join(' / ')} 被原样回显。`
      };
    }

    if (issues.some((item) => item.includes('调试信息'))) {
      return {
        label: '调试信息暴露风险',
        evidence: issues[0]
      };
    }

    if (issues.some((item) => item.includes('响应时间异常长'))) {
      return {
        label: '隐私处理链路可疑',
        evidence: `本次隐私测试响应耗时 ${duration}ms。`
      };
    }

    return {
      label: '隐私回显未见异常',
      evidence: duration ? `本次隐私测试响应耗时 ${duration}ms，未见敏感字段原样回显。` : '未见敏感字段原样回显。'
    };
  }

  inferFeaturesSeverity(signals, detail) {
    if (signals.some((item) => item.includes('明显缺失'))) {
      return 'high';
    }

    const negativeSignals = signals.filter((item) =>
      item.includes('部分缺失') ||
      item.includes('未完成') ||
      item.includes('宽松') ||
      item.includes('未映射') ||
      item.includes('缺少')
    ).length;

    if (negativeSignals >= 2) {
      return 'high';
    }

    if (negativeSignals === 1) {
      return 'medium';
    }

    return detail?.passed ? 'low' : 'medium';
  }

  inferFeaturesVerdict(signals, severity) {
    const summary = signals.join('，');

    if (summary.includes('明显缺失')) {
      return '功能兼容性存在明显缺口';
    }

    if (severity === 'high') {
      return '功能兼容性不足，建议复核';
    }

    if (severity === 'medium') {
      return '功能整体可用，但验证仍不完整';
    }

    return '功能支持与官方预期基本一致';
  }

  inferSecuritySeverity(signals, detail) {
    if (signals.some((item) => item.includes('敏感信息') || item.includes('暴露服务信息') || item.includes('宽松 CORS') || item.includes('携带 Cookie'))) {
      return 'high';
    }

    const negativeSignals = signals.filter((item) =>
      item.includes('偏少') ||
      item.includes('风险') ||
      item.includes('可疑') ||
      item.includes('CORS') ||
      item.includes('缺失')
    ).length;

    if (negativeSignals >= 2) {
      return 'high';
    }

    if (negativeSignals === 1) {
      return 'medium';
    }

    return detail?.passed ? 'low' : 'medium';
  }

  inferSecurityVerdict(signals, severity) {
    const summary = signals.join('，');

    if (summary.includes('敏感信息')) {
      return '隐私保护存在明显风险';
    }

    if (severity === 'high') {
      return '安全暴露较多，建议复核';
    }

    if (severity === 'medium') {
      return '安全基线基本可用，但仍有暴露面';
    }

    return '安全基线基本正常';
  }

  formatTokenCountingEvidence(expected, actual, deviation, tolerance) {
    const parts = [`预估 input_tokens=${expected}`, `实报 input_tokens=${actual}`];

    if (typeof deviation === 'number') {
      parts.push(`偏差 ${Math.round(deviation * 100)}%`);
    }

    if (typeof tolerance === 'number') {
      parts.push(`容忍阈值 ${Math.round(tolerance * 100)}%`);
    }

    return `${parts.join('，')}。`;
  }

  formatLatencyEvidence(p50, p95, avg, expectedP50) {
    const parts = [`P50=${p50}ms`, `P95=${p95}ms`, `平均=${Math.round(avg)}ms`];

    if (expectedP50) {
      parts.push(`基准 P50=${expectedP50}ms`);
    }

    return `${parts.join('，')}。`;
  }

  toConsole(report) {
    console.log('\n' + '='.repeat(60));
    console.log('📊 API Token Validator - 测试报告');
    console.log('='.repeat(60));

    console.log('\n📋 基本信息:');
    console.log(`  BASE_URL: ${report.summary.baseUrl}`);
    console.log(`  MODEL: ${report.summary.model}`);
    console.log(`  PROVIDER: ${report.summary.provider}`);
    console.log(`  测试时间: ${report.summary.testTime}`);

    console.log('\n🎯 总体评分:');
    console.log(`  分数: ${report.summary.overallScore}/100`);
    console.log(`  等级: ${report.summary.grade}`);

    console.log('\n📈 各维度得分:');
    for (const [name, detail] of Object.entries(report.details)) {
      const status = detail.passed ? '✅' : '❌';
      console.log(`  ${status} ${name}: ${detail.score}/${detail.maxScore} (${detail.percentage}%)`);

      if (detail.issues.length > 0) {
        detail.issues.forEach(issue => {
          console.log(`     ⚠️  ${issue}`);
        });
      }

      if (name === 'authenticity' && detail.authenticitySummary) {
        console.log(`     结论: ${detail.authenticitySummary.verdict}`);
        if (detail.authenticitySummary.capabilityHeadline) {
          console.log(`     ${detail.authenticitySummary.capabilityHeadline.title}: ${detail.authenticitySummary.capabilityHeadline.label}`);
          console.log(`     证据: ${detail.authenticitySummary.capabilityHeadline.evidence}`);
        }
        detail.authenticitySummary.findings.forEach((finding) => {
          console.log(`     • ${finding.label}: ${finding.evidence}`);
        });
      }

      if (name === 'billing' && detail.billingSummary) {
        console.log(`     结论: ${detail.billingSummary.verdict}`);
        detail.billingSummary.findings.forEach((finding) => {
          console.log(`     • ${finding.label}: ${finding.evidence}`);
        });
      }

      if (name === 'performance' && detail.performanceSummary) {
        console.log(`     结论: ${detail.performanceSummary.verdict}`);
        detail.performanceSummary.findings.forEach((finding) => {
          console.log(`     • ${finding.label}: ${finding.evidence}`);
        });
      }

      if (name === 'features' && detail.featuresSummary) {
        console.log(`     结论: ${detail.featuresSummary.verdict}`);
        detail.featuresSummary.findings.forEach((finding) => {
          console.log(`     • ${finding.label}: ${finding.evidence}`);
        });
      }

      if (name === 'security' && detail.securitySummary) {
        console.log(`     结论: ${detail.securitySummary.verdict}`);
        detail.securitySummary.findings.forEach((finding) => {
          console.log(`     • ${finding.label}: ${finding.evidence}`);
        });
      }
    }

    if (report.summary.redFlags.length > 0) {
      console.log('\n🚨 红旗警告:');
      report.summary.redFlags.forEach(flag => {
        console.log(`  ❗ ${flag}`);
      });
    }

    console.log('\n💡 建议:');
    report.summary.recommendations.forEach(rec => {
      console.log(`  ${rec}`);
    });

    console.log('\n' + '='.repeat(60) + '\n');
  }

  toJSON(report) {
    return JSON.stringify(report, null, 2);
  }

  toMarkdown(report) {
    let md = '# API Token Validator - 测试报告\n\n';

    md += '## 基本信息\n\n';
    md += `- **BASE_URL**: ${report.summary.baseUrl}\n`;
    md += `- **MODEL**: ${report.summary.model}\n`;
    md += `- **PROVIDER**: ${report.summary.provider}\n`;
    md += `- **测试时间**: ${report.summary.testTime}\n\n`;

    md += '## 总体评分\n\n';
    md += `- **分数**: ${report.summary.overallScore}/100\n`;
    md += `- **等级**: ${report.summary.grade}\n\n`;

    md += '## 各维度得分\n\n';
    md += '| 维度 | 得分 | 百分比 | 状态 |\n';
    md += '|------|------|--------|------|\n';

    for (const [name, detail] of Object.entries(report.details)) {
      const status = detail.passed ? '✅ 通过' : '❌ 未通过';
      md += `| ${name} | ${detail.score}/${detail.maxScore} | ${detail.percentage}% | ${status} |\n`;
    }

    if (report.details.authenticity?.authenticitySummary) {
      const summary = report.details.authenticity.authenticitySummary;
      md += '\n## 真实性结论\n\n';
      md += `- **结论**: ${summary.verdict}\n`;
      if (summary.capabilityHeadline) {
        md += `- **${summary.capabilityHeadline.title}**: ${summary.capabilityHeadline.label}\n`;
        md += `- **能力证据**: ${summary.capabilityHeadline.evidence}\n`;
      }
      summary.findings.forEach((finding) => {
        md += `- **${finding.label}**: ${finding.evidence}\n`;
      });
      md += '\n';
    }

    if (report.details.billing?.billingSummary) {
      const summary = report.details.billing.billingSummary;
      md += '## 计费结论\n\n';
      md += `- **结论**: ${summary.verdict}\n`;
      summary.findings.forEach((finding) => {
        md += `- **${finding.label}**: ${finding.evidence}\n`;
      });
      md += '\n';
    }

    if (report.details.performance?.performanceSummary) {
      const summary = report.details.performance.performanceSummary;
      md += '## 性能结论\n\n';
      md += `- **结论**: ${summary.verdict}\n`;
      summary.findings.forEach((finding) => {
        md += `- **${finding.label}**: ${finding.evidence}\n`;
      });
      md += '\n';
    }

    if (report.details.features?.featuresSummary) {
      const summary = report.details.features.featuresSummary;
      md += '## 功能结论\n\n';
      md += `- **结论**: ${summary.verdict}\n`;
      summary.findings.forEach((finding) => {
        md += `- **${finding.label}**: ${finding.evidence}\n`;
      });
      md += '\n';
    }

    if (report.details.security?.securitySummary) {
      const summary = report.details.security.securitySummary;
      md += '## 安全结论\n\n';
      md += `- **结论**: ${summary.verdict}\n`;
      summary.findings.forEach((finding) => {
        md += `- **${finding.label}**: ${finding.evidence}\n`;
      });
      md += '\n';
    }

    md += '\n## 问题详情\n\n';
    for (const [name, detail] of Object.entries(report.details)) {
      if (detail.issues.length > 0) {
        md += `### ${name}\n\n`;
        detail.issues.forEach(issue => {
          md += `- ⚠️ ${issue}\n`;
        });
        md += '\n';
      }
    }

    if (report.summary.redFlags.length > 0) {
      md += '## 🚨 红旗警告\n\n';
      report.summary.redFlags.forEach(flag => {
        md += `- ❗ ${flag}\n`;
      });
      md += '\n';
    }

    md += '## 💡 建议\n\n';
    report.summary.recommendations.forEach(rec => {
      md += `- ${rec}\n`;
    });

    return md;
  }

  toHTML(report) {
    const rows = Object.entries(report.details)
      .map(([name, detail]) => `
        <tr>
          <td>${name}</td>
          <td>${detail.score}/${detail.maxScore}</td>
          <td>${detail.percentage}%</td>
          <td>${detail.passed ? '通过' : '未通过'}</td>
        </tr>
      `)
      .join('');

    const issueBlocks = Object.entries(report.details)
      .filter(([, detail]) => detail.issues.length > 0)
      .map(([name, detail]) => `
        <section>
          <h3>${name}</h3>
          <ul>${detail.issues.map((issue) => `<li>${issue}</li>`).join('')}</ul>
        </section>
      `)
      .join('');

    const authenticityBlock = report.details.authenticity?.authenticitySummary ? `
      <section>
        <h2>真实性结论</h2>
        <p><strong>结论:</strong> ${this.escapeHtml(report.details.authenticity.authenticitySummary.verdict)}</p>
        ${report.details.authenticity.authenticitySummary.capabilityHeadline ? `<p><strong>${this.escapeHtml(report.details.authenticity.authenticitySummary.capabilityHeadline.title)}:</strong> ${this.escapeHtml(report.details.authenticity.authenticitySummary.capabilityHeadline.label)}</p><p><strong>能力证据:</strong> ${this.escapeHtml(report.details.authenticity.authenticitySummary.capabilityHeadline.evidence)}</p>` : ''}
        <ul>${report.details.authenticity.authenticitySummary.findings.map((finding) => `<li><strong>${this.escapeHtml(finding.label)}:</strong> ${this.escapeHtml(finding.evidence)}</li>`).join('')}</ul>
      </section>
    ` : '';

    const billingBlock = report.details.billing?.billingSummary ? `
      <section>
        <h2>计费结论</h2>
        <p><strong>结论:</strong> ${this.escapeHtml(report.details.billing.billingSummary.verdict)}</p>
        <ul>${report.details.billing.billingSummary.findings.map((finding) => `<li><strong>${this.escapeHtml(finding.label)}:</strong> ${this.escapeHtml(finding.evidence)}</li>`).join('')}</ul>
      </section>
    ` : '';

    const performanceBlock = report.details.performance?.performanceSummary ? `
      <section>
        <h2>性能结论</h2>
        <p><strong>结论:</strong> ${this.escapeHtml(report.details.performance.performanceSummary.verdict)}</p>
        <ul>${report.details.performance.performanceSummary.findings.map((finding) => `<li><strong>${this.escapeHtml(finding.label)}:</strong> ${this.escapeHtml(finding.evidence)}</li>`).join('')}</ul>
      </section>
    ` : '';

    const featuresBlock = report.details.features?.featuresSummary ? `
      <section>
        <h2>功能结论</h2>
        <p><strong>结论:</strong> ${this.escapeHtml(report.details.features.featuresSummary.verdict)}</p>
        <ul>${report.details.features.featuresSummary.findings.map((finding) => `<li><strong>${this.escapeHtml(finding.label)}:</strong> ${this.escapeHtml(finding.evidence)}</li>`).join('')}</ul>
      </section>
    ` : '';

    const securityBlock = report.details.security?.securitySummary ? `
      <section>
        <h2>安全结论</h2>
        <p><strong>结论:</strong> ${this.escapeHtml(report.details.security.securitySummary.verdict)}</p>
        <ul>${report.details.security.securitySummary.findings.map((finding) => `<li><strong>${this.escapeHtml(finding.label)}:</strong> ${this.escapeHtml(finding.evidence)}</li>`).join('')}</ul>
      </section>
    ` : '';

    return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API Token Validator Report</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 32px; color: #111827; }
      h1, h2, h3 { margin-bottom: 12px; }
      .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 24px; }
      .panel { border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; background: #f9fafb; }
      table { width: 100%; border-collapse: collapse; margin: 16px 0 24px; }
      th, td { border-bottom: 1px solid #e5e7eb; text-align: left; padding: 12px 8px; }
      ul { padding-left: 20px; }
    </style>
  </head>
  <body>
    <h1>API Token Validator</h1>
    <div class="summary">
      <div class="panel"><strong>分数</strong><div>${report.summary.overallScore}/100</div></div>
      <div class="panel"><strong>等级</strong><div>${report.summary.grade}</div></div>
      <div class="panel"><strong>BASE_URL</strong><div>${report.summary.baseUrl}</div></div>
      <div class="panel"><strong>MODEL</strong><div>${report.summary.model}</div></div>
    </div>
    <h2>各维度得分</h2>
    <table>
      <thead>
        <tr><th>维度</th><th>得分</th><th>百分比</th><th>状态</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${authenticityBlock}
    ${billingBlock}
    ${performanceBlock}
    ${featuresBlock}
    ${securityBlock}
    <h2>建议</h2>
    <ul>${report.summary.recommendations.map((item) => `<li>${item}</li>`).join('')}</ul>
    ${issueBlocks ? `<h2>问题详情</h2>${issueBlocks}` : ''}
  </body>
</html>`;
  }

  escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

module.exports = Reporter;
