# 贡献指南

感谢你对 API Token Validator 项目的关注！

## 如何贡献

### 报告问题

如果你发现了 bug 或有功能建议，请：

1. 在 GitHub Issues 中搜索是否已有相关问题
2. 如果没有，创建新的 issue，包含：
   - 清晰的标题和描述
   - 复现步骤（如果是 bug）
   - 预期行为和实际行为
   - 环境信息（Node.js 版本、操作系统等）

### 提交代码

1. **Fork 项目**
   ```bash
   git clone <your-repository-url>
   cd api-token-validator
   ```

2. **创建分支**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **安装依赖**
   ```bash
   npm install
   ```

4. **编写代码**
   - 遵循现有代码风格
- 添加必要的注释
- 确保代码通过 lint 检查
- 在提交前运行 `npm test`、`npm run lint`、`npm run build`

5. **提交更改**
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

6. **推送并创建 PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## 代码规范

- 使用 2 空格缩进
- 使用 ES6+ 语法
- 函数和变量使用驼峰命名
- 类名使用帕斯卡命名
- 添加 JSDoc 注释

## 许可证

提交代码即表示你同意将代码以 MIT 许可证发布。
