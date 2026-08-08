const storage = require('./storage')

// apihz.cn 油价 API 域名端点（cn.apihz.cn 为主域名）
const API_ENDPOINTS = [
  'https://cn.apihz.cn/api/jinrong/youjia.php',
  'https://api.apihz.cn/api/jinrong/youjia.php',
  'https://www.apihz.cn/api/jinrong/youjia.php'
]

// IP 备用端点（HTTP 兜底，用于域名全部不可用时）
const IP_ENDPOINTS = [
  'http://101.35.2.25/api/jinrong/youjia.php',
  'http://124.222.204.22/api/jinrong/youjia.php',
  'http://101.34.207.105/api/jinrong/youjia.php',
  'http://43.142.65.209/api/jinrong/youjia.php',
  'http://124.222.2.141/api/jinrong/youjia.php',
  'http://121.4.64.15/api/jinrong/youjia.php',
  'http://49.235.116.180/api/jinrong/youjia.php'
]

// 从 config.js 获取 API 凭证
function getApiCredentials() {
  try {
    const config = require('../config')
    return { apiId: config.apiId || '', apiKey: config.apiKey || '' }
  } catch (e) {
    return { apiId: '', apiKey: '' }
  }
}

/**
 * 获取指定省份的油价数据
 * @returns {Promise<{success: boolean, data?: object, error?: string}>}
 */
function fetchOilPrice(province) {
  const { apiId, apiKey } = getApiCredentials()

  if (!apiId || !apiKey) {
    return Promise.resolve({ success: false, error: 'API 凭证未配置，请在 config.js 中设置' })
  }

  if (!province) {
    return Promise.resolve({ success: false, error: '请先在个人中心设置用车地区' })
  }

  return tryEndpoint(0, province, apiId, apiKey, API_ENDPOINTS).then(result => {
    if (!result.success) {
      return tryEndpoint(0, province, apiId, apiKey, IP_ENDPOINTS)
    }
    return result
  })
}

function tryEndpoint(index, province, apiId, apiKey, endpoints) {
  if (!endpoints || index >= endpoints.length) {
    return Promise.resolve({ success: false, error: '所有 API 节点均不可用' })
  }

  return new Promise((resolve) => {
    wx.request({
      url: endpoints[index],
      data: { id: apiId, key: apiKey, sheng: province },
      method: 'GET',
      timeout: 10000,
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 200) {
          resolve({ success: true, data: res.data })
          return
        }
        // 参数错误不重试
        if (res.data && res.data.code === 400) {
          resolve({ success: false, error: res.data.msg || 'API 参数错误' })
          return
        }
        // 其他失败尝试下一个
        tryEndpoint(index + 1, province, apiId, apiKey, endpoints).then(resolve)
      },
      fail: () => {
        tryEndpoint(index + 1, province, apiId, apiKey, endpoints).then(resolve)
      }
    })
  })
}

/**
 * 从 API 返回数据中提取指定标号的油价
 * @param {object} apiData - API 返回的 data 对象
 * @param {string} grade - 油号，如 '92', '95', '98'
 * @returns {{price: number|null, date: string}}
 */
function extractPrice(apiData, grade) {
  try {
    const data1 = apiData.data && apiData.data.data1
    if (!data1) return { price: null, date: apiData.date || '' }
    
    const price = data1[grade]
    return {
      price: price !== null && price !== undefined ? Number(price) : null,
      date: apiData.date || ''
    }
  } catch (e) {
    return { price: null, date: '' }
  }
}

module.exports = {
  fetchOilPrice,
  extractPrice
}
