/**
 * 评分系统
 */

class Scorer {
  constructor() {
    this.weights = {
      authenticity: 30,
      performance: 20,
      billing: 25,
      features: 15,
      security: 10
    };
  }

  calculate(dimensions) {
    let totalScore = 0;
    const details = {};

    for (const [name, result] of Object.entries(dimensions)) {
      const weight = this.weights[name] || 0;
      const score = result.score || 0;
      const max = result.maxScore || weight;

      // 计算加权分数
      const weightedScore = (score / max) * weight;
      totalScore += weightedScore;

      details[name] = {
        score,
        maxScore: max,
        weight,
        weightedScore: Math.round(weightedScore * 100) / 100,
        percentage: Math.round((score / max) * 100)
      };
    }

    const overallScore = Math.round(totalScore);
    const grade = this.getGrade(overallScore);
    const recommendations = this.generateRecommendations(dimensions, overallScore);

    return {
      overallScore,
      grade,
      details,
      recommendations
    };
  }

  getGrade(score) {
    if (score >= 90) return 'A+';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B';
    if (score >= 60) return 'C';
    return 'D';
  }

  generateRecommendations(dimensions, overallScore) {
    const recommendations = [];
    const issues = [];

    // 收集所有问题
    for (const [name, result] of Object.entries(dimensions)) {
      if (result.issues && result.issues.length > 0) {
        issues.push(...result.issues.map(issue => ({ dimension: name, issue })));
      }
    }

    // 根据总分给出建议
    if (overallScore >= 90) {
      recommendations.push('✅ 该中转站质量优秀，接近官方 API 水平');
    } else if (overallScore >= 80) {
      recommendations.push('✅ 该中转站质量良好，可以信赖使用');
    } else if (overallScore >= 70) {
      recommendations.push('⚠️ 该中转站质量一般，存在一些问题');
    } else if (overallScore >= 60) {
      recommendations.push('⚠️ 该中转站质量较差，不建议长期使用');
    } else {
      recommendations.push('❌ 该中转站存在严重问题，可能存在造假行为');
    }

    // 针对具体问题给建议
    if (dimensions.authenticity && dimensions.authenticity.score < dimensions.authenticity.maxScore * 0.7) {
      recommendations.push('🚨 真实性存疑，建议谨慎使用');
    }

    if (dimensions.billing && dimensions.billing.score < dimensions.billing.maxScore * 0.7) {
      recommendations.push('💰 计费可能不准确，注意核对消费');
    }

    if (dimensions.performance && dimensions.performance.score < dimensions.performance.maxScore * 0.7) {
      recommendations.push('⚡ 性能较差，可能影响使用体验');
    }

    if (dimensions.security && dimensions.security.score < dimensions.security.maxScore * 0.7) {
      recommendations.push('🔒 安全性存在隐患，注意数据保护');
    }

    return recommendations;
  }
}

module.exports = Scorer;
