/**
 * HTTP 客户端工具
 */

const axios = require('axios');

class HttpClient {
  constructor(config) {
    this.provider = config.provider;
    this.originalBaseUrl = this.normalizeBaseUrl(config.baseUrl);
    this.apiKey = config.apiKey;
    this.timeout = config.timeout || 30000;
    this.useProxy = true;
    this.baseUrlDetected = false;
    this.baseUrl = this.originalBaseUrl;
    this.client = this.createClient(this.useProxy);
  }

  normalizeBaseUrl(url) {
    return String(url || '').replace(/\/+$/, '');
  }

  buildHeaders() {
    const headers = {
      'Content-Type': 'application/json'
    };

    if (this.provider === 'anthropic') {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
      headers['anthropic-version'] = '2023-06-01';
      return headers;
    }

    if (this.provider === 'gemini') {
      headers['x-goog-api-key'] = this.apiKey;
      return headers;
    }

    headers['Authorization'] = `Bearer ${this.apiKey}`;
    return headers;
  }

  isLikelyJsonResponse(response) {
    const contentType = response.headers?.['content-type'] || '';
    if (
      contentType.toLowerCase().includes('application/json') ||
      contentType.toLowerCase().includes('text/event-stream')
    ) {
      return true;
    }

    return typeof response.data === 'object' && response.data !== null;
  }

  getBaseUrlCandidates() {
    const candidates = [this.originalBaseUrl];

    if (this.provider === 'gemini') {
      if (this.originalBaseUrl.endsWith('/models')) {
        candidates.push(this.originalBaseUrl.slice(0, -7));
      }

      if (!/\/v\d+(beta)?$/i.test(this.originalBaseUrl)) {
        candidates.push(`${this.originalBaseUrl}/v1beta`);
      }

      if (this.originalBaseUrl.endsWith('/v1')) {
        candidates.push(`${this.originalBaseUrl.slice(0, -3)}/v1beta`);
      }

      if (this.originalBaseUrl.endsWith('/v1beta/models')) {
        candidates.push(this.originalBaseUrl.slice(0, -7));
      }
    } else {
      const alternativeUrl = this.originalBaseUrl.endsWith('/v1')
        ? this.originalBaseUrl.slice(0, -3)
        : `${this.originalBaseUrl}/v1`;
      candidates.push(alternativeUrl);
    }

    return [...new Set(candidates.map((url) => this.normalizeBaseUrl(url)).filter(Boolean))];
  }

  async detectBaseUrl(endpoint, data) {
    if (this.baseUrlDetected) {
      return;
    }

    console.log('🔍 自动检测 API 端点格式...');

    for (const candidateBaseUrl of this.getBaseUrlCandidates()) {
      try {
        const testClient = axios.create({
          baseURL: candidateBaseUrl,
          timeout: 10000,
          headers: this.buildHeaders(),
          proxy: this.useProxy ? undefined : false
        });

        const response = await testClient.post(endpoint, data);
        if (!this.isLikelyJsonResponse(response)) {
          throw new Error('Endpoint responded with non-JSON content');
        }

        this.baseUrl = candidateBaseUrl;
        this.baseUrlDetected = true;
        this.client = this.createClient(this.useProxy);
        console.log(`✅ 检测成功: ${this.baseUrl}`);
        return;
      } catch (error) {
        continue;
      }
    }

    this.baseUrl = this.originalBaseUrl;
    this.baseUrlDetected = true;
    this.client = this.createClient(this.useProxy);
    console.log(`⚠️  自动检测失败，使用原始 URL: ${this.baseUrl}`);
  }

  createClient(useProxy) {
    const clientConfig = {
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: this.buildHeaders()
    };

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
    return proxyErrorPatterns.some((pattern) =>
      errorMsg.includes(pattern.toLowerCase())
    );
  }

  async smartRequest(method, endpoint, data, options = {}) {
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
    if (!this.baseUrlDetected) {
      await this.detectBaseUrl(endpoint, data);
    }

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
