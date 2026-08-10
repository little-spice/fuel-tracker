/**
 * 油价查询 — 通过云函数 getOilPrice 代理请求
 * @param {string} province - 省份名，如 '江苏'
 * @param {string} date - 目标日期 YYYY-MM-DD，默认当天
 */
function fetchOilPrice(province, date) {
  return new Promise((resolve) => {
    wx.cloud.callFunction({
      name: 'getOilPrice',
      data: { province, date }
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
 * 从东方财富 API 返回数据中提取指定标号的油价
 * @param {object} apiData - { date, province, grades: {89, 92, 95, 0} }
 * @param {string} grade - 油号，如 '92', '95', '98'
 * @returns {{price: number|null, date: string}}
 */
function extractPrice(apiData, grade) {
  try {
    const grades = apiData.grades
    if (!grades) return { price: null, date: '' }
    // 98# 东方财富不提供，返回 null
    const price = grades[grade]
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
