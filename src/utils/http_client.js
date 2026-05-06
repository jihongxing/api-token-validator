/**
 * HTTP 客户端工具
 */

const axios = require('axios');

class HttpClient {
  constructor(config) {
    this.provider = config.provider;
    this.originalBaseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.timeout = config.timeout || 30000;
    this.useProxy = true;
    this.baseUrlDetected = false;
    this.baseUrl = this.originalBaseUrl;
    this.client = this.createClient(this.useProxy);
  }

  normalizeBaseUrl(url) {
    return url.replace(/\/+$/, '');
  }

  isLikelyJsonResponse(response) {
    const contentType = response.headers?.['content-type'] || '';
    if (contentType.toLowerCase().includes('application/json')) {
      return true;
    }

    return typeof response.data === 'object' && response.data !== null;
  }

  async detectBaseUrl(endpoint, data) {
    // 如果已经检测过，直接返回
    if (this.baseUrlDetected) {
      return;
    }

    console.log('🔍 自动检测 API 端点格式...');

    // 尝试原始 URL
    try {
      const testClient = axios.create({
        baseURL: this.originalBaseUrl,
        timeout: 10000,
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'anthropic-version': this.provider === 'anthropic' ? '2023-06-01' : undefined
        },
        proxy: this.useProxy ? undefined : false
      });

      const response = await testClient.post(endpoint, data);
      if (!this.isLikelyJsonResponse(response)) {
        throw new Error('Endpoint responded with non-JSON content');
      }
      this.baseUrl = this.originalBaseUrl;
      this.baseUrlDetected = true;
      console.log(`✅ 检测成功: ${this.baseUrl}`);
      return;
    } catch (error) {
      // 原始 URL 失败，尝试添加或删除 /v1
    }

    // 尝试添加或删除 /v1
    const alternativeUrl = this.originalBaseUrl.endsWith('/v1')
      ? this.originalBaseUrl.slice(0, -3)
      : this.originalBaseUrl + '/v1';

    try {
      const testClient = axios.create({
        baseURL: alternativeUrl,
        timeout: 10000,
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'anthropic-version': this.provider === 'anthropic' ? '2023-06-01' : undefined
        },
        proxy: this.useProxy ? undefined : false
      });

      const response = await testClient.post(endpoint, data);
      if (!this.isLikelyJsonResponse(response)) {
        throw new Error('Endpoint responded with non-JSON content');
      }
      this.baseUrl = alternativeUrl;
      this.baseUrlDetected = true;
      this.client = this.createClient(this.useProxy);
      console.log(`✅ 检测成功: ${this.baseUrl}`);
      return;
    } catch (error) {
      // 两种方式都失败，使用原始 URL
      this.baseUrl = this.originalBaseUrl;
      this.baseUrlDetected = true;
      console.log(`⚠️  自动检测失败，使用原始 URL: ${this.baseUrl}`);
    }
  }

  createClient(useProxy) {
    const clientConfig = {
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    };

    if (this.provider === 'anthropic') {
      clientConfig.headers['anthropic-version'] = '2023-06-01';
    }

    if (!useProxy) {
      clientConfig.proxy = false;
    }

    const client = axios.create(clientConfig);

    client.interceptors.request.use(
      (config) => {
        config.metadata = { startTime: Date.now() };
        return config;
      },
      (error) => Promise.reject(error)
    );

    client.interceptors.response.use(
      (response) => {
        const endTime = Date.now();
        const duration = endTime - response.config.metadata.startTime;

        response.metadata = {
          duration,
          headers: response.headers,
          status: response.status
        };

        return response;
      },
      (error) => {
        if (error.response) {
          const endTime = Date.now();
          const duration = endTime - error.config.metadata.startTime;

          error.metadata = {
            duration,
            headers: error.response.headers,
            status: error.response.status
          };
        }
        return Promise.reject(error);
      }
    );

    return client;
  }

  isProxyError(error) {
    const proxyErrorPatterns = [
      'Client sent an HTTP request to an HTTPS server',
      'ECONNREFUSED',
      'ECONNRESET',
      'socket hang up',
      'proxy'
    ];

    const errorMsg = error.message?.toLowerCase() || '';
    return proxyErrorPatterns.some(pattern =>
      errorMsg.includes(pattern.toLowerCase())
    );
  }

  async smartRequest(method, endpoint, data, options = {}) {
    // Auto-detect base URL on first POST request
    if (!this.baseUrlDetected && method === 'post' && data) {
      await this.detectBaseUrl(endpoint, data);
    }

    try {
      const response = method === 'get'
        ? await this.client.get(endpoint, options)
        : await this.client.post(endpoint, data, options);

      if (!this.isLikelyJsonResponse(response)) {
        return {
          success: false,
          error: 'Expected JSON API response, received a non-JSON payload',
          metadata: response.metadata,
          headers: response.headers,
          status: response.status,
          data: response.data
        };
      }

      return {
        success: true,
        data: response.data,
        metadata: response.metadata,
        headers: response.headers
      };
    } catch (error) {
      if (this.useProxy && this.isProxyError(error)) {
        console.log('⚠️  代理连接失败，尝试直连...');
        this.useProxy = false;
        this.client = this.createClient(false);

        try {
          const response = method === 'get'
            ? await this.client.get(endpoint, options)
            : await this.client.post(endpoint, data, options);

          if (!this.isLikelyJsonResponse(response)) {
            return {
              success: false,
              error: 'Expected JSON API response, received a non-JSON payload',
              metadata: response.metadata,
              headers: response.headers,
              status: response.status,
              data: response.data
            };
          }

          console.log('✅ 直连成功，已切换到直连模式');
          return {
            success: true,
            data: response.data,
            metadata: response.metadata,
            headers: response.headers
          };
        } catch (retryError) {
          return {
            success: false,
            error: retryError.message,
            metadata: retryError.metadata,
            headers: retryError.response?.headers,
            status: retryError.response?.status
          };
        }
      }

      return {
        success: false,
        error: error.message,
        metadata: error.metadata,
        headers: error.response?.headers,
        status: error.response?.status
      };
    }
  }

  async post(endpoint, data, options = {}) {
    return this.smartRequest('post', endpoint, data, options);
  }

  async get(endpoint, options = {}) {
    return this.smartRequest('get', endpoint, null, options);
  }

  async stream(endpoint, data, onChunk) {
    try {
      const response = await this.client.post(endpoint, data, {
        responseType: 'stream'
      });

      let chunks = [];
      let startTime = Date.now();

      return new Promise((resolve, reject) => {
        response.data.on('data', (chunk) => {
          chunks.push(chunk);
          if (onChunk) onChunk(chunk);
        });

        response.data.on('end', () => {
          resolve({
            success: true,
            chunks,
            duration: Date.now() - startTime,
            headers: response.headers
          });
        });

        response.data.on('error', (error) => {
          reject({
            success: false,
            error: error.message
          });
        });
      });
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = HttpClient;
