const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 东方财富数据中心 — 全国油价历史调价记录
const API_BASE = 'https://datacenter-web.eastmoney.com/api/data/v1/get'

/**
 * HTTP GET 请求封装
 */
function httpGet(url) {
  return new Promise((resolve, reject) => {
    require('https').get(url, (res) => {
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
  const { province, date } = event
  if (!province) {
    return { success: false, error: '缺少省份参数' }
  }

  const targetDate = date || new Date().toISOString().slice(0, 10)
  
  // 构建 URL — filter 参数整体编码，避免括号等特殊字符导致云函数解析异常
  const filterRaw = `(CITYNAME="${province}")`
  const filter = encodeURIComponent(filterRaw)
  const url = `${API_BASE}?reportName=RPTA_WEB_YJ_JH&columns=ALL&sortColumns=DIM_DATE&sortTypes=-1&filter=${filter}&pageNumber=1&pageSize=500&source=WEB`

  try {
    const result = await httpGet(url)
    if (!result.success || !result.result || !result.result.data) {
      return { success: false, error: '油价数据获取失败' }
    }

    const records = result.result.data
    
    // 找到目标日期之前最新的一条调价记录
    let matchedRecord = null
    for (const r of records) {
      const recordDate = r.DIM_DATE.slice(0, 10)
      if (recordDate <= targetDate) {
        matchedRecord = r
        break
      }
    }
    
    if (!matchedRecord) {
      return { success: false, error: '未找到该日期之前的油价数据' }
    }
    
    return {
      success: true,
      data: {
        date: matchedRecord.DIM_DATE.slice(0, 10),
        province: matchedRecord.CITYNAME,
        grades: {
          '89': matchedRecord.V89,
          '92': matchedRecord.V92,
          '95': matchedRecord.V95,
          '0': matchedRecord.V0
        }
      }
    }
  } catch (e) {
    return { success: false, error: '获取油价失败：' + (e.message || '网络错误') }
  }
}
