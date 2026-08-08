const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 油价 API 端点列表（云函数中可以用 HTTP）
const API_ENDPOINTS = [
  'http://101.35.2.25/api/jinrong/youjia.php',
  'http://124.222.204.22/api/jinrong/youjia.php',
  'http://101.34.207.105/api/jinrong/youjia.php',
  'http://43.142.65.209/api/jinrong/youjia.php',
  'http://124.222.2.141/api/jinrong/youjia.php',
  'http://121.4.64.15/api/jinrong/youjia.php',
  'http://49.235.116.180/api/jinrong/youjia.php',
  'https://cn.apihz.cn/api/jinrong/youjia.php'
]

const API_ID = '10019894'
const API_KEY = 'c0400687c85b62ee568b1624ca5566ab'

/**
 * HTTP GET 请求封装
 */
function httpGet(url) {
  return new Promise((resolve, reject) => {
    const http = url.startsWith('https') ? require('https') : require('http')
    http.get(url, (res) => {
      let data = ''
      res.on('data', chunk => { data += chunk })
      res.on('end', () => {
        try {
          resolve(JSON.parse(data))
        } catch (e) {
          reject(new Error('解析返回数据失败'))
        }
      })
    }).on('error', reject)
  })
}

exports.main = async (event) => {
  const { province } = event
  if (!province) {
    return { success: false, error: '缺少省份参数' }
  }

  // 构建查询 URL
  const query = `id=${API_ID}&key=${API_KEY}&sheng=${encodeURIComponent(province)}`

  // 依次尝试各个端点
  for (const baseUrl of API_ENDPOINTS) {
    try {
      const url = `${baseUrl}?${query}`
      const result = await httpGet(url)
      if (result && result.code === 200) {
        return { success: true, data: result }
      }
      if (result && result.code === 400) {
        return { success: false, error: result.msg || 'API 参数错误' }
      }
    } catch (e) {
      // 当前节点失败，继续尝试下一个
      continue
    }
  }

  return { success: false, error: '所有 API 节点均不可用' }
}
