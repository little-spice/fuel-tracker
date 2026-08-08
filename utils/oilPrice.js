/**
 * 油价查询 — 通过云函数 getOilPrice 代理请求
 * 无需在微信后台配置外部域名白名单
 */
function fetchOilPrice(province) {
  return new Promise((resolve) => {
    wx.cloud.callFunction({
      name: 'getOilPrice',
      data: { province: province }
    }).then(res => {
      if (res.result && res.result.success) {
        resolve({ success: true, data: res.result.data })
      } else {
        resolve({ success: false, error: (res.result && res.result.error) || '获取油价失败' })
      }
    }).catch(err => {
      resolve({ success: false, error: '云函数调用失败：' + (err.errMsg || err.message || '未知错误') })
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
