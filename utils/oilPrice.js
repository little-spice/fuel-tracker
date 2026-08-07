const storage = require('./storage')

// apihz.cn 油价 API 端点（多个备用）
const API_ENDPOINTS = [
  'http://101.35.2.25/api/jinrong/youjia.php',
  'http://124.222.204.22/api/jinrong/youjia.php',
  'http://101.34.207.105/api/jinrong/youjia.php'
]

/**
 * 获取指定省份的油价数据
 * @returns {Promise<{success: boolean, data?: object, error?: string}>}
 */
function fetchOilPrice(province) {
  const profile = storage.getUserProfile()
  const apiId = profile.apiId
  const apiKey = profile.apiKey

  if (!apiId || !apiKey) {
    return Promise.resolve({ success: false, error: '请先在个人中心配置 API 凭证（ID 和 Key）' })
  }

  if (!province) {
    return Promise.resolve({ success: false, error: '请先在个人中心设置用车地区' })
  }

  return tryEndpoint(0, province, apiId, apiKey)
}

function tryEndpoint(index, province, apiId, apiKey) {
  if (index >= API_ENDPOINTS.length) {
    return Promise.resolve({ success: false, error: '所有 API 节点均不可用' })
  }

  return new Promise((resolve) => {
    wx.request({
      url: API_ENDPOINTS[index],
      data: { id: apiId, key: apiKey, sheng: province },
      method: 'GET',
      timeout: 8000,
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 200) {
          resolve({ success: true, data: res.data })
        } else if (res.data && res.data.code === 400) {
          resolve({ success: false, error: res.data.msg || 'API 参数错误' })
        } else {
          // 当前节点失败，尝试下一个
          tryEndpoint(index + 1, province, apiId, apiKey).then(resolve)
        }
      },
      fail: () => {
        // 网络请求失败，尝试下一个节点
        tryEndpoint(index + 1, province, apiId, apiKey).then(resolve)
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
